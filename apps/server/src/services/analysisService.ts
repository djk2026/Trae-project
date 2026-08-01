import type { PortfolioCalculationResult, AnalysisResult, AnalysisContext, AiProviderConfig } from "@fund-explainer/shared";
import { DataMode } from "@fund-explainer/shared";
import { PortfolioService } from "./portfolioService";
import { AnalysisContextBuilder } from "./analysisContextBuilder";
import { RuleBasedAnalysisService } from "./ruleBasedAnalysisService";
import { callAi, callAiWithConfig, isAiEnabled, isAiConfigValid, getModelName } from "./aiClient";
import { buildSystemPrompt, buildUserPrompt } from "./aiPromptBuilder";
import { getNewsSummary } from "./newsService";
import { getEnrichedData, formatEnrichedDataForPrompt } from "./dataEnricher";
import { validateAiOutput } from "./aiOutputValidator";
import { AnalysisSafetyService } from "./analysisSafetyService";
import { AnalysisCacheService } from "./analysisCacheService";
import { matchKnowledgeConcepts, buildBuiltinKnowledgeCard } from "./knowledgeBase";
import type { PortfolioCalculationRequest } from "@fund-explainer/shared";
import { toBeijingISOString } from "../utils/time";

const portfolioService = new PortfolioService();
const contextBuilder = new AnalysisContextBuilder();
const ruleService = new RuleBasedAnalysisService();
const safetyService = new AnalysisSafetyService();
const cacheService = new AnalysisCacheService();

/**
 * 确保知识卡片存在。如果 AI 没有生成 knowledgeCard，
 * 从预建知识库中匹配最相关的概念作为兜底。
 */
function ensureKnowledgeCard(result: AnalysisResult, context: AnalysisContext): AnalysisResult {
  if (result.knowledgeCard) return result;

  const matched = matchKnowledgeConcepts(context);
  if (matched.length > 0) {
    result.knowledgeCard = buildBuiltinKnowledgeCard(matched[0], context);
    console.log(`[AnalysisService] Used built-in knowledge card: ${matched[0].conceptName}`);
  }

  return result;
}

/**
 * 从文本中提取 JSON 对象（通过匹配大括号平衡）。
 * 适用于 DeepSeek reasoning 模型把 JSON 回复嵌入在思考过程中时。
 */
function extractJsonFromText(text: string): string | null {
  // 先尝试整体解析
  try {
    JSON.parse(text.trim());
    return text.trim();
  } catch { /* 继续 */ }

  // 搜索 ```json 代码块
  const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlockMatch) {
    try {
      const candidate = codeBlockMatch[1].trim();
      JSON.parse(candidate);
      return candidate;
    } catch { /* 继续 */ }
  }

  // 匹配大括号提取最外层 JSON 对象
  const firstBrace = text.indexOf("{");
  if (firstBrace === -1) return null;

  let depth = 0;
  let inString = false;
  let escapeNext = false;

  for (let i = firstBrace; i < text.length; i++) {
    const ch = text[i];
    if (escapeNext) { escapeNext = false; continue; }
    if (ch === "\\") { escapeNext = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (ch === "{") depth++;
    if (ch === "}") {
      depth--;
      if (depth === 0) {
        const candidate = text.substring(firstBrace, i + 1);
        try {
          JSON.parse(candidate);
          return candidate;
        } catch {
          return null; // 找到平衡大括号但不是合法 JSON
        }
      }
    }
  }
  return null;
}

function processAiResponse(
  rawResponse: string,
  context: AnalysisContext,
  modelName: string,
): AnalysisResult {
  let jsonStr = rawResponse.trim();

  // 先尝试代码块提取
  const codeBlockMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlockMatch) {
    jsonStr = codeBlockMatch[1].trim();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    // 原始文本不是合法 JSON，尝试从文本中提取 JSON 对象
    const extracted = extractJsonFromText(rawResponse);
    if (extracted) {
      console.log("[AnalysisService] Extracted JSON from reasoning text");
      jsonStr = extracted;
      try {
        parsed = JSON.parse(jsonStr);
      } catch {
        throw new Error("AI response is not valid JSON");
      }
    } else {
      console.warn("[AnalysisService] Raw AI response (first 500):", rawResponse.substring(0, 500));
      throw new Error("AI response is not valid JSON");
    }
  }

  const validation = validateAiOutput(parsed);
  if (!validation.success) {
    throw new Error(validation.error);
  }

  const safety = safetyService.check(validation.data, context);
  if (!safety.safe) {
    throw new Error(`Safety check failed: ${safety.reasons.join("; ")}`);
  }

  return {
    ...validation.data,
    generatedBy: "AI",
    modelName,
    generatedAt: toBeijingISOString(),
    dataTimestamp: context.dataTimestamp,
    dataMode: DataMode.DEMO,
    knowledgeCard: validation.data.knowledgeCard || undefined,
    perFundAnalysis: validation.data.perFundAnalysis || undefined,
  };
}

export async function analyzePortfolioAsync(
  request: PortfolioCalculationRequest,
  options?: { bypassCache?: boolean; aiConfig?: AiProviderConfig },
): Promise<AnalysisResult> {
  const result = portfolioService.calculate(request);
  const context = contextBuilder.build(result);

  const allUnsupported = context.contributions.every(
    c => c.estimateConfidence === "UNSUPPORTED"
  );
  if (allUnsupported || context.contributions.length === 0) {
    return ensureKnowledgeCard(ruleService.generate(context), context);
  }

  if (isNaN(context.estimatedReturnAmount) || isNaN(context.totalAmount)) {
    return ensureKnowledgeCard(ruleService.generate(context), context);
  }

  // 优先使用用户自定义配置，其次使用环境变量配置
  const useCustomConfig = isAiConfigValid(options?.aiConfig);
  const useEnvConfig = isAiEnabled();
  const useAi = useCustomConfig || useEnvConfig;

  if (useAi) {
    const modelName = useCustomConfig ? options!.aiConfig!.model : getModelName();
    const cacheKey = cacheService.getKey(context, modelName);

    if (!options?.bypassCache) {
      const cached = cacheService.get(cacheKey);
      if (cached) {
        try {
          const parsed = JSON.parse(cached) as AnalysisResult;
          return ensureKnowledgeCard(parsed, context);
        } catch {
          // 缓存损坏
        }
      }
    }

    const timeoutMs = parseInt(process.env.AI_TIMEOUT_MS || "60000", 10);
    try {
      // 提取用户持仓的板块/行业关键词用于新闻相关性过滤
      const holdingKeywords = context.contributions
        .map((c) => c.industry || c.trackingIndexName || "")
        .filter((k) => k && k !== "🎯 未知" && k !== "未知");
      const uniqueKeywords = [...new Set(holdingKeywords)].slice(0, 10);

      const newsSummary = await getNewsSummary(
        uniqueKeywords.length > 0 ? uniqueKeywords : undefined
      ).catch(() => "");
      if (newsSummary) {
        console.log(`[AnalysisService] Injected ${newsSummary.split("\n").length} news lines into prompt`);
      }

      const systemPrompt = buildSystemPrompt();
      const userPrompt = buildUserPrompt(context, newsSummary || undefined);

      const fundCount = context.contributions.length;
      const maxTokens = Math.min(3000 + fundCount * 400, 6000);
      console.log(`[AnalysisService] Using max_tokens=${maxTokens} for ${fundCount} funds`);

      const rawResponse = await Promise.race([
        useCustomConfig
          ? callAiWithConfig(options!.aiConfig!, systemPrompt, userPrompt, maxTokens)
          : callAi(systemPrompt, userPrompt, maxTokens),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("AI request timeout")), timeoutMs)
        ),
      ]);
      const aiResult = processAiResponse(rawResponse, context, modelName);
      const withKnowledgeCard = ensureKnowledgeCard(aiResult, context);
      cacheService.set(cacheKey, JSON.stringify(withKnowledgeCard));
      return withKnowledgeCard;
    } catch (err: unknown) {
      console.warn("[AnalysisService] AI failed:", (err as Error).message);
    }
  }

  return ensureKnowledgeCard(ruleService.generate(context), context);
}
