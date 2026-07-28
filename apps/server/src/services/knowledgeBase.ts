import type { KnowledgeCard, AnalysisContext } from "@fund-explainer/shared";

export interface KnowledgeConcept {
  key: string;
  conceptName: string;
  definition: string;
  relatedConcepts: string[];
  matchKeywords: string[];
  whyTodayTemplate: string;
  exampleTemplate: string;
}

/** 预建 ETF 金融概念知识库 */
export const KNOWLEDGE_CONCEPTS: KnowledgeConcept[] = [
  {
    key: "sector_effect",
    conceptName: "板块效应",
    definition: "板块效应指同一行业的股票，由于受到相同的政策、经济周期、供需关系等因素影响，其价格往往表现出同涨同跌的趋势。ETF 因跟踪特定板块指数，涨跌直接反映该板块整体表现。",
    relatedConcepts: ["行业轮动", "指数跟踪"],
    matchKeywords: ["行业", "板块", "半导体", "医药", "新能源", "军工", "消费", "白酒", "银行", "券商", "地产", "煤炭", "钢铁", "有色", "化工", "农业", "光伏", "汽车", "电力"],
    whyTodayTemplate: "今天你的持仓中，{fundName}等基金属于{industry}板块，该板块今日{action}，正好体现了'板块效应'的规律。",
    exampleTemplate: "比如你持有的{fundName}跟踪的是{index}，该指数由一批{industry}公司组成。当{industry}行业有利好消息时，整个板块一起上涨，你的 ETF 也随之受益。",
  },
  {
    key: "sector_rotation",
    conceptName: "行业轮动",
    definition: "行业轮动是指在经济周期的不同阶段，资金在不同行业之间流动切换的现象。例如经济复苏期资金偏好周期股（钢铁、有色），过热期转向消费，衰退期则流入防御性板块（医药、公用事业）。",
    relatedConcepts: ["板块效应", "市场风格切换"],
    matchKeywords: ["轮动", "切换", "风格", "周期", "成长", "价值", "大盘", "小盘"],
    whyTodayTemplate: "近期市场出现明显的板块轮动特征，你的持仓中{industry}板块今日{action}，可能反映了资金在当前阶段的偏好。",
    exampleTemplate: "以你持有的{fundName}为例，当市场资金从科技股轮动到消费股时，你的半导体 ETF 可能下跌而消费 ETF 上涨。今天的涨跌可能就属于这种轮动的一部分。",
  },
  {
    key: "broad_vs_sector",
    conceptName: "宽基 vs 行业指数",
    definition: "宽基指数覆盖多个行业（如沪深 300 含金融、消费、科技等），波动相对温和；行业指数专注单一行业（如半导体 ETF），波动更大。宽基 ETF 适合了解市场整体趋势，行业 ETF 适合看准某个方向。",
    relatedConcepts: ["板块效应", "行业轮动"],
    matchKeywords: ["沪深300", "上证50", "中证500", "中证1000", "创业板", "科创50", "宽基"],
    whyTodayTemplate: "你持有{fundName}等宽基 ETF，今天其{action}反映了整个市场的多空博弈，而非单一行业的推动。",
    exampleTemplate: "你持有的{fundName}跟踪{index}，它包含金融、消费、科技等多个行业。今天如果金融板块涨但科技板块跌，ETF 的最终涨跌就是这些板块加权平均的结果。",
  },
  {
    key: "etf_premium_discount",
    conceptName: "ETF 折溢价",
    definition: "ETF 有两个价格：实际持仓对应的净值（IOPV）和交易所的买卖价格。当场内交易价格高于净值时为溢价，低于净值时为折价。溢价过高可能意味着买入成本偏高，折价过大则可能存在套利机会。",
    relatedConcepts: ["流动性风险", "指数跟踪"],
    matchKeywords: ["溢价", "折价", "净值", "IOPV", "交易价格"],
    whyTodayTemplate: "今日市场波动较大，你的{fundName}等 ETF 可能出现折溢价变化，了解这个概念有助于判断买入时机是否合理。",
    exampleTemplate: "你持有的{fundName}今天如果交易价格比实际净值高出 2%，说明存在 2% 的溢价。这意味着你此时买入实际多付了 2% 的成本。盘中估算参考的是净值方向，而非交易价格。",
  },
  {
    key: "tracking_error",
    conceptName: "跟踪误差",
    definition: "跟踪误差衡量 ETF 实际收益与所跟踪指数收益之间的偏离程度。误差越小说明 ETF'跟得越准'。误差来源包括管理费、现金拖累、成分股调整延迟等。选择 ETF 时，跟踪误差是重要参考指标。",
    relatedConcepts: ["ETF 折溢价", "指数编制"],
    matchKeywords: ["跟踪", "误差", "偏离", "拟合"],
    whyTodayTemplate: "你今天看到的{fundName}的估算涨跌幅是基于其跟踪的指数计算的，实际净值和估算之间可能存在跟踪误差。",
    exampleTemplate: "你持有的{fundName}跟踪{index}，当指数涨 1% 时，ETF 实际涨幅可能是 0.95%（考虑管理费和其它因素）。这就是跟踪误差的体现。",
  },
  {
    key: "market_style",
    conceptName: "市场风格切换",
    definition: "市场风格指资金在不同类型股票之间的偏好，主要分'大盘 vs 小盘'和'价值 vs 成长'两类维度。当资金从大盘价值股流向小盘成长股时，对应的 ETF 会表现出截然不同的走势。",
    relatedConcepts: ["行业轮动", "板块效应"],
    matchKeywords: ["大盘", "小盘", "价值", "成长", "红利", "科创", "创业板", "中证1000", "中证2000"],
    whyTodayTemplate: "今天{industry}板块{action}幅度较大，观察你持仓的风格分布有助于理解背后是'大盘行情'还是'小盘行情'。",
    exampleTemplate: "如果你同时持有沪深 300 ETF（大盘风格）和科创 50 ETF（成长风格），当市场偏好大盘价值时，沪深 300 ETF 表现通常优于科创 50 ETF。",
  },
  {
    key: "capital_flow",
    conceptName: "资金流向",
    definition: "主力资金流向反映大资金（机构、游资）的进出动向。资金净流入意味着大资金在买入，往往推动相关板块上涨；净流出则相反。ETF 的份额变化也是重要参考——份额持续增加意味着资金在借道 ETF 入场。",
    relatedConcepts: ["板块效应", "行业轮动"],
    matchKeywords: ["资金", "主力", "净流入", "净流出", "北向", "外资", "份额"],
    whyTodayTemplate: "今天你持仓涉及的{industry}板块资金面出现变化，这可能是涨跌的深层原因。",
    exampleTemplate: "你持有的{fundName}今天估算{action}，可能和{industry}板块资金流向有关。如果该板块今日主力资金净流入且 ETF 份额增加，说明有增量资金在布局。",
  },
  {
    key: "valuation",
    conceptName: "估值（PE/PB）",
    definition: "PE（市盈率）= 股价 ÷ 每股收益，衡量回本年限。PB（市净率）= 股价 ÷ 每股净资产。低估值不一定便宜（可能盈利差），高估值不一定贵（可能高增长）。投资 ETF 时，关注指数整体的 PE/PB 分位数比单看数值更有意义。",
    relatedConcepts: ["宽基 vs 行业指数", "市场风格切换"],
    matchKeywords: ["估值", "PE", "PB", "市盈率", "市净率", "估值分位", "低估", "高估", "便宜", "贵"],
    whyTodayTemplate: "你持有的{fundName}所属的{industry}板块，其估值水平是判断长期投资价值的重要参考。",
    exampleTemplate: "你持有的{fundName}所属指数目前的 PE 如果处于历史 20% 分位以下，意味着比历史上 80% 的时间都便宜，属于估值偏低区间。但便宜不等于马上会涨——估值修复需要时间。",
  },
  {
    key: "index_rebalance",
    conceptName: "指数调仓",
    definition: "指数编制机构每隔一定周期（通常是每半年）会调整指数成分股——剔除表现差的股票，纳入符合标准的新股票。调仓期间，被剔除的股票可能被大量卖出（承压），新纳入的股票会被基金大量买入（利好）。",
    relatedConcepts: ["跟踪误差", "ETF 折溢价"],
    matchKeywords: ["调仓", "成分股", "纳入", "剔除", "指数调整", "定期调整"],
    whyTodayTemplate: "近期可能是{fundName}所跟踪指数的调仓窗口期，了解调仓机制有助于理解短期波动。",
    exampleTemplate: "你持有的{fundName}跟踪的{index}若在 6 月进行成分股调整，新纳入的股票会被大量指数基金买入，可能产生短期上涨；被剔除的股票则可能下跌。",
  },
  {
    key: "commodity_stock_link",
    conceptName: "商品与股市联动",
    definition: "大宗商品（如原油、铜、碳酸锂）价格变动会传导至相关行业股票。例如油价上涨利好石油开采企业，锂价上涨利好新能源产业链上游。但传导需要时间，且股市反应往往提前于商品价格见顶/底。",
    relatedConcepts: ["板块效应", "资金流向"],
    matchKeywords: ["商品", "期货", "原油", "铜", "锂", "碳酸锂", "黄金", "煤炭", "钢铁", "有色", "化工", "农产品", "棕榈油", "豆粕"],
    whyTodayTemplate: "今日商品期货价格出现波动，你持有的{fundName}的{action}很可能与相关商品价格联动有关。",
    exampleTemplate: "你持有的{fundName}属于{industry}板块，当碳酸锂期货价格上涨时，锂电产业链上游企业盈利预期改善，带动整个板块的 ETF 上涨。这就是商品价格向股市传导的典型例子。",
  },
  {
    key: "policy_driven",
    conceptName: "政策驱动型板块",
    definition: "某些行业受政策影响极大——政策利好可以带来爆发式增长，政策收紧则可能让板块承压。典型代表包括新能源（补贴退坡/加码）、房地产（调控松紧）、医药（集采政策）、半导体（国产替代政策）等。",
    relatedConcepts: ["板块效应", "行业轮动"],
    matchKeywords: ["政策", "补贴", "调控", "集采", "监管", "利好", "文件", "会议", "国常会", "发改委", "工信部", "央行", "降息", "降准", "利率", "LPR"],
    whyTodayTemplate: "今日有关{industry}的政策/消息值得关注，这可能直接驱动了你持仓中相关 ETF 的{action}。",
    exampleTemplate: "你持有的{fundName}属于{industry}板块，这是一个政策敏感型行业。比如当新能源补贴政策出台时，相关 ETF 往往反应剧烈。留意政策风向是这个板块投资者的必修课。",
  },
  {
    key: "northbound_funds",
    conceptName: "北向资金",
    definition: "北向资金指通过沪深港通从香港流入 A 股的外资。北向资金偏好基本面优良的大盘蓝筹股，其持续流入/流出往往反映外资对 A 股整体态度。单日大额流入或流出可能对指数产生明显影响。",
    relatedConcepts: ["资金流向", "宽基 vs 行业指数"],
    matchKeywords: ["北向", "外资", "沪深港通", "深股通", "沪股通", "净买入", "净卖出"],
    whyTodayTemplate: "今日北向资金动态值得关注，你持有的{fundName}等基金可能受到外资流向的影响。",
    exampleTemplate: "你持有的{fundName}以大盘蓝筹股为主，这类股票正是北向资金偏好的标的。如果今天北向资金大幅净流入，指数往往表现强势；反之则可能承压。",
  },
  {
    key: "dividend_reinvest",
    conceptName: "分红与复权",
    definition: "ETF 持有的股票分红时，分红资金会体现在基金净值中。你的持有金额按确认净值计算，已包含分红因素。'复权'是修正因分红除息导致的价格缺口，让你看到的涨跌幅更真实地反映投资收益。",
    relatedConcepts: ["估值（PE/PB）", "ETF 折溢价"],
    matchKeywords: ["分红", "股息", "复权", "除息", "除权", "红利", "现金分红"],
    whyTodayTemplate: "如果你持有的{fundName}等基金近期涉及分红，了解分红机制有助于正确理解净值变化。",
    exampleTemplate: "假设你持有的{fundName}在分红日每股分红 0.1 元，分红后净值会相应下调 0.1 元，但这不代表你亏损了——分红资金已经进入你的账户。我们显示的估算涨跌幅采用的是'复权'价格变化。",
  },
  {
    key: "liquidity_risk",
    conceptName: "流动性风险",
    definition: "流动性指买卖 ETF 的便利程度。日均成交额越大，买卖价差越小，交易成本越低。小规模或冷门 ETF 可能面临'想卖卖不掉'或'卖价不理想'的风险。投资前关注 ETF 的日均成交额和规模很重要。",
    relatedConcepts: ["ETF 折溢价", "跟踪误差"],
    matchKeywords: ["流动性", "成交额", "成交量", "规模", "换手率", "买卖价差", "冷门"],
    whyTodayTemplate: "你持有的{fundName}这类 ETF，流动性水平会影响你的实际买卖体验。",
    exampleTemplate: "你持有的{fundName}如果日均成交额超过 5000 万元，属于流动性较好的 ETF，买卖价差通常较小（约 0.1% 以内）。反之如果日均成交额只有几十万，买卖时可能需要承担更大的价差成本。",
  },
  {
    key: "compound_effect",
    conceptName: "复利效应",
    definition: "复利指'利滚利'——你的收益持续再投资，本金越滚越大。ETF 定投的核心就是利用复利：通过长期坚持买入、红利再投，时间越长积累越明显。但复利需要时间，短期波动是正常现象。",
    relatedConcepts: ["分红与复权", "估值（PE/PB）"],
    matchKeywords: ["复利", "定投", "长期", "积累", "时间", "滚雪球", "坚持"],
    whyTodayTemplate: "单日的涨跌在复利视角下只是长期旅程中的一小步，你持有的{fundName}今天{action}，但不改长期积累的价值。",
    exampleTemplate: "假设你持有的{fundName}每年平均涨 8%，坚持 10 年后你的持有金额通过复利效应大约能翻倍。今天 ±2% 的波动在 10 年维度看只是一条向上曲线上的小锯齿。",
  },
];

/**
 * 根据分析上下文匹配最相关的知识概念。
 * 遍历所有持仓的 industry 和 trackingIndexName，与概念关键词匹配。
 * 返回匹配到的概念列表，按匹配得分降序排列（最多 3 条）。
 */
export function matchKnowledgeConcepts(context: AnalysisContext): KnowledgeConcept[] {
  const scores = new Map<string, number>();

  for (const contrib of context.contributions) {
    const searchTexts: string[] = [];
    if (contrib.industry) searchTexts.push(contrib.industry);
    if (contrib.trackingIndexName) searchTexts.push(contrib.trackingIndexName);
    if (contrib.fundName) searchTexts.push(contrib.fundName);

    for (const concept of KNOWLEDGE_CONCEPTS) {
      for (const keyword of concept.matchKeywords) {
        for (const text of searchTexts) {
          if (text.includes(keyword) || keyword.includes(text)) {
            scores.set(concept.key, (scores.get(concept.key) || 0) + 1);
          }
        }
      }
    }
  }

  // 按得分降序排列
  const sorted = [...scores.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  return sorted
    .map(([key]) => KNOWLEDGE_CONCEPTS.find(c => c.key === key)!)
    .filter(Boolean);
}

/**
 * 将匹配到的知识概念格式化为 AI prompt 中的文本。
 * 包含概念的完整信息，让 AI 选择和定制。
 */
export function formatKnowledgeConceptsForPrompt(context: AnalysisContext): string {
  const matched = matchKnowledgeConcepts(context);

  if (matched.length === 0) {
    return "无预匹配概念，请根据持仓特征自行选择最相关的金融概念生成知识卡片。";
  }

  const parts: string[] = [];
  parts.push("【预匹配知识概念】以下是从知识库中根据你的持仓匹配的概念，请从中选择 1 个最相关的生成知识卡片：");

  for (const concept of matched) {
    // 找到最匹配的持仓用于模板填充
    const bestMatch = findBestMatchForConcept(context, concept);

    const direction = bestMatch && bestMatch.estimatedChangePercent != null
      ? (bestMatch.estimatedChangePercent >= 0 ? "上涨" : "下跌")
      : "波动";
    const action = bestMatch && bestMatch.estimatedChangePercent != null
      ? (bestMatch.estimatedChangePercent >= 0 ? "表现活跃" : "出现回调")
      : "有所变化";

    parts.push(`---
概念名：${concept.conceptName}
定义：${concept.definition}
为什么今天讲：${fillTemplate(concept.whyTodayTemplate, bestMatch, direction, action)}
结合持仓举例：${fillTemplate(concept.exampleTemplate, bestMatch, direction, action)}
相关概念标签：${concept.relatedConcepts.join("、")}
匹配关键词：${concept.matchKeywords.slice(0, 5).join("、")}
key: ${concept.key}
---`);
  }

  return parts.join("\n");
}

function findBestMatchForConcept(context: AnalysisContext, concept: KnowledgeConcept) {
  for (const contrib of context.contributions) {
    const texts = [contrib.industry, contrib.trackingIndexName, contrib.fundName].filter(Boolean) as string[];
    for (const keyword of concept.matchKeywords) {
      for (const text of texts) {
        if (text.includes(keyword) || keyword.includes(text)) {
          return contrib;
        }
      }
    }
  }
  return context.contributions[0] || null;
}

function fillTemplate(
  template: string,
  contrib: { fundName: string; industry: string; trackingIndexName: string | null; estimatedChangePercent: number | null } | null,
  direction: string,
  action: string,
): string {
  if (!contrib) return template;

  return template
    .replace(/\{fundName\}/g, contrib.fundName)
    .replace(/\{industry\}/g, contrib.industry || "相关")
    .replace(/\{index\}/g, contrib.trackingIndexName || "对应指数")
    .replace(/\{direction\}/g, direction)
    .replace(/\{action\}/g, action);
}

/**
 * 根据概念 key 构建完整的 KnowledgeCard。
 * 用于 AI 选择预建概念时直接返回。
 */
export function buildBuiltinKnowledgeCard(
  concept: KnowledgeConcept,
  context: AnalysisContext,
): KnowledgeCard {
  const bestMatch = findBestMatchForConcept(context, concept);

  const direction = bestMatch && bestMatch.estimatedChangePercent != null
    ? (bestMatch.estimatedChangePercent >= 0 ? "上涨" : "下跌")
    : "波动";
  const action = bestMatch && bestMatch.estimatedChangePercent != null
    ? (bestMatch.estimatedChangePercent >= 0 ? "表现活跃" : "出现回调")
    : "有所变化";

  return {
    conceptName: concept.conceptName,
    definition: concept.definition,
    whyToday: fillTemplate(concept.whyTodayTemplate, bestMatch, direction, action),
    withExample: fillTemplate(concept.exampleTemplate, bestMatch, direction, action),
    relatedConcepts: concept.relatedConcepts,
    source: "BUILTIN",
    matchedConceptKey: concept.key,
  };
}

/**
 * 按概念名称查找（中文名精确匹配）
 */
export function getConceptByName(name: string): KnowledgeConcept | undefined {
  return KNOWLEDGE_CONCEPTS.find(c => c.conceptName === name);
}

/**
 * 返回所有概念的轻量列表（conceptName + definition），供前端展示
 */
export function getAllConceptSummaries(): { conceptName: string; definition: string; relatedConcepts: string[] }[] {
  return KNOWLEDGE_CONCEPTS.map(c => ({
    conceptName: c.conceptName,
    definition: c.definition,
    relatedConcepts: c.relatedConcepts,
  }));
}