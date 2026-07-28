/**
 * 演示基金 Mock 数据
 * 当前为演示模式，数据不代表实时行情。
 */
import {
  type Fund,
  FundType,
  Market,
  SupportLevel,
  EstimateConfidence,
  ExplanationConfidence,
} from "@fund-explainer/shared";

const DATA_TIME = "2026-07-14 14:30:00";
const DATA_SOURCE = "演示数据·仅供参考";

export const DEMO_FUNDS: Fund[] = [
  {
    code: "000001",
    name: "沪深300指数基金",
    type: FundType.INDEX,
    trackingIndex: "沪深300",
    targetETF: "华泰柏瑞沪深300ETF (510300)",
    market: Market.A_SHARE,
    industry: "宽基指数",
    demoChange: 0.0052,
    estimateConfidence: EstimateConfidence.HIGH,
    explanationConfidence: ExplanationConfidence.HIGH,
    supportLevel: SupportLevel.SUPPORTED,
    dataTime: DATA_TIME,
    dataSource: DATA_SOURCE,
    isExperimental: false,
    oneLiner: "沪深300今日小幅上涨，重仓金融和消费板块带动明显。",
    evidence: [
      "沪深300指数涨0.52%",
      "金融板块贡献约35%涨幅",
      "消费板块贡献约25%涨幅",
      "该基金近3个月日均跟踪误差<0.05%",
    ],
    professionalNote:
      "沪深300指数由沪深市场中规模大、流动性好的最具代表性的300只证券组成。该指数基金紧密跟踪标的指数，净值与指数走势高度同步。当前估算基于指数实时行情和最近披露净值进行。",
    limitations: "盘中估算非正式净值，最终以基金公司披露为准。",
  },
  {
    code: "000002",
    name: "中证500指数基金",
    type: FundType.INDEX,
    trackingIndex: "中证500",
    targetETF: "南方中证500ETF (510500)",
    market: Market.A_SHARE,
    industry: "宽基指数",
    demoChange: -0.0038,
    estimateConfidence: EstimateConfidence.HIGH,
    explanationConfidence: ExplanationConfidence.HIGH,
    supportLevel: SupportLevel.SUPPORTED,
    dataTime: DATA_TIME,
    dataSource: DATA_SOURCE,
    isExperimental: false,
    oneLiner: "中证500今日小幅下跌，中小盘股整体承压。",
    evidence: [
      "中证500指数跌0.38%",
      "中小盘个股普遍下跌",
      "日内跌幅主要集中在早盘",
      "下午跌幅有所收窄",
    ],
    professionalNote:
      "中证500指数由全部A股中剔除沪深300指数成份股及总市值排名前300名的股票后，总市值排名靠前的500只股票组成。该基金跟踪误差较低，估算精度较高。",
    limitations: "盘中估算非正式净值，最终以基金公司披露为准。",
  },
  {
    code: "000003",
    name: "中证1000指数基金",
    type: FundType.INDEX,
    trackingIndex: "中证1000",
    targetETF: "华夏中证1000ETF (159845)",
    market: Market.A_SHARE,
    industry: "宽基指数",
    demoChange: -0.0071,
    estimateConfidence: EstimateConfidence.MEDIUM,
    explanationConfidence: ExplanationConfidence.MEDIUM,
    supportLevel: SupportLevel.SUPPORTED,
    dataTime: DATA_TIME,
    dataSource: DATA_SOURCE,
    isExperimental: false,
    oneLiner: "中证1000今日跌幅较大，小盘股市场情绪偏弱。",
    evidence: [
      "中证1000指数跌0.71%",
      "小盘股整体表现弱于大中盘",
      "市场成交量偏低",
      "半数以上成份股下跌",
    ],
    professionalNote:
      "中证1000指数选取中证800指数样本以外的规模偏小且流动性好的1000只证券。小盘股波动通常大于大中盘，单日涨跌幅度可能更大。该基金跟踪精度略低于沪深300类基金。",
    limitations: "小盘基金盘中估算偏差可能较大，仅供参考。",
  },
  {
    code: "000004",
    name: "科创50ETF联接基金",
    type: FundType.INDEX,
    trackingIndex: "科创50",
    targetETF: "华夏科创50ETF (588000)",
    market: Market.A_SHARE,
    industry: "科技科创板",
    demoChange: 0.0123,
    estimateConfidence: EstimateConfidence.HIGH,
    explanationConfidence: ExplanationConfidence.MEDIUM,
    supportLevel: SupportLevel.SUPPORTED,
    dataTime: DATA_TIME,
    dataSource: DATA_SOURCE,
    isExperimental: false,
    oneLiner: "科创50今日涨幅领先，半导体板块带动明显。",
    evidence: [
      "科创50指数涨1.23%",
      "半导体板块整体强势",
      "AI相关概念股活跃",
      "资金净流入科创板明显",
    ],
    professionalNote:
      "科创50指数由科创板中市值大、流动性好的50只证券组成。ETF联接基金通过投资目标ETF间接跟踪指数。科创50波动性高于主板宽基指数。",
    limitations: "科创板日内波动较大，盘中估算可能滞后于实时行情。",
  },
  {
    code: "000005",
    name: "创业板指数基金",
    type: FundType.INDEX,
    trackingIndex: "创业板指",
    targetETF: "易方达创业板ETF (159915)",
    market: Market.A_SHARE,
    industry: "创业板",
    demoChange: 0.0078,
    estimateConfidence: EstimateConfidence.HIGH,
    explanationConfidence: ExplanationConfidence.HIGH,
    supportLevel: SupportLevel.SUPPORTED,
    dataTime: DATA_TIME,
    dataSource: DATA_SOURCE,
    isExperimental: false,
    oneLiner: "创业板今日震荡走高，新能源和医药板块有所回暖。",
    evidence: [
      "创业板指涨0.78%",
      "新能源板块企稳反弹",
      "医药板块温和上涨",
      "日内走势呈V型反转",
    ],
    professionalNote:
      "创业板指由创业板中市值大、流动性好的100只股票组成，以新兴产业和高新技术企业为主。该基金跟踪精度较高。",
    limitations: "盘中估算非正式净值，最终以基金公司披露为准。",
  },
  {
    code: "000006",
    name: "半导体ETF联接基金",
    type: FundType.INDEX,
    trackingIndex: "国证半导体芯片",
    targetETF: "华夏半导体芯片ETF (159995)",
    market: Market.A_SHARE,
    industry: "半导体",
    demoChange: 0.0281,
    estimateConfidence: EstimateConfidence.HIGH,
    explanationConfidence: ExplanationConfidence.MEDIUM,
    supportLevel: SupportLevel.SUPPORTED,
    dataTime: DATA_TIME,
    dataSource: DATA_SOURCE,
    isExperimental: false,
    oneLiner: "半导体今日大幅领涨，AI芯片和国产替代双重驱动。",
    evidence: [
      "国证半导体芯片指数涨2.81%",
      "AI算力芯片需求强劲",
      "国产替代政策持续推动",
      "多家龙头公司业绩超预期",
    ],
    professionalNote:
      "国证半导体芯片指数选取芯片设计、制造、封测等产业链龙头公司。该行业受政策和全球科技周期双重影响，单日波动较大。ETF联接基金跟踪精度较高。",
    limitations: "行业基金波动剧烈，盘中估算仅供参考。",
  },
  {
    code: "000007",
    name: "新能源ETF联接基金",
    type: FundType.INDEX,
    trackingIndex: "中证新能源",
    targetETF: "华安新能源ETF (516160)",
    market: Market.A_SHARE,
    industry: "新能源",
    demoChange: -0.0154,
    estimateConfidence: EstimateConfidence.HIGH,
    explanationConfidence: ExplanationConfidence.MEDIUM,
    supportLevel: SupportLevel.SUPPORTED,
    dataTime: DATA_TIME,
    dataSource: DATA_SOURCE,
    isExperimental: false,
    oneLiner: "新能源今日继续回调，产能过剩担忧压制板块表现。",
    evidence: [
      "中证新能源指数跌1.54%",
      "光伏和锂电细分板块均下跌",
      "市场对产能过剩仍有担忧",
      "近期行业库存数据偏高",
    ],
    professionalNote:
      "中证新能源指数选取涉及可再生能源、新能源汽车、储能等领域上市公司。该行业受政策补贴、原材料价格、国际竞争等多重因素影响。",
    limitations: "行业基金波动大，盘中估算仅供参考。",
  },
  {
    code: "000008",
    name: "中证消费指数基金",
    type: FundType.INDEX,
    trackingIndex: "中证消费",
    targetETF: "汇添富中证主要消费ETF (159928)",
    market: Market.A_SHARE,
    industry: "消费",
    demoChange: 0.0021,
    estimateConfidence: EstimateConfidence.HIGH,
    explanationConfidence: ExplanationConfidence.HIGH,
    supportLevel: SupportLevel.SUPPORTED,
    dataTime: DATA_TIME,
    dataSource: DATA_SOURCE,
    isExperimental: false,
    oneLiner: "消费板块今日微涨，白酒龙头企稳但整体动能不足。",
    evidence: [
      "中证消费指数涨0.21%",
      "白酒板块小幅反弹",
      "食品饮料整体平稳",
      "家电板块表现偏弱",
    ],
    professionalNote:
      "中证消费指数选取食品饮料、家电、纺织服装等主要消费行业上市公司。消费板块与宏观经济和居民消费意愿密切相关。",
    limitations: "盘中估算非正式净值，最终以基金公司披露为准。",
  },
  {
    code: "000009",
    name: "医药ETF联接基金",
    type: FundType.INDEX,
    trackingIndex: "中证医药",
    targetETF: "易方达医药ETF (512010)",
    market: Market.A_SHARE,
    industry: "医药",
    demoChange: -0.0045,
    estimateConfidence: EstimateConfidence.HIGH,
    explanationConfidence: ExplanationConfidence.MEDIUM,
    supportLevel: SupportLevel.SUPPORTED,
    dataTime: DATA_TIME,
    dataSource: DATA_SOURCE,
    isExperimental: false,
    oneLiner: "医药板块今日小幅下跌，政策面不确定性仍存。",
    evidence: [
      "中证医药指数跌0.45%",
      "医疗器械板块相对抗跌",
      "创新药板块走势分化",
      "集采政策持续影响预期",
    ],
    professionalNote:
      "中证医药指数选取医药卫生行业上市公司。医药板块受政策（集采、医保谈判）、研发进展、流行病等多重因素影响。",
    limitations: "政策敏感行业，盘中估算仅供参考。",
  },
  {
    code: "000010",
    name: "中证红利指数基金",
    type: FundType.INDEX,
    trackingIndex: "中证红利",
    targetETF: "华泰柏瑞中证红利ETF (510880)",
    market: Market.A_SHARE,
    industry: "红利",
    demoChange: 0.0016,
    estimateConfidence: EstimateConfidence.HIGH,
    explanationConfidence: ExplanationConfidence.HIGH,
    supportLevel: SupportLevel.SUPPORTED,
    dataTime: DATA_TIME,
    dataSource: DATA_SOURCE,
    isExperimental: false,
    oneLiner: "红利指数今日微涨，高股息策略防御性凸显。",
    evidence: [
      "中证红利指数涨0.16%",
      "银行和煤炭板块表现稳健",
      "高股息个股资金流入",
      "市场避险情绪有所升温",
    ],
    professionalNote:
      "中证红利指数选取现金股息率高、分红稳定的上市公司。高股息策略在市场震荡时通常表现出较强的防御性。",
    limitations: "盘中估算非正式净值，最终以基金公司披露为准。",
  },
  {
    code: "000011",
    name: "恒生科技ETF联接基金",
    type: FundType.QDII,
    trackingIndex: "恒生科技指数",
    targetETF: "华夏恒生科技ETF (513180)",
    market: Market.HK,
    industry: "互联网科技",
    demoChange: 0.0195,
    estimateConfidence: EstimateConfidence.MEDIUM,
    explanationConfidence: ExplanationConfidence.MEDIUM,
    supportLevel: SupportLevel.SUPPORTED,
    dataTime: DATA_TIME,
    dataSource: DATA_SOURCE,
    isExperimental: false,
    oneLiner: "恒生科技今日涨幅明显，中概股和互联网龙头反弹。",
    evidence: [
      "恒生科技指数涨1.95%",
      "互联网龙头普涨",
      "南向资金持续净流入",
      "海外中概股情绪回暖",
    ],
    professionalNote:
      "恒生科技指数选取30家与科技主题高度相关的香港上市公司。该基金为QDII基金，净值受港股交易时间、汇率等多重因素影响。",
    limitations: "港股交易时间与A股不同，盘中估算可能存在滞后。",
  },
  {
    code: "000012",
    name: "纳斯达克100指数基金",
    type: FundType.QDII,
    trackingIndex: "纳斯达克100",
    targetETF: "广发纳斯达克100ETF (159941)",
    market: Market.US,
    industry: "科技",
    demoChange: 0.0088,
    estimateConfidence: EstimateConfidence.LOW,
    explanationConfidence: ExplanationConfidence.LOW,
    supportLevel: SupportLevel.DIRECTION_ONLY,
    dataTime: "2026-07-14 06:00:00",
    dataSource: "基于上一交易日收盘价·方向参考",
    isExperimental: false,
    oneLiner: "美股科技隔夜小幅上涨，AI板块继续领跑。",
    evidence: [
      "（上一交易日）纳斯达克100上涨0.88%",
    ],
    professionalNote:
      "纳斯达克100指数选取在纳斯达克上市的100家最大的非金融公司。由于时差，当前展示的是上一个美股交易日的收盘数据，仅供方向参考。",
    limitations:
      "当前展示为上一交易日收盘数据，非盘中实时估算。该基金暂不适合高精度盘中估算。",
    referenceRange: { min: -0.02, max: 0.02 },
  },
];

/** 默认模拟组合 */
export const DEFAULT_PORTFOLIO: { fundCode: string; amount: number }[] = [
  { fundCode: "000001", amount: 10000 },
  { fundCode: "000006", amount: 5000 },
  { fundCode: "000007", amount: 8000 },
  { fundCode: "000011", amount: 5000 },
];

/** 根据代码查找基金 */
export function findFundByCode(code: string): Fund | undefined {
  return DEMO_FUNDS.find((f) => f.code === code);
}

/** 搜索基金 */
export function searchFunds(keyword: string): Fund[] {
  if (!keyword.trim()) return [];
  const lower = keyword.toLowerCase().trim();
  return DEMO_FUNDS.filter(
    (f) =>
      f.code.includes(lower) ||
      f.name.toLowerCase().includes(lower) ||
      f.trackingIndex?.toLowerCase().includes(lower)
  );
}
