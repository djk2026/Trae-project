import { describe, it, expect } from "vitest";
import {
  EstimateEngine,
} from "../services/estimateEngine";
import {
  IndexFundEstimateStrategy,
  EtfFeederEstimateStrategy,
  DirectionOnlyEstimateStrategy,
  UnsupportedEstimateStrategy,
} from "../services/strategies";
import { MarketDataFreshnessService } from "../services/freshnessService";
import { ConfidenceService } from "../services/confidenceService";
import { PortfolioService } from "../services/portfolioService";
import type { FundDetail, MarketSnapshot, FundEstimate } from "@fund-explainer/shared";
import {
  EstimateConfidence, SupportLevel, FreshnessStatus, EstimateDirection,
  FundType, Market, StrategyType, PortfolioConfidence,
} from "@fund-explainer/shared";

// ──────── 测试辅助 ────────
function makeFund(overrides: Partial<FundDetail> = {}): FundDetail {
  return {
    code: "TEST001",
    name: "测试基金",
    type: FundType.INDEX,
    market: Market.A_SHARE,
    industry: "宽基指数",
    trackingIndexCode: "000001",
    trackingIndexName: "测试指数",
    supportLevel: SupportLevel.SUPPORTED,
    estimateConfidence: EstimateConfidence.HIGH,
    explanationConfidence: "HIGH" as FundDetail["explanationConfidence"],
    experimentFlag: false,
    sourceName: "演示数据",
    sourceDescription: "测试用",
    trackingCoefficient: 0.99,
    trackingErrorAdjustment: undefined,
    fxAdjustment: undefined,
    customAdjustment: undefined,
    rangeMin: undefined,
    rangeMax: undefined,
    oneLiner: "",
    evidence: [],
    professionalNote: "",
    limitations: "",
    createdAt: "",
    updatedAt: "",
    ...overrides,
  };
}

function makeSnapshot(overrides: Partial<MarketSnapshot> = {}): MarketSnapshot {
  return {
    symbol: "000001",
    symbolName: "测试指数",
    symbolType: "INDEX",
    market: Market.A_SHARE,
    changePercent: 0.005,
    price: 1000,
    dataTimestamp: new Date().toISOString(),
    sourceName: "测试",
    isMock: true,
    ...overrides,
  };
}

// ──────── 策略公式测试 ────────

describe("IndexFundEstimateStrategy", () => {
  const strategy = new IndexFundEstimateStrategy();

  it("指数基金估算公式: change × trackingCoefficient", () => {
    const fund = makeFund({ trackingCoefficient: 0.99 });
    const snap = makeSnapshot({ changePercent: 0.0052 });
    const result = strategy.estimate({
      fund,
      indexSnapshot: snap,
      etfSnapshot: null,
      freshness: FreshnessStatus.FRESH,
      confidence: EstimateConfidence.HIGH,
      confidenceReasons: [],
    });
    // 0.0052 * 0.99 = 0.005148
    expect(result.estimatedChangePercent).toBeCloseTo(0.0051, 4);
    expect(result.direction).toBe(EstimateDirection.SLIGHT_UP);
  });

  it("estimatedNav = latestNav × (1 + estimatedChange)", () => {
    const fund = makeFund({ trackingCoefficient: 1 });
    const snap = makeSnapshot({ changePercent: 0.01 });
    const result = strategy.estimate({
      fund,
      indexSnapshot: snap,
      etfSnapshot: null,
      freshness: FreshnessStatus.FRESH,
      confidence: EstimateConfidence.HIGH,
      confidenceReasons: [],
    });
    expect(result.estimatedNav).toBeCloseTo(1.01, 4);
  });

  it("汇率调整: 跨境基金适用 fxAdjustment", () => {
    const fund = makeFund({
      market: Market.US,
      supportLevel: SupportLevel.DIRECTION_ONLY,
      trackingCoefficient: 1,
      fxAdjustment: 0.001,
    });
    const snap = makeSnapshot({ changePercent: 0.01 });
    const result = strategy.estimate({
      fund,
      indexSnapshot: snap,
      etfSnapshot: null,
      freshness: FreshnessStatus.FRESH,
      confidence: EstimateConfidence.LOW,
      confidenceReasons: [],
    });
    // 0.01 * 1 - 0.001 = 0.009
    expect(result.estimatedChangePercent).toBeCloseTo(0.009, 4);
  });

  it("跟踪误差调整: trackingErrorAdjustment 纳入计算", () => {
    const fund = makeFund({
      trackingCoefficient: 1,
      trackingErrorAdjustment: 0.0005,
    });
    const snap = makeSnapshot({ changePercent: 0.01 });
    const result = strategy.estimate({
      fund,
      indexSnapshot: snap,
      etfSnapshot: null,
      freshness: FreshnessStatus.FRESH,
      confidence: EstimateConfidence.HIGH,
      confidenceReasons: [],
    });
    // 0.01 * 1 - 0.0005 = 0.0095
    expect(result.estimatedChangePercent).toBeCloseTo(0.0095, 4);
  });

  it("缺少指数行情时降级", () => {
    const fund = makeFund();
    const result = strategy.estimate({
      fund,
      indexSnapshot: null,
      etfSnapshot: null,
      freshness: FreshnessStatus.MISSING,
      confidence: EstimateConfidence.LOW,
      confidenceReasons: [],
    });
    expect(result.estimatedChangePercent).toBeNull();
    expect(result.degradationReason).toContain("缺少指数行情");
  });
});

describe("EtfFeederEstimateStrategy", () => {
  const strategy = new EtfFeederEstimateStrategy();

  it("ETF联接基金公式: etfChange × targetAlloc + cashChange × cashAlloc - trackingError - fxAdj", () => {
    const fund = makeFund({
      targetEtfCode: "ETF001",
      targetEtfAllocation: 0.95,
      cashAllocation: 0.05,
    });
    const etfSnap = makeSnapshot({ symbol: "ETF001", changePercent: 0.0278 });
    const result = strategy.estimate({
      fund,
      indexSnapshot: null,
      etfSnapshot: etfSnap,
      freshness: FreshnessStatus.FRESH,
      confidence: EstimateConfidence.HIGH,
      confidenceReasons: [],
    });
    // 0.0278 * 0.95 + 0 * 0.05 - 0 - 0 = 0.02641
    expect(result.estimatedChangePercent).toBeCloseTo(0.0264, 4);
  });

  it("ETF配置比例不为1时标准化", () => {
    const fund = makeFund({
      targetEtfCode: "ETF001",
      targetEtfAllocation: 0.8,
      cashAllocation: 0.1,
    });
    const etfSnap = makeSnapshot({ symbol: "ETF001", changePercent: 0.01 });
    const result = strategy.estimate({
      fund,
      indexSnapshot: null,
      etfSnapshot: etfSnap,
      freshness: FreshnessStatus.FRESH,
      confidence: EstimateConfidence.HIGH,
      confidenceReasons: [],
    });
    // 标准化: 0.8/0.9=0.889, 0.1/0.9=0.111
    // 0.01 * 0.889 + 0 * 0.111 = 0.00889
    expect(result.estimatedChangePercent).toBeCloseTo(0.0089, 4);
  });

  it("缺少目标ETF行情时降级为LOW", () => {
    const fund = makeFund({ targetEtfCode: "ETF001", targetEtfAllocation: 0.95 });
    const result = strategy.estimate({
      fund,
      indexSnapshot: null,
      etfSnapshot: null,
      freshness: FreshnessStatus.MISSING,
      confidence: EstimateConfidence.LOW,
      confidenceReasons: [],
    });
    expect(result.estimatedChangePercent).toBeNull();
    expect(result.degradationReason).toContain("缺少目标ETF行情");
  });
});

describe("DirectionOnlyEstimateStrategy", () => {
  const strategy = new DirectionOnlyEstimateStrategy();

  it("DIRECTION_ONLY 基金输出方向而非精确涨跌幅", () => {
    const fund = makeFund({
      supportLevel: SupportLevel.DIRECTION_ONLY,
      rangeMin: -0.02,
      rangeMax: 0.02,
    });
    const snap = makeSnapshot({ changePercent: 0.0088 });
    const result = strategy.estimate({
      fund,
      indexSnapshot: snap,
      etfSnapshot: null,
      freshness: FreshnessStatus.FRESH,
      confidence: EstimateConfidence.LOW,
      confidenceReasons: [],
    });
    expect(result.estimateConfidence).toBe(EstimateConfidence.LOW);
    expect(result.rangeMin).toBe(-0.02);
    expect(result.rangeMax).toBe(0.02);
    expect(result.direction).toBe(EstimateDirection.SLIGHT_UP);
    expect(result.degradationReason).toBeTruthy();
  });

  it("无行情时使用区间中值", () => {
    const fund = makeFund({
      supportLevel: SupportLevel.DIRECTION_ONLY,
      rangeMin: -0.015,
      rangeMax: 0.005,
    });
    const result = strategy.estimate({
      fund,
      indexSnapshot: null,
      etfSnapshot: null,
      freshness: FreshnessStatus.MISSING,
      confidence: EstimateConfidence.LOW,
      confidenceReasons: [],
    });
    // 区间中值: (-0.015 + 0.005) / 2 = -0.005
    expect(result.estimatedChangePercent).toBeCloseTo(-0.005, 4);
    expect(result.direction).toBe(EstimateDirection.SLIGHT_DOWN);
  });
});

describe("UnsupportedEstimateStrategy", () => {
  const strategy = new UnsupportedEstimateStrategy();

  it("UNSUPPORTED 基金返回不支持信息", () => {
    const fund = makeFund({ supportLevel: SupportLevel.UNSUPPORTED });
    const result = strategy.estimate({
      fund,
      indexSnapshot: null,
      etfSnapshot: null,
      freshness: FreshnessStatus.MISSING,
      confidence: EstimateConfidence.UNSUPPORTED,
      confidenceReasons: [],
    });
    expect(result.estimateConfidence).toBe(EstimateConfidence.UNSUPPORTED);
    expect(result.estimatedChangePercent).toBeNull();
    expect(result.degradationReason).toContain("暂不支持该基金的盘中估算");
  });
});

// ──────── 行情新鲜度测试 ────────

describe("MarketDataFreshnessService", () => {
  const service = new MarketDataFreshnessService(60_000); // 1分钟阈值

  it("新鲜数据返回 FRESH", () => {
    const snap = makeSnapshot({ dataTimestamp: new Date().toISOString() });
    expect(service.check(snap)).toBe(FreshnessStatus.FRESH);
  });

  it("过期数据返回 STALE", () => {
    const snap = makeSnapshot({
      dataTimestamp: new Date(Date.now() - 120_000).toISOString(),
    });
    expect(service.check(snap)).toBe(FreshnessStatus.STALE);
  });

  it("无数据返回 MISSING", () => {
    expect(service.check(null)).toBe(FreshnessStatus.MISSING);
  });
});

// ──────── 可信度测试 ────────

describe("ConfidenceService", () => {
  const service = new ConfidenceService();

  it("数据完整且新鲜: HIGH", () => {
    const fund = makeFund();
    const snap = makeSnapshot();
    const result = service.assess(fund, snap, null, FreshnessStatus.FRESH);
    expect(result.estimateConfidence).toBe(EstimateConfidence.HIGH);
  });

  it("存在跟踪误差: MEDIUM", () => {
    const fund = makeFund({ trackingErrorAdjustment: 0.006 });
    const snap = makeSnapshot();
    const result = service.assess(fund, snap, null, FreshnessStatus.FRESH);
    expect(result.estimateConfidence).toBe(EstimateConfidence.MEDIUM);
  });

  it("行情过期: 降级", () => {
    const fund = makeFund();
    const snap = makeSnapshot();
    const result = service.assess(fund, snap, null, FreshnessStatus.STALE);
    expect(result.estimateConfidence).toBe(EstimateConfidence.MEDIUM);
  });

  it("DIRECTION_ONLY 基金: LOW", () => {
    const fund = makeFund({ supportLevel: SupportLevel.DIRECTION_ONLY });
    const snap = makeSnapshot();
    const result = service.assess(fund, snap, null, FreshnessStatus.FRESH);
    expect(result.estimateConfidence).toBe(EstimateConfidence.LOW);
  });

  it("UNSUPPORTED 基金: UNSUPPORTED", () => {
    const fund = makeFund({ supportLevel: SupportLevel.UNSUPPORTED });
    const result = service.assess(fund, null, null, FreshnessStatus.MISSING);
    expect(result.estimateConfidence).toBe(EstimateConfidence.UNSUPPORTED);
  });

  it("缺少行情: 降级", () => {
    const fund = makeFund();
    const result = service.assess(fund, null, null, FreshnessStatus.MISSING);
    expect(result.estimateConfidence).toBe(EstimateConfidence.MEDIUM);
  });

  it("跨境基金含汇率: 降级", () => {
    const fund = makeFund({ market: Market.US, fxAdjustment: 0.001 });
    const snap = makeSnapshot();
    const result = service.assess(fund, snap, null, FreshnessStatus.FRESH);
    expect(result.estimateConfidence).toBe(EstimateConfidence.MEDIUM);
  });
});

// ──────── 策略选择测试 ────────

describe("EstimateEngine strategy selection", () => {
  const engine = new EstimateEngine();

  it("INDEX基金无ETF分配 → IndexFundEstimateStrategy", () => {
    const fund = makeFund();
    const result = engine.estimate(fund, makeSnapshot(), null);
    expect(result.strategyType).toBe("INDEX_FUND");
  });

  it("有 targetEtfCode + targetEtfAllocation → EtfFeederEstimateStrategy", () => {
    const fund = makeFund({ targetEtfCode: "ETF001", targetEtfAllocation: 0.95 });
    const etfSnap = makeSnapshot({ symbol: "ETF001" });
    const result = engine.estimate(fund, null, etfSnap);
    expect(result.strategyType).toBe("ETF_FEEDER");
  });

  it("DIRECTION_ONLY → DirectionOnlyEstimateStrategy", () => {
    const fund = makeFund({ supportLevel: SupportLevel.DIRECTION_ONLY, rangeMin: -0.02, rangeMax: 0.02 });
    const result = engine.estimate(fund, makeSnapshot(), null);
    expect(result.strategyType).toBe("DIRECTION_ONLY");
  });

  it("UNSUPPORTED → UnsupportedEstimateStrategy", () => {
    const fund = makeFund({ supportLevel: SupportLevel.UNSUPPORTED });
    const result = engine.estimate(fund, null, null);
    expect(result.strategyType).toBe("UNSUPPORTED");
  });
});

// ──────── 组合计算增强测试 ────────

describe("PortfolioService 组合计算", () => {
  // PortfolioService 依赖数据库，这里通过调用其内部方法测试
  // 实际集成测试在 api.test.ts 中覆盖

  it("组合可信度: HIGH (80%以上高可信度)", () => {
    const service = new PortfolioService();
    const pc = (service as unknown as Record<string, (a: number, b: number, c: number, d: number) => PortfolioConfidence>)
      .calcPortfolioConfidence;
    expect(pc(10000, 9000, 1000, 0)).toBe(PortfolioConfidence.HIGH);
  });

  it("组合可信度: MEDIUM (70%以上高中可信度)", () => {
    const service = new PortfolioService();
    const pc = (service as unknown as Record<string, (a: number, b: number, c: number, d: number) => PortfolioConfidence>)
      .calcPortfolioConfidence;
    expect(pc(10000, 5000, 3000, 2000)).toBe(PortfolioConfidence.MEDIUM);
  });

  it("组合可信度: LOW (高中不足70%)", () => {
    const service = new PortfolioService();
    const pc = (service as unknown as Record<string, (a: number, b: number, c: number, d: number) => PortfolioConfidence>)
      .calcPortfolioConfidence;
    expect(pc(10000, 3000, 3000, 4000)).toBe(PortfolioConfidence.LOW);
  });

  it("组合可信度: UNSUPPORTED (全部不支持)", () => {
    const service = new PortfolioService();
    const pc = (service as unknown as Record<string, (a: number, b: number, c: number, d: number) => PortfolioConfidence>)
      .calcPortfolioConfidence;
    expect(pc(10000, 0, 0, 10000)).toBe(PortfolioConfidence.UNSUPPORTED);
  });
});
