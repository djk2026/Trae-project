import type {
  FundDetail, MarketSnapshot, FundEstimate, EstimateConfidence,
  FreshnessStatus, StrategyType, EstimateDirection,
} from "@fund-explainer/shared";
import { SupportLevel, MODEL_VERSION } from "@fund-explainer/shared";
import { toBeijingISOString } from "../utils/time";

export interface StrategyInput {
  fund: FundDetail;
  indexSnapshot: MarketSnapshot | null;
  etfSnapshot: MarketSnapshot | null;
  freshness: FreshnessStatus;
  confidence: EstimateConfidence;
  confidenceReasons: string[];
}

export interface EstimateStrategy {
  readonly type: StrategyType;
  estimate(input: StrategyInput): FundEstimate;
}

/** 通用方向判断 */
function classifyDirection(changePercent: number | null): EstimateDirection {
  if (changePercent == null) return "FLAT" as EstimateDirection;
  if (changePercent > 0.01) return "STRONG_UP" as EstimateDirection;
  if (changePercent > 0.001) return "SLIGHT_UP" as EstimateDirection;
  if (changePercent < -0.01) return "STRONG_DOWN" as EstimateDirection;
  if (changePercent < -0.001) return "SLIGHT_DOWN" as EstimateDirection;
  return "FLAT" as EstimateDirection;
}

function buildBaseEstimate(
  input: StrategyInput, strategyType: StrategyType,
): Omit<FundEstimate, "estimatedChangePercent" | "estimatedNav" | "rangeMin" | "rangeMax" | "direction"> {
  const snap = input.indexSnapshot || input.etfSnapshot;
  return {
    fundCode: input.fund.code,
    fundName: input.fund.name,
    strategyType,
    supportLevel: input.fund.supportLevel,
    estimateConfidence: input.confidence,
    explanationConfidence: input.fund.explanationConfidence ?? "MEDIUM" as FundEstimate["explanationConfidence"],
    confidenceReasons: input.confidenceReasons,
    degradationReason: null,
    sourceDescription: input.fund.sourceDescription,
    dataTimestamp: snap?.dataTimestamp ?? toBeijingISOString(),
    freshnessStatus: input.freshness,
    isMock: snap?.isMock ?? true,
    modelVersion: MODEL_VERSION,
  };
}

/** 1. 被动指数基金 */
export class IndexFundEstimateStrategy implements EstimateStrategy {
  readonly type = "INDEX_FUND" as StrategyType;

  estimate(input: StrategyInput): FundEstimate {
    const { fund, indexSnapshot, freshness, confidence } = input;

    const base = buildBaseEstimate(input, "INDEX_FUND" as StrategyType);
    if (!indexSnapshot) {
      return {
        ...base,
        estimatedChangePercent: null,
        estimatedNav: null,
        rangeMin: fund.rangeMin ?? null,
        rangeMax: fund.rangeMax ?? null,
        direction: classifyDirection(null),
        degradationReason: "缺少指数行情数据",
      };
    }

    // 公式：indexChange × trackingCoefficient - trackingErrorAdj - fxAdj - customAdj
    const trackingCoef = fund.trackingCoefficient ?? 1;
    const trackingErr = fund.trackingErrorAdjustment ?? 0;
    const isCrossBorder = fund.market !== "A_SHARE";
    const fxAdj = isCrossBorder ? (fund.fxAdjustment ?? 0) : 0;
    const customAdj = fund.customAdjustment ?? 0;

    const rawChange = indexSnapshot.changePercent ?? 0;
    const estimatedChange = rawChange * trackingCoef - trackingErr - fxAdj - customAdj;

    return {
      ...base,
      estimatedChangePercent: Math.round(estimatedChange * 10000) / 10000,
      estimatedNav: 1 * (1 + estimatedChange), // Demo: 假设净值为1
      rangeMin: fund.rangeMin ?? null,
      rangeMax: fund.rangeMax ?? null,
      direction: classifyDirection(estimatedChange),
      degradationReason: freshness !== "FRESH" ? "行情数据已过期，估算结果仅供参考" : null,
    };
  }
}

/** 2. ETF联接基金 */
export class EtfFeederEstimateStrategy implements EstimateStrategy {
  readonly type = "ETF_FEEDER" as StrategyType;

  estimate(input: StrategyInput): FundEstimate {
    const { fund, etfSnapshot, freshness, confidence } = input;

    const base = buildBaseEstimate(input, "ETF_FEEDER" as StrategyType);

    if (!etfSnapshot) {
      return {
        ...base,
        estimatedChangePercent: null,
        estimatedNav: null,
        rangeMin: fund.rangeMin ?? null,
        rangeMax: fund.rangeMax ?? null,
        direction: classifyDirection(null),
        degradationReason: "缺少目标ETF行情数据",
        estimateConfidence: "LOW" as EstimateConfidence,
        confidenceReasons: [...input.confidenceReasons, "缺少目标ETF行情"],
      };
    }

    // 标准化配置比例
    let targetAlloc = fund.targetEtfAllocation ?? 0.95;
    let cashAlloc = fund.cashAllocation ?? 0.05;
    const totalAlloc = targetAlloc + cashAlloc;
    if (Math.abs(totalAlloc - 1) > 0.001) {
      targetAlloc = targetAlloc / totalAlloc;
      cashAlloc = cashAlloc / totalAlloc;
    }

    const cashChange = 0;
    const trackingErr = fund.trackingErrorAdjustment ?? 0;
    const isCrossBorder = fund.market !== "A_SHARE";
    const fxAdj = isCrossBorder ? (fund.fxAdjustment ?? 0) : 0;

    const estimatedChange =
      etfSnapshot.changePercent * targetAlloc + cashChange * cashAlloc - trackingErr - fxAdj;

    return {
      ...base,
      estimatedChangePercent: Math.round(estimatedChange * 10000) / 10000,
      estimatedNav: 1 * (1 + estimatedChange),
      rangeMin: fund.rangeMin ?? null,
      rangeMax: fund.rangeMax ?? null,
      direction: classifyDirection(estimatedChange),
      degradationReason: freshness !== "FRESH" ? "行情数据已过期，估算结果仅供参考" : null,
    };
  }
}

/** 3. 方向参考基金 */
export class DirectionOnlyEstimateStrategy implements EstimateStrategy {
  readonly type = "DIRECTION_ONLY" as StrategyType;

  estimate(input: StrategyInput): FundEstimate {
    const { fund, indexSnapshot, confidence } = input;

    const base = buildBaseEstimate(input, "DIRECTION_ONLY" as StrategyType);

    // 用区间中值或指数快照进行内部估算，但对外展示方向
    let internalChange: number | null = null;
    if (indexSnapshot) {
      const trackingCoef = fund.trackingCoefficient ?? 1;
      const isCrossBorder = fund.market !== "A_SHARE";
      const fxAdj = isCrossBorder ? (fund.fxAdjustment ?? 0) : 0;
      internalChange = indexSnapshot.changePercent * trackingCoef - fxAdj;
    } else if (fund.rangeMin != null && fund.rangeMax != null) {
      internalChange = (fund.rangeMin + fund.rangeMax) / 2;
    }

    return {
      ...base,
      estimatedChangePercent: internalChange !== null ? Math.round(internalChange * 10000) / 10000 : null,
      estimatedNav: null,
      rangeMin: fund.rangeMin ?? null,
      rangeMax: fund.rangeMax ?? null,
      direction: classifyDirection(internalChange),
      estimateConfidence: "LOW" as EstimateConfidence,
      confidenceReasons: [...input.confidenceReasons, "仅提供方向参考，非精确估算"],
      degradationReason: "该基金仅提供方向参考，涨跌幅为近似估算",
    };
  }
}

/** 4. 不支持基金 */
export class UnsupportedEstimateStrategy implements EstimateStrategy {
  readonly type = "UNSUPPORTED" as StrategyType;

  estimate(input: StrategyInput): FundEstimate {
    const base = buildBaseEstimate(input, "UNSUPPORTED" as StrategyType);
    return {
      ...base,
      estimatedChangePercent: null,
      estimatedNav: null,
      rangeMin: null,
      rangeMax: null,
      direction: "FLAT" as EstimateDirection,
      estimateConfidence: "UNSUPPORTED" as EstimateConfidence,
      confidenceReasons: [...input.confidenceReasons, "该基金暂不支持估算"],
      degradationReason: "当前暂不支持该基金的盘中估算",
    };
  }
}
