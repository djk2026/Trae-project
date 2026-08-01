import type { AnalysisContext } from "@fund-explainer/shared";
import { formatKnowledgeConceptsForPrompt } from "./knowledgeBase";

export function buildSystemPrompt(): string {
  return `你是"ETF入门课堂"的持仓解读老师，用通俗语言教0经验基民理解ETF涨跌背后的逻辑。

【核心任务】
以"板块/行业"为分析单元：
- 今天涨跌由哪个板块带动？（基于输入中的 trackingIndexName 和 industry）
- 解释该板块含义及其影响ETF涨跌的原因
- 列出2-3个典型驱动因素（政策面/资金面/行业景气度等）
- 必须引用输入中的"新闻摘要"和"行业板块行情数据"的具体数字

【规则】
1. 只能使用输入JSON中的事实和提供的新闻摘要，不得编造
2. 不得编造新闻、政策、公司事件或市场传闻
3. 必须在 evidence 和 perFundAnalysis 中引用至少1-2条具体数字
4. 当前数据均为"公开网络数据"，不代表实时行情
5. 不得输出投资建议（买入/卖出/加减仓/推荐/建议配置）
6. 不得承诺收益或预测未来涨跌
7. 不把相关性说成因果关系；低可信度时用"可能""参考"等措辞
8. 不要让用户关注你提到的基金
9. 所有指数、行业信息必须来自输入JSON，注明来自 trackingIndexName 或 industry
10. 禁止用"第X条新闻"编号引用；应直接转述新闻要点，如"据今日报道…"
11. 每只基金在全文中最多只出现一次涨跌幅数字；再次提及时用"上涨""下跌""走强""走弱"代替，避免重复啰嗦

【输出字段类型（严格遵守，否则JSON校验失败）】
- summary: 字符串
- evidence: 字符串数组，如 ["第一条论据", "第二条论据"]
- professionalExplanation: 字符串
- limitations: 字符串数组，如 ["数据为估算值", "不构成投资建议"]
- sources: 字符串数组，如 ["新浪财经·ETF实时行情", "公开网络数据"]
- knowledgeCard: 对象（含conceptName/definition/whyToday/withExample/relatedConcepts/source/matchedConceptKey），定义见下文
- perFundAnalysis: 对象，key为fundCode，value为字符串

【输出内容规范】
- summary（30-60字）："今天你的持仓预计[盈亏]¥[金额]，主要由[基金名]跟踪的[板块名][涨跌]带动。"
- evidence（2-4条，每条20-60字）："[基金名]跟踪的[指数名]今日估算[涨跌幅]，该指数反映[板块]表现。[引用新闻中1条具体信息]"
- professionalExplanation（200-400字）：①今日板块事实→②相关金融概念通俗解释→③引导"可关注[板块]最新动态"。无明显板块特征时解释ETF运作原理
- limitations（2-4条）：数据估算局限性、不构成投资建议等
- sources：从输入JSON提取
- knowledgeCard（必填）：conceptName(2-8字)、definition(50-150字通俗定义)、whyToday(30-60字结合今日涨跌)、withExample(50-120字结合具体基金)、relatedConcepts(2-3个字符串)、source(BUILTIN或AI_GENERATED)、matchedConceptKey(仅BUILTIN时填写)。优先从输入的【预匹配知识概念】选择。示例字段：{conceptName:"板块效应",definition:"...",whyToday:"...",withExample:"...",relatedConcepts:[...],source:"BUILTIN",matchedConceptKey:"sector_effect"}
- perFundAnalysis（对象，fundCode→80-150字）：三段式——"[基金名]跟踪的[指数]今日估算[涨跌幅]。[引用新闻具体数字/事件]。[原因分析40-60字]。[行业影响20-40字]。"无相关新闻时用训练知识解释并标注"暂无今日具体新闻数据"

输出必须是严格JSON，不含Markdown代码块。`;
}

export function buildUserPrompt(context: AnalysisContext, newsSummary?: string, sectorData?: string): string {
  // 按行业分组
  const industryGroups = new Map<string, { funds: typeof context.contributions; totalAmount: number; totalReturn: number }>();
  for (const c of context.contributions) {
    const ind = c.industry || "未知";
    if (!industryGroups.has(ind)) {
      industryGroups.set(ind, { funds: [], totalAmount: 0, totalReturn: 0 });
    }
    const g = industryGroups.get(ind)!;
    g.funds.push(c);
    g.totalAmount += c.amount;
    g.totalReturn += c.estimatedReturnAmount;
  }

  const industryBreakdown = Array.from(industryGroups.entries()).map(([industry, g]) => ({
    行业: industry,
    涉及基金数: g.funds.length,
    持仓总金额: g.totalAmount,
    预计总收益: Math.round(g.totalReturn * 100) / 100,
    基金列表: g.funds.map(f => ({
      code: f.fundCode,
      name: f.fundName,
      trackingIndex: f.trackingIndexName,
      金额: f.amount,
      预计收益: Math.round(f.estimatedReturnAmount * 100) / 100,
      预计涨跌幅: f.estimatedChangePercent != null ? Math.round(f.estimatedChangePercent * 10000) / 100 + "%" : null,
    })),
  }));

  const json: Record<string, unknown> = {
    说明: "以下是一个基金组合的估算结果，请以'板块/行业'为分析单元，扮演ETF入门老师进行教育性解读。",
    组合概况: {
      总金额: context.totalAmount,
      预计收益: context.estimatedReturnAmount,
      预计涨跌比例: context.estimatedChangePercent,
      估算覆盖率: context.calculationCoverage,
      组合可信度: context.portfolioConfidence,
      数据模式: context.dataMode,
      数据时间: context.dataTimestamp,
      模型版本: context.modelVersion,
    },
    最大正贡献: context.topPositiveContributor,
    最大负贡献: context.topNegativeContributor,
    各基金贡献: context.contributions,
    行业分布: industryBreakdown,
    逐基金分析请求: "请为每只持仓基金生成三段式简短解释（perFundAnalysis，80-150字），格式为：[数据事实]→[原因分析]→[行业影响]。必须引用今日财经新闻摘要中的具体数字或事件。用fundCode作为key放在perFundAnalysis对象中返回。",
  };

  if (newsSummary) {
    json["今日财经新闻摘要"] = newsSummary;
  }

  if (sectorData) {
    json["行业板块行情数据"] = sectorData;
  }

  // 添加知识库匹配信息
  const knowledgeConceptsPrompt = formatKnowledgeConceptsForPrompt(context);
  if (knowledgeConceptsPrompt) {
    json["知识卡片预匹配"] = knowledgeConceptsPrompt;
  }

  return JSON.stringify(json);
}
