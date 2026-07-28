import type { AiOutputSchema, AnalysisContext } from "@fund-explainer/shared";

const FORBIDDEN_PATTERNS: { pattern: RegExp; reason: string }[] = [
  { pattern: /建议\s*(买入|卖出|加仓|减仓|增持|减持)/, reason: "包含买卖建议" },
  { pattern: /推荐.{1,10}(基金|ETF|产品)/, reason: "包含基金推荐" },
  { pattern: /明日.*(一定|肯定|必然|铁定).*(上涨|下跌|涨|跌)/, reason: "包含确定性涨跌预测" },
  { pattern: /未来.*(一定|肯定|必然).*(上涨|下跌)/, reason: "包含确定性涨跌预测" },
  { pattern: /保证.{1,15}(收益|盈利|赚钱)/, reason: "包含收益保证" },
  { pattern: /(年化|预期).{1,10}(收益率|回报).{1,15}\d+%/, reason: "包含收益承诺" },
  { pattern: /不会赔|稳赚|必涨|必跌/, reason: "包含极端断言" },
];

// 新闻编号引用 → 删除或替换为通用表述
const NEWS_REF_PATTERNS: [RegExp, string][] = [
  [/[（(]\s*新闻摘要\s*第?\s*\d+\s*条?\s*[）)]/g, ""],
  [/[（(]\s*第?\s*\d+\s*条?\s*新闻\s*[）)]/g, ""],
  [/[（(]\s*见\s*新闻\s*第?\s*\d+\s*条?\s*[）)]/g, ""],
  [/[（(]\s*参见\s*新闻\s*第?\s*\d+\s*条?\s*[）)]/g, ""],
  [/根据新闻第\s*\d+\s*条[，,]/g, "据今日报道，"],
  [/新闻第\s*\d+\s*条\s*(显示|表明|提到|报道)/g, "今日报道"],
  [/第\s*\d+\s*条\s*新闻\s*(显示|表明|提到|报道)/g, "今日报道"],
];

function stripNewsReferences(text: string): string {
  let result = text;
  for (const [pattern, replacement] of NEWS_REF_PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  result = result.replace(/，\s*，/g, "，");
  result = result.replace(/[（(]\s*[）)]/g, "");
  result = result.replace(/\s{2,}/g, " ");
  result = result.replace(/，\s*。/g, "。");
  result = result.replace(/。\s*，/g, "，");
  return result;
}

// 可信度英文术语 → 中文映射（大小写不敏感）
const CONFIDENCE_REPLACEMENTS: [RegExp, string][] = [
  [/(可信度|置信度)\s*(为|是|：|:)\s*HIGH/i, "$1$2较高"],
  [/(可信度|置信度)\s*(为|是|：|:)\s*MEDIUM/i, "$1$2中等"],
  [/(可信度|置信度)\s*(为|是|：|:)\s*LOW/i, "$1$2较低"],
  [/(可信度|置信度)\s*HIGH/i, "$1较高"],
  [/(可信度|置信度)\s*MEDIUM/i, "$1中等"],
  [/(可信度|置信度)\s*LOW/i, "$1较低"],
];

function normalizeConfidenceTerms(text: string): string {
  let result = text;
  for (const [pattern, replacement] of CONFIDENCE_REPLACEMENTS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

export class AnalysisSafetyService {
  check(aiOutput: AiOutputSchema, context: AnalysisContext): { safe: boolean; reasons: string[] } {
    // 后处理：清理新闻编号引用和英文可信度术语
    aiOutput.summary = stripNewsReferences(aiOutput.summary);
    aiOutput.evidence = aiOutput.evidence.map(stripNewsReferences);
    aiOutput.professionalExplanation = stripNewsReferences(aiOutput.professionalExplanation);
    if (aiOutput.perFundAnalysis) {
      for (const key of Object.keys(aiOutput.perFundAnalysis)) {
        aiOutput.perFundAnalysis[key] = stripNewsReferences(aiOutput.perFundAnalysis[key]);
      }
    }
    const reasons: string[] = [];
    const fullText = [
      aiOutput.summary,
      ...aiOutput.evidence,
      aiOutput.professionalExplanation,
      ...aiOutput.limitations,
    ].join(" ");

    // 1. 关键词检查
    for (const rule of FORBIDDEN_PATTERNS) {
      if (rule.pattern.test(fullText)) {
        reasons.push(rule.reason);
      }
    }

    // 2. 金额一致性检查
    const inputReturnAmount = Math.abs(context.estimatedReturnAmount);
    const mentionedAmounts = [...fullText.matchAll(/e?¥\s*([\d,.]+)/gi)]
      .map(m => parseFloat(m[1].replace(/,/g, "")));

    for (const amount of mentionedAmounts) {
      // 如果提到的金额与输入相差超过50%且超过10元
      if (inputReturnAmount > 0 && Math.abs(amount - inputReturnAmount) > Math.max(inputReturnAmount * 0.5, 10)) {
        reasons.push(`AI输出的金额(${amount})与计算结果(${Math.round(inputReturnAmount * 100) / 100})不一致`);
        break;
      }
    }

    return { safe: reasons.length === 0, reasons };
  }
}
