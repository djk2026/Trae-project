/**
 * 统一 API 响应结构
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  data: T;
  message: string;
  timestamp: string;
}

/**
 * API 错误响应
 */
export interface ApiError {
  success: false;
  errorCode: string;
  message: string;
  timestamp: string;
}

/**
 * 健康检查状态
 */
export interface HealthStatus {
  service: string;
  status: "ok" | "degraded" | "error";
  version: string;
  environment: string;
}

/**
 * 应用版本信息
 */
export interface AppVersion {
  version: string;
  stage: string;
  buildDate?: string;
}

/** 估算模型版本 */
export const MODEL_VERSION = "demo-estimate-v1";

/** ──────── 枚举 ──────── */

export enum DataMode {
  DEMO = "DEMO",
  PUBLIC_NETWORK = "PUBLIC_NETWORK",
  DEMO_FALLBACK = "DEMO_FALLBACK",
  AUTHORIZED_REALTIME = "AUTHORIZED_REALTIME",
}

export enum HoldingMode {
  SIMULATION = "SIMULATION",
  REAL = "REAL",
}

export enum SupportLevel {
  SUPPORTED = "SUPPORTED",
  DIRECTION_ONLY = "DIRECTION_ONLY",
  EXPERIMENTAL = "EXPERIMENTAL",
  UNSUPPORTED = "UNSUPPORTED",
}

export enum EstimateDirection {
  STRONG_UP = "STRONG_UP",
  SLIGHT_UP = "SLIGHT_UP",
  FLAT = "FLAT",
  SLIGHT_DOWN = "SLIGHT_DOWN",
  STRONG_DOWN = "STRONG_DOWN",
}

export enum EstimateConfidence {
  HIGH = "HIGH",
  MEDIUM = "MEDIUM",
  LOW = "LOW",
  UNSUPPORTED = "UNSUPPORTED",
}

export enum ExplanationConfidence {
  HIGH = "HIGH",
  MEDIUM = "MEDIUM",
  LOW = "LOW",
}

export enum FundType {
  STOCK = "STOCK",
  MIXED = "MIXED",
  BOND = "BOND",
  INDEX = "INDEX",
  QDII = "QDII",
  MONEY = "MONEY",
}

export enum Market {
  A_SHARE = "A_SHARE",
  HK = "HK",
  US = "US",
}

export enum StrategyType {
  INDEX_FUND = "INDEX_FUND",
  ETF_FEEDER = "ETF_FEEDER",
  DIRECTION_ONLY = "DIRECTION_ONLY",
  UNSUPPORTED = "UNSUPPORTED",
}

export enum FreshnessStatus {
  FRESH = "FRESH",
  STALE = "STALE",
  MISSING = "MISSING",
}

export enum PortfolioConfidence {
  HIGH = "HIGH",
  MEDIUM = "MEDIUM",
  LOW = "LOW",
  UNSUPPORTED = "UNSUPPORTED",
}

/** ──────── 基金相关类型 ──────── */

/** 基金搜索/列表项 */
export interface FundSearchResult {
  code: string;
  name: string;
  type: FundType;
  trackingIndexCode?: string;
  trackingIndexName?: string;
  industry: string;
  supportLevel: SupportLevel;
  estimateConfidence: EstimateConfidence;
  explanationConfidence: ExplanationConfidence;
  experimentFlag: boolean;
}

/** 基金详情 */
export interface FundDetail extends FundSearchResult {
  market: Market;
  targetEtfCode?: string;
  targetEtfName?: string;
  targetEtfAllocation?: number;
  cashAllocation?: number;
  sourceName: string;
  sourceDescription: string;
  trackingCoefficient?: number;
  trackingErrorAdjustment?: number;
  fxAdjustment?: number;
  customAdjustment?: number;
  rangeMin?: number;
  rangeMax?: number;
  oneLiner: string;
  evidence: string[];
  professionalNote: string;
  limitations: string;
  createdAt: string;
  updatedAt: string;
}

/** 市场行情快照 */
export interface MarketSnapshot {
  symbol: string;
  symbolName: string;
  symbolType: string;
  market: Market;
  changePercent: number;
  price: number;
  dataTimestamp: string;
  sourceName: string;
  isMock: boolean;
}

/** 演示场景 */
export interface DemoScenario {
  id: number;
  name: string;
  description: string;
  demoDate: string;
  holdings: { fundCode: string; amount: number }[];
  enabled: boolean;
}

/** 数据状态 */
export interface DataStatus {
  dataMode: DataMode;
  configuredMode: DataMode;
  effectiveMode: DataMode;
  sourceDescription: string;
  sourceDisclaimer: string;
  demoDate: string;
  dataTimestamp: string;
  isMock: boolean;
  isDelayed: boolean;
  hasRealDataSource: boolean;
  publicDataEnabled: boolean;
  dataServiceHealthy: boolean;
  lastRefreshTime: string | null;
  publicSupportedFundCount: number;
  fallbackReason: string | null;
}

/** 基金估算结果 */
export interface FundEstimate {
  fundCode: string;
  fundName: string;
  strategyType: StrategyType;
  supportLevel: SupportLevel;
  estimatedChangePercent: number | null;
  estimatedNav: number | null;
  rangeMin: number | null;
  rangeMax: number | null;
  direction: EstimateDirection;
  estimateConfidence: EstimateConfidence;
  explanationConfidence: ExplanationConfidence;
  confidenceReasons: string[];
  degradationReason: string | null;
  sourceDescription: string;
  dataTimestamp: string;
  freshnessStatus: FreshnessStatus;
  isMock: boolean;
  modelVersion: string;
}

/** 持仓输入 */
export interface HoldingInput {
  fundCode: string;
  amount: number;
  firstBuyDate?: string;
}

/** 组合计算请求 */
export interface PortfolioCalculationRequest {
  mode: HoldingMode;
  holdings: HoldingInput[];
}

/** 基金贡献（组合结果中的单项） */
export interface PortfolioFundContribution {
  fundCode: string;
  fundName: string;
  amount: number;
  estimatedPnL: number;
  estimatedReturn: number | null;
  contributionRate: number;
  rank: number;
  holdingWeight: number;
  estimateConfidence: EstimateConfidence;
  supportLevel: SupportLevel;
  direction: EstimateDirection;
  rangeMin: number | null;
  rangeMax: number | null;
  isApproximate: boolean;
  degradationReason: string | null;
}

/** 组合计算结果 */
export interface PortfolioCalculationResult {
  totalAmount: number;
  estimatedReturnAmount: number;
  estimatedChangePercent: number | null;
  calculableAmount: number;
  uncalculableAmount: number;
  calculationCoverage: number;
  contributions: PortfolioFundContribution[];
  holdingWeights: { fundCode: string; weight: number }[];
  topGainer: PortfolioFundContribution | null;
  topLoser: PortfolioFundContribution | null;
  topPositiveContributor: PortfolioFundContribution | null;
  topNegativeContributor: PortfolioFundContribution | null;
  portfolioConfidence: PortfolioConfidence;
  dataTimestamp: string;
  dataMode: DataMode;
  modelVersion: string;
}

/** ──────── 前端内部类型（已弃用直接Mock读取，保留兼容） ──────── */

/** 旧版 Fund（前端本地Mock用，阶段2后逐步废弃） */
export interface Fund {
  code: string;
  name: string;
  type: FundType;
  trackingIndex?: string;
  targetETF?: string;
  market: Market;
  industry: string;
  demoChange: number;
  referenceRange?: { min: number; max: number };
  estimateConfidence: EstimateConfidence;
  explanationConfidence: ExplanationConfidence;
  supportLevel: SupportLevel;
  dataTime: string;
  dataSource: string;
  isExperimental: boolean;
  oneLiner: string;
  evidence: string[];
  professionalNote: string;
  limitations: string;
}

export interface Holding {
  fundCode: string;
  amount: number;
  mode: HoldingMode;
}

export interface PortfolioSummary {
  totalAmount: number;
  totalEstimatedPnL: number;
  totalEstimatedReturn: number;
  fundCount: number;
  dataTime: string;
  isDemo: boolean;
}

export interface FundContribution {
  fund: Fund;
  amount: number;
  estimatedPnL: number;
  estimatedReturn: number;
  contributionRate: number;
  rank: number;
}

/** 旧版单基金分析结果（阶段1用） */
export interface FundAnalysisResult {
  fundCode: string;
  oneLiner: string;
  evidence: string[];
  professionalNote: string;
  limitations: string;
}

export interface PortfolioInterpretation {
  text: string;
  source: "RULE" | "AI";
  generatedAt: string;
}

/** ──────── 阶段4：AI分析类型 ──────── */

/** 分析上下文中的单个基金贡献 */
export interface AnalysisContextContribution {
  fundCode: string;
  fundName: string;
  fundType: FundType;
  amount: number;
  holdingWeight: number;
  estimatedReturnAmount: number;
  estimatedChangePercent: number | null;
  direction: EstimateDirection;
  estimateRange: { min: number | null; max: number | null };
  trackingIndexName: string | null;
  targetEtfName: string | null;
  market: Market;
  industry: string;
  estimateConfidence: EstimateConfidence;
  explanationConfidence: ExplanationConfidence;
  confidenceReasons: string[];
  degradationReason: string | null;
  freshnessStatus: FreshnessStatus;
  sourceDescription: string;
  isApproximate: boolean;
}

/** 发送给AI的分析上下文 */
export interface AnalysisContext {
  portfolioSummary: string;
  totalAmount: number;
  estimatedReturnAmount: number;
  estimatedChangePercent: number | null;
  calculationCoverage: number;
  portfolioConfidence: PortfolioConfidence;
  topPositiveContributor: AnalysisContextContribution | null;
  topNegativeContributor: AnalysisContextContribution | null;
  contributions: AnalysisContextContribution[];
  dataMode: DataMode;
  dataTimestamp: string;
  modelVersion: string;
}

/** 知识卡片 */
export interface KnowledgeCard {
  /** 概念名称（2-8字），如"板块效应""行业轮动" */
  conceptName: string;
  /** 核心定义（50-100字） */
  definition: string;
  /** 为什么今天讲解这个概念（30-60字） */
  whyToday: string;
  /** 结合用户持仓的具体例子（50-100字） */
  withExample: string;
  /** 相关概念标签（2-3条），如["行业轮动", "资金流向"] */
  relatedConcepts: string[];
  /** 来源：BUILTIN(预建知识库) 或 AI_GENERATED(AI自由生成) */
  source: "BUILTIN" | "AI_GENERATED";
  /** 如果是预建知识库匹配的，记录匹配的概念 key */
  matchedConceptKey?: string | null;
}

/** 分析结果（AI或规则） */
export interface AnalysisResult {
  summary: string;
  evidence: string[];
  professionalExplanation: string;
  limitations: string[];
  sources: string[];
  estimateConfidenceText?: string;
  explanationConfidenceText?: string;
  generatedBy: "AI" | "RULE";
  modelName: string | null;
  generatedAt: string;
  dataTimestamp: string;
  dataMode: DataMode;
  /** 结构化知识卡片：用于教育用户理解金融概念 */
  knowledgeCard?: KnowledgeCard;
  /** 逐基金分析：fundCode → 30-60字涨跌原因解释 */
  perFundAnalysis?: Record<string, string>;
}

/** 分析请求 */
export interface AnalysisRequest {
  mode: HoldingMode;
  holdings: HoldingInput[];
}

/** AI接口返回的原始结构（Zod校验用） */
export interface AiOutputSchema {
  summary: string;
  evidence: string[];
  professionalExplanation: string;
  limitations: string[];
  sources: string[];
  estimateConfidenceText?: string;
  explanationConfidenceText?: string;
  knowledgeCard?: KnowledgeCard;
  perFundAnalysis?: Record<string, string>;
}

/** ──────── 阶段5：公开网络数据类型 ──────── */

/** 行情快照同步结果详情 */
export interface MarketSnapshotRefreshDetail {
  symbol: string;
  type: string;
  status: "success" | "failed" | "fallback";
  source: string;
  errorMessage?: string;
}

/** 行情刷新响应 */
export interface MarketSnapshotRefreshResponse {
  requestedCount: number;
  successCount: number;
  failedCount: number;
  fallbackCount: number;
  dataTimestamp: string;
  dataMode: DataMode;
  details: MarketSnapshotRefreshDetail[];
}

/** Provider 状态 */
export interface ProviderStatus {
  mode: DataMode;
  healthy: boolean;
  lastError: string | null;
  lastSuccessAt: string | null;
  sourceName: string;
  isDelayed: boolean;
}

/** ──────── 阶段7：全量ETF数据类型 ──────── */

/** ETF基金基本信息 */
export interface EtfInfo {
  code: string;
  name: string;
  exchange: string;
  trackingIndex: string;
  fundType: string;
  /** 当日涨跌幅(%)，来自实时行情；null 表示暂无行情数据 */
  changePercent: number | null;
}

/** ETF列表响应 */
export interface EtfListResponse {
  total: number;
  etfs: EtfInfo[];
}

/** 历史日线数据点 */
export interface HistoricalDataPoint {
  date: string;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number | null;
  volume: number | null;
  amount: number | null;
  changePercent: number | null;
}

/** 历史数据响应 */
export interface HistoricalDataResponse {
  fundCode: string;
  fundName: string;
  days: number;
  data: HistoricalDataPoint[];
  source: string;
  fetchStatus: string;
  errorMessage: string | null;
}

/** 数据质量检查结果 */
export interface QualityCheckResult {
  checkType: string;
  severity: "low" | "medium" | "high";
  description: string;
  affectedSymbols: string[];
}

/** 数据质量检查响应 */
export interface QualityCheckResponse {
  timestamp: string;
  totalChecks: number;
  checks: QualityCheckResult[];
}

/** ──────── 推荐ETF（新手引导）──────── */

/** 单条推荐ETF（含推荐原因，教育性质，非投资建议） */
export interface RecommendedEtf {
  code: string;
  name: string;
  /** 推荐原因（教育性说明，解释该ETF代表什么、为何值得关注） */
  reason: string;
  trackingIndex: string;
  fundType: string;
  /** 当日涨跌幅(%)，来自实时行情；null 表示暂无行情数据 */
  changePercent: number | null;
  /** 分类标签：宽基指数 | 行业主题 | 跨境投资 | 策略指数 */
  category: string;
}

/** 推荐ETF列表响应 */
export interface RecommendedEtfResponse {
  recommended: RecommendedEtf[];
  updatedAt: string;
}

/** ──────── 历史回顾 ──────── */

/** 持仓入场记录（V1 兼容，已弃用） */
export interface HoldingEntry {
  fundCode: string;
  fundName: string;
  initialAmount: number;
  entryDate: string;
}

/** 持仓操作记录 */
export interface HoldingRecord {
  id: number;
  fundCode: string;
  fundName: string;
  operationType: "buy" | "sell";
  amount: number;
  operationDate: string;
}

/** 新增操作记录请求 */
export interface AddHoldingRecordRequest {
  fundCode: string;
  fundName: string;
  amount: number;
  operationType: "buy" | "sell";
  operationDate: string;
}

/** 最大回撤日信息 */
export interface DrawdownDayInfo {
  date: string;
  /** 当日下跌金额（负值） */
  dropAmount: number;
  /** 当日跌幅百分比 */
  dropPercent: number;
  /** 前一天涨跌金额 */
  prevDayChange: number;
  /** 前一天涨跌百分比 */
  prevDayChangePercent: number;
  /** 近一周（前5个交易日）日均涨跌 */
  weekAvgChange: number;
}

/** 单日快照 */
export interface DailySnapshot {
  date: string;
  currentValue: number;
  dailyReturn: number;
  dailyReturnPercent: number;
}

/** 单只基金的历史回顾 */
export interface FundHistoryItem {
  fundCode: string;
  fundName: string;
  initialAmount: number;
  entryDate: string;
  dailySnapshots: DailySnapshot[];
  totalReturn: number;
  totalReturnPercent: number;
  latestValue: number;
  /** 累计净投入（所有买入 - 所有赎回） */
  cumulativeNetInvestment: number;
}

/** 历史回顾响应 */
export interface HistoryResponse {
  period: { from: string; to: string };
  funds: FundHistoryItem[];
  portfolioDailyTotals: { date: string; totalValue: number; dailyTotalReturn: number }[];
  /** 组合级别最大回撤日信息，无回撤时为 null */
  maxDrawdownDay: DrawdownDayInfo | null;
}

/** ──────── 市场温度 ──────── */

/** 温度等级 */
export type MarketTemperatureLevel = "hot" | "normal" | "cold";

/** 市场温度数据 */
export interface MarketTemperature {
  level: MarketTemperatureLevel;
  label: string;               // "偏热" / "常温" / "偏冷"
  breadthRatio: number | null;  // 涨跌比
  upCount: number;             // 上涨家数
  downCount: number;           // 下跌家数
  flatCount: number;           // 平盘家数（change_percent = 0）
  noDataCount: number;         // 暂无行情家数（change_percent IS NULL）
  portfolioPnL: number;        // 今日持仓总收益（元），无持仓时为0
  portfolioReturn: number | null; // 今日持仓收益率，无持仓时为null
  hasHoldings: boolean;        // 是否有持仓数据
  dataTimestamp: string;
  sourceDescription: string;
}

/** ──────── AI 提供商配置 ──────── */

/** AI 提供商类型 */
export type AiProvider = 'deepseek' | 'openai' | 'zhipu' | 'tongyi' | 'ollama' | 'custom';

/** AI 提供商配置 */
export interface AiProviderConfig {
  enabled: boolean;
  provider: AiProvider;
  apiKey: string;
  baseUrl: string;
  model: string;
}
