/**
 * 单元测试：前端工具函数和规则解读
 */
import { describe, it, expect } from "vitest";
import { classifyDirection, getDirectionText } from "../services/calculator";
import { generateInterpretation } from "../services/interpreter";
import {
  EstimateConfidence,
  SupportLevel,
  DataMode,
  EstimateDirection,
  PortfolioConfidence,
  MODEL_VERSION,
} from "@fund-explainer/shared";
import type { PortfolioCalculationResult, PortfolioFundContribution } from "@fund-explainer/shared";

function makeContribution(overrides: Partial<PortfolioFundContribution> = {}): PortfolioFundContribution {
  return {
    fundCode: "DEMO001",
    fundName: "测试基金",
    amount: 10000,
    estimatedPnL: 100,
    estimatedReturn: 0.01,
    contributionRate: 1,
    rank: 1,
    holdingWeight: 1,
    estimateConfidence: EstimateConfidence.HIGH,
    supportLevel: SupportLevel.SUPPORTED,
    direction: EstimateDirection.SLIGHT_UP,
    rangeMin: null,
    rangeMax: null,
    isApproximate: false,
    degradationReason: null,
    ...overrides,
  };
}

describe("classifyDirection", () => {
  it("大幅上涨", () => {
    expect(classifyDirection(0.05)).toBe(EstimateDirection.STRONG_UP);
  });

  it("小幅上涨", () => {
    expect(classifyDirection(0.005)).toBe(EstimateDirection.SLIGHT_UP);
  });

  it("大幅下跌", () => {
    expect(classifyDirection(-0.02)).toBe(EstimateDirection.STRONG_DOWN);
  });

  it("小幅下跌", () => {
    expect(classifyDirection(-0.005)).toBe(EstimateDirection.SLIGHT_DOWN);
  });

  it("震荡", () => {
    expect(classifyDirection(0.0005)).toBe(EstimateDirection.FLAT);
    expect(classifyDirection(-0.0005)).toBe(EstimateDirection.FLAT);
  });

  it("边界值", () => {
    expect(classifyDirection(0.001)).toBe(EstimateDirection.FLAT);
    expect(classifyDirection(-0.001)).toBe(EstimateDirection.FLAT);
    expect(classifyDirection(0.0011)).toBe(EstimateDirection.SLIGHT_UP);
    expect(classifyDirection(-0.0011)).toBe(EstimateDirection.SLIGHT_DOWN);
    expect(classifyDirection(0.0101)).toBe(EstimateDirection.STRONG_UP);
    expect(classifyDirection(-0.0101)).toBe(EstimateDirection.STRONG_DOWN);
  });
});

describe("getDirectionText", () => {
  it("各方向文本", () => {
    expect(getDirectionText(EstimateDirection.STRONG_UP)).toBe("预计大幅上涨");
    expect(getDirectionText(EstimateDirection.SLIGHT_UP)).toBe("预计小幅上涨");
    expect(getDirectionText(EstimateDirection.FLAT)).toBe("预计震荡");
    expect(getDirectionText(EstimateDirection.SLIGHT_DOWN)).toBe("预计小幅下跌");
    expect(getDirectionText(EstimateDirection.STRONG_DOWN)).toBe("预计大幅下跌");
  });
});

describe("generateInterpretation (基于后端计算结果)", () => {
  function makeResult(
    overrides: Partial<PortfolioCalculationResult> = {}
  ): PortfolioCalculationResult {
    return {
      totalAmount: 28000,
      estimatedReturnAmount: 50,
      estimatedChangePercent: 0.0018,
      calculableAmount: 28000,
      uncalculableAmount: 0,
      calculationCoverage: 1,
      contributions: [
        makeContribution({
          fundCode: "DEMO001",
          fundName: "沪深300指数基金",
          amount: 10000,
          estimatedPnL: 52,
          estimatedReturn: 0.0052,
          contributionRate: 0.5,
          holdingWeight: 0.36,
          direction: EstimateDirection.SLIGHT_UP,
        }),
        makeContribution({
          fundCode: "DEMO007",
          fundName: "新能源ETF联接基金",
          amount: 8000,
          estimatedPnL: -123.2,
          estimatedReturn: -0.0154,
          contributionRate: 0.4,
          rank: 2,
          holdingWeight: 0.29,
          direction: EstimateDirection.STRONG_DOWN,
        }),
      ],
      holdingWeights: [
        { fundCode: "DEMO001", weight: 0.36 },
        { fundCode: "DEMO007", weight: 0.29 },
      ],
      topGainer: makeContribution({
        fundCode: "DEMO001", fundName: "沪深300指数基金",
        amount: 10000, estimatedPnL: 52, estimatedReturn: 0.0052,
        contributionRate: 0.5, holdingWeight: 0.36,
      }),
      topLoser: makeContribution({
        fundCode: "DEMO007", fundName: "新能源ETF联接基金",
        amount: 8000, estimatedPnL: -123.2, estimatedReturn: -0.0154,
        contributionRate: 0.4, rank: 2, holdingWeight: 0.29,
        direction: EstimateDirection.STRONG_DOWN,
      }),
      topPositiveContributor: null,
      topNegativeContributor: null,
      portfolioConfidence: PortfolioConfidence.HIGH,
      dataTimestamp: "2026-07-14T14:30:00.000Z",
      dataMode: DataMode.DEMO,
      modelVersion: MODEL_VERSION,
      ...overrides,
    };
  }

  it("空结果返回提示", () => {
    const result = generateInterpretation(null);
    expect(result.text).toContain("暂无持仓数据");
    expect(result.source).toBe("RULE");
  });

  it("空持仓返回提示", () => {
    const result = generateInterpretation({
      totalAmount: 0,
      estimatedReturnAmount: 0,
      estimatedChangePercent: null,
      calculableAmount: 0,
      uncalculableAmount: 0,
      calculationCoverage: 0,
      contributions: [],
      holdingWeights: [],
      topGainer: null,
      topLoser: null,
      topPositiveContributor: null,
      topNegativeContributor: null,
      portfolioConfidence: PortfolioConfidence.LOW,
      dataTimestamp: "",
      dataMode: DataMode.DEMO,
      modelVersion: MODEL_VERSION,
    });
    expect(result.text).toContain("暂无持仓数据");
  });

  it("有盈利有亏损时生成完整解读", () => {
    const result = generateInterpretation(makeResult());
    expect(result.text).not.toContain("暂无持仓数据");
    expect(result.source).toBe("RULE");
    expect(result.generatedAt).toBeTruthy();
  });

  it("只有盈利时", () => {
    const r = makeResult({
      estimatedReturnAmount: 100,
      topLoser: null,
      topNegativeContributor: null,
      contributions: [
        makeContribution({ fundCode: "DEMO001", fundName: "测试基金",
          estimatedPnL: 100, estimatedReturn: 0.01, contributionRate: 1, holdingWeight: 1 }),
      ],
    });
    const result = generateInterpretation(r);
    expect(result.text).toContain("预计盈利");
  });

  it("只有亏损时", () => {
    const c = makeContribution({
      fundCode: "DEMO007", fundName: "测试基金",
      amount: 10000, estimatedPnL: -100, estimatedReturn: -0.01,
      contributionRate: 1, holdingWeight: 1,
      direction: EstimateDirection.SLIGHT_DOWN,
    });
    const r = makeResult({
      estimatedReturnAmount: -100,
      topGainer: null,
      topPositiveContributor: null,
      topLoser: c,
      topNegativeContributor: c,
      contributions: [c],
    });
    const result = generateInterpretation(r);
    expect(result.text).toContain("预计亏损");
  });

  it("多数持仓偏弱时", () => {
    const c1 = makeContribution({
      fundCode: "A", fundName: "A基金",
      estimatedPnL: -100, estimatedReturn: -0.01, contributionRate: 0.4,
      holdingWeight: 0.33, direction: EstimateDirection.STRONG_DOWN,
    });
    const c2 = makeContribution({
      fundCode: "B", fundName: "B基金",
      estimatedPnL: -50, estimatedReturn: -0.005, contributionRate: 0.2,
      rank: 2, holdingWeight: 0.33, direction: EstimateDirection.SLIGHT_DOWN,
    });
    const c3 = makeContribution({
      fundCode: "C", fundName: "C基金",
      estimatedPnL: 20, estimatedReturn: 0.002, contributionRate: 0.1,
      rank: 3, holdingWeight: 0.34, direction: EstimateDirection.SLIGHT_UP,
    });
    const contributions = [c1, c2, c3];
    const r = makeResult({
      contributions,
      topGainer: c3,
      topLoser: c1,
      topPositiveContributor: c3,
      topNegativeContributor: c1,
      estimatedReturnAmount: -130,
    });
    const result = generateInterpretation(r);
    expect(result.text).toContain("方向偏弱");
    expect(result.text).toContain("预计亏损");
  });
});
