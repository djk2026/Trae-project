import { describe, it, expect } from "vitest";
import { RuleBasedAnalysisService } from "../services/ruleBasedAnalysisService";
import { AnalysisSafetyService } from "../services/analysisSafetyService";
import { AnalysisCacheService } from "../services/analysisCacheService";
import { validateAiOutput } from "../services/aiOutputValidator";
import {
  DataMode, EstimateConfidence, PortfolioConfidence, EstimateDirection,
  SupportLevel, FundType, Market, FreshnessStatus,
} from "@fund-explainer/shared";
import type { AnalysisContext, AiOutputSchema } from "@fund-explainer/shared";

// ── 辅助函数 ──
function makeContext(overrides: Partial<AnalysisContext> = {}): AnalysisContext {
  const base: AnalysisContext = {
    portfolioSummary: "组合预计盈利¥50(0.18%)，共2只基金，估算覆盖100%金额",
    totalAmount: 28000,
    estimatedReturnAmount: 50,
    estimatedChangePercent: 0.0018,
    calculationCoverage: 1,
    portfolioConfidence: PortfolioConfidence.HIGH,
    topPositiveContributor: {
      fundCode: "DEMO001",
      fundName: "沪深300指数基金",
      fundType: FundType.INDEX,
      amount: 10000,
      holdingWeight: 0.36,
      estimatedReturnAmount: 52,
      estimatedChangePercent: 0.0052,
      direction: EstimateDirection.SLIGHT_UP,
      estimateRange: { min: null, max: null },
      trackingIndexName: "沪深300",
      targetEtfName: null,
      market: Market.A_SHARE,
      industry: "宽基指数",
      estimateConfidence: EstimateConfidence.HIGH,
      explanationConfidence: "HIGH" as AnalysisContext["contributions"][0]["explanationConfidence"],
      confidenceReasons: [],
      degradationReason: null,
      freshnessStatus: FreshnessStatus.FRESH,
      sourceDescription: "演示数据",
      isApproximate: false,
    },
    topNegativeContributor: {
      fundCode: "DEMO007",
      fundName: "新能源ETF联接基金",
      fundType: FundType.INDEX,
      amount: 8000,
      holdingWeight: 0.29,
      estimatedReturnAmount: -123.2,
      estimatedChangePercent: -0.0154,
      direction: EstimateDirection.STRONG_DOWN,
      estimateRange: { min: null, max: null },
      trackingIndexName: "中证新能源",
      targetEtfName: "华安新能源ETF",
      market: Market.A_SHARE,
      industry: "新能源",
      estimateConfidence: EstimateConfidence.HIGH,
      explanationConfidence: "HIGH" as AnalysisContext["contributions"][0]["explanationConfidence"],
      confidenceReasons: [],
      degradationReason: null,
      freshnessStatus: FreshnessStatus.FRESH,
      sourceDescription: "演示数据",
      isApproximate: false,
    },
    contributions: [
      {
        fundCode: "DEMO007",
        fundName: "新能源ETF联接基金",
        fundType: FundType.INDEX,
        amount: 8000,
        holdingWeight: 0.29,
        estimatedReturnAmount: -123.2,
        estimatedChangePercent: -0.0154,
        direction: EstimateDirection.STRONG_DOWN,
        estimateRange: { min: null, max: null },
        trackingIndexName: "中证新能源",
        targetEtfName: "华安新能源ETF",
        market: Market.A_SHARE,
        industry: "新能源",
        estimateConfidence: EstimateConfidence.HIGH,
        explanationConfidence: "HIGH" as AnalysisContext["contributions"][0]["explanationConfidence"],
        confidenceReasons: [],
        degradationReason: null,
        freshnessStatus: FreshnessStatus.FRESH,
        sourceDescription: "演示数据",
        isApproximate: false,
      },
      {
        fundCode: "DEMO001",
        fundName: "沪深300指数基金",
        fundType: FundType.INDEX,
        amount: 10000,
        holdingWeight: 0.36,
        estimatedReturnAmount: 52,
        estimatedChangePercent: 0.0052,
        direction: EstimateDirection.SLIGHT_UP,
        estimateRange: { min: null, max: null },
        trackingIndexName: "沪深300",
        targetEtfName: null,
        market: Market.A_SHARE,
        industry: "宽基指数",
        estimateConfidence: EstimateConfidence.HIGH,
        explanationConfidence: "HIGH" as AnalysisContext["contributions"][0]["explanationConfidence"],
        confidenceReasons: [],
        degradationReason: null,
        freshnessStatus: FreshnessStatus.FRESH,
        sourceDescription: "演示数据",
        isApproximate: false,
      },
    ],
    dataMode: DataMode.DEMO,
    dataTimestamp: "2026-07-14T14:30:00.000Z",
    modelVersion: "demo-estimate-v1",
    ...overrides,
  };
  return base;
}

// ── 规则解读测试 ──

describe("RuleBasedAnalysisService", () => {
  const service = new RuleBasedAnalysisService();

  it("盈利组合 summary 正确", () => {
    const ctx = makeContext({ estimatedReturnAmount: 52 });
    const result = service.generate(ctx);
    expect(result.summary).toContain("预计盈利");
    expect(result.summary).toContain("沪深300");
    expect(result.generatedBy).toBe("RULE");
  });

  it("亏损组合 summary 正确", () => {
    const ctx = makeContext({ estimatedReturnAmount: -123.2 });
    const result = service.generate(ctx);
    expect(result.summary).toContain("预计亏损");
    expect(result.summary).toContain("新能源");
  });

  it("接近持平组合 summary 正确", () => {
    const ctx = makeContext({
      estimatedReturnAmount: 0.3,
      topPositiveContributor: makeContext().topPositiveContributor,
      topNegativeContributor: makeContext().topNegativeContributor,
    });
    const result = service.generate(ctx);
    expect(result.summary).toContain("持平");
  });

  it("全部不支持时返回暂不支持提示", () => {
    const empty: AnalysisContext = {
      portfolioSummary: "",
      totalAmount: 0,
      estimatedReturnAmount: 0,
      estimatedChangePercent: null,
      calculationCoverage: 0,
      portfolioConfidence: PortfolioConfidence.UNSUPPORTED,
      topPositiveContributor: null,
      topNegativeContributor: null,
      contributions: [],
      dataMode: DataMode.DEMO,
      dataTimestamp: "",
      modelVersion: "",
    };
    const result = service.generate(empty);
    expect(result.summary).toContain("暂不支持");
    expect(result.generatedBy).toBe("RULE");
  });

  it("覆盖率不足时提示", () => {
    const ctx = makeContext({ calculationCoverage: 0.7 });
    const result = service.generate(ctx);
    expect(result.summary).toContain("70%");
  });

  it("evidence 包含组合预计收益", () => {
    const result = service.generate(makeContext());
    expect(result.evidence.some(e => e.includes("预计收益"))).toBe(true);
  });

  it("evidence 数字来自真实计算结果", () => {
    const result = service.generate(makeContext({ estimatedReturnAmount: 52 }));
    expect(result.evidence.some(e => e.includes("+¥52"))).toBe(true);
  });

  it("limitations 包含必备提示", () => {
    const result = service.generate(makeContext());
    expect(result.limitations.some(l => l.includes("正式净值"))).toBe(true);
    expect(result.limitations.some(l => l.includes("Demo"))).toBe(true);
  });

  it("sources 包含数据来源", () => {
    const result = service.generate(makeContext());
    expect(result.sources.length).toBeGreaterThan(0);
  });
});

// ── 安全过滤测试 ──

describe("AnalysisSafetyService", () => {
  const service = new AnalysisSafetyService();

  const validOutput: AiOutputSchema = {
    summary: "组合预计盈利50元，主要来自沪深300的贡献。",
    evidence: ["沪深300贡献+52元", "新能源贡献-123元"],
    professionalExplanation: "基于指数涨跌幅估算",
    limitations: ["数据为演示数据"],
    sources: ["演示数据"],
    estimateConfidenceText: "可信度高",
    explanationConfidenceText: "可信度高",
  };

  it("正常内容通过安全过滤", () => {
    const ctx = makeContext();
    const result = service.check(validOutput, ctx);
    expect(result.safe).toBe(true);
  });

  it("包含'建议买入'时过滤", () => {
    const output = { ...validOutput, summary: "建议买入沪深300基金" };
    const result = service.check(output, makeContext());
    expect(result.safe).toBe(false);
    expect(result.reasons.some(r => r.includes("买卖建议"))).toBe(true);
  });

  it("包含'推荐某基金'时过滤", () => {
    const output = { ...validOutput, professionalExplanation: "推荐沪深300ETF基金" };
    const result = service.check(output, makeContext());
    expect(result.safe).toBe(false);
  });

  it("包含'明日一定上涨'时过滤", () => {
    const output = { ...validOutput, summary: "明日一定上涨" };
    const result = service.check(output, makeContext());
    expect(result.safe).toBe(false);
    expect(result.reasons.some(r => r.includes("涨跌预测"))).toBe(true);
  });

  it("包含'保证收益'时过滤", () => {
    const output = { ...validOutput, professionalExplanation: "保证10%年化收益率" };
    const result = service.check(output, makeContext());
    expect(result.safe).toBe(false);
  });

  it("包含未经输入的新闻引用时过滤", () => {
    const output = { ...validOutput, summary: "据报道，利好政策出台" };
    const result = service.check(output, makeContext());
    expect(result.safe).toBe(false);
  });
});

// ── Zod 校验测试 ──

describe("validateAiOutput", () => {
  it("正常 JSON 通过 Zod", () => {
    const valid: AiOutputSchema = {
      summary: "组合预计盈利50元",
      evidence: ["依据1", "依据2"],
      professionalExplanation: "专业说明，至少10个字符。",
      limitations: ["局限1"],
      sources: ["来源1"],
      estimateConfidenceText: "可信度高",
      explanationConfidenceText: "解释可信度高",
    };
    const result = validateAiOutput(valid);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.summary).toBe(valid.summary);
    }
  });

  it("缺少字段时失败", () => {
    const result = validateAiOutput({ summary: "test" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain("校验失败");
    }
  });

  it("summary 过短时失败", () => {
    const result = validateAiOutput({
      summary: "ab",
      evidence: ["a"],
      professionalExplanation: "足够长度的专业说明文本",
      limitations: ["a"],
      sources: ["a"],
      estimateConfidenceText: "a",
      explanationConfidenceText: "a",
    });
    expect(result.success).toBe(false);
  });
});

// ── 缓存测试 ──

describe("AnalysisCacheService", () => {
  it("相同输入命中缓存", () => {
    const service = new AnalysisCacheService();
    const ctx = makeContext();
    const key1 = service.getKey(ctx, "test-model");
    const key2 = service.getKey(ctx, "test-model");
    expect(key1).toBe(key2);

    service.set(key1, JSON.stringify({ test: true }));
    const cached = service.get(key1);
    expect(cached).toBe(JSON.stringify({ test: true }));
  });

  it("不同输入产生不同缓存键", () => {
    const service = new AnalysisCacheService();
    const ctx1 = makeContext({ estimatedReturnAmount: 50 });
    const ctx2 = makeContext({ estimatedReturnAmount: -50 });
    const key1 = service.getKey(ctx1, "model");
    const key2 = service.getKey(ctx2, "model");
    expect(key1).not.toBe(key2);
  });
});
