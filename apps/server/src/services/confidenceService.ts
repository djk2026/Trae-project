import type { FundDetail, MarketSnapshot } from "@fund-explainer/shared";
import { EstimateConfidence, SupportLevel, FreshnessStatus, ExplanationConfidence } from "@fund-explainer/shared";

export interface ConfidenceResult {
  estimateConfidence: EstimateConfidence;
  explanationConfidence: ExplanationConfidence;
  reasons: string[];
}

/** 跟踪误差阈值（超过此值视为跟踪误差显著） */
const TRACKING_ERROR_THRESHOLD = 0.005;

/** 跟踪系数无效范围（小于等于0或无值） */
function isTrackingCoefValid(coef: number | undefined | null): boolean {
  return coef != null && coef > 0 && coef < 2;
}

export class ConfidenceService {
  assess(
    fund: FundDetail,
    indexSnapshot: MarketSnapshot | null,
    etfSnapshot: MarketSnapshot | null,
    freshness: FreshnessStatus,
  ): ConfidenceResult {
    const reasons: string[] = [];
    let estimateConfidence = EstimateConfidence.HIGH;

    // 1. UNSUPPORTED
    if (fund.supportLevel === SupportLevel.UNSUPPORTED) {
      reasons.push("该基金暂不支持估算");
      return {
        estimateConfidence: EstimateConfidence.UNSUPPORTED,
        explanationConfidence: (fund.explanationConfidence ?? ExplanationConfidence.LOW) as ExplanationConfidence,
        reasons,
      };
    }

    // 2. 是否有明确跟踪指数或目标ETF
    const hasTrackingIndex = !!fund.trackingIndexCode;
    const hasTargetEtf = !!fund.targetEtfCode;
    const isEtfFeeder = !!fund.targetEtfCode && !!fund.targetEtfAllocation;

    if (!hasTrackingIndex && !hasTargetEtf) {
      estimateConfidence = lowerOne(estimateConfidence);
      reasons.push("缺少明确的跟踪指数或目标ETF");
    }

    // 3. 行情是否存在
    if (!indexSnapshot && !etfSnapshot) {
      estimateConfidence = lowerOne(estimateConfidence);
      reasons.push("缺少行情数据");
    }

    if (isEtfFeeder && !etfSnapshot) {
      estimateConfidence = lowerOne(estimateConfidence);
      reasons.push("缺少目标ETF行情数据");
    }

    // 4. 行情是否过期
    if (freshness === FreshnessStatus.STALE) {
      estimateConfidence = lowerOne(estimateConfidence);
      reasons.push("行情数据已过期");
    }

    // 5. 跟踪系数是否有效
    if (fund.trackingCoefficient != null && !isTrackingCoefValid(fund.trackingCoefficient)) {
      estimateConfidence = lowerOne(estimateConfidence);
      reasons.push("跟踪系数无效");
    }

    // 6. 跟踪误差是否超过阈值
    if (fund.trackingErrorAdjustment != null && Math.abs(fund.trackingErrorAdjustment) > TRACKING_ERROR_THRESHOLD) {
      estimateConfidence = lowerOne(estimateConfidence);
      reasons.push(`跟踪误差超过阈值(${(TRACKING_ERROR_THRESHOLD * 100).toFixed(1)}%)`);
    }

    // 7. 跨境汇率影响（QDII基金且fxAdjustment > 0）
    const hasFxAdjustment = fund.fxAdjustment != null && fund.fxAdjustment > 0;
    if (hasFxAdjustment && fund.market !== "A_SHARE") {
      estimateConfidence = lowerOne(estimateConfidence);
      reasons.push("受汇率波动影响，估算存在不确定性");
    }

    // 8. 实验功能
    if (fund.experimentFlag) {
      estimateConfidence = lowerOne(estimateConfidence);
      reasons.push("该基金为实验性功能");
    }

    // 9. DIRECTION_ONLY 至少 LOW
    if (fund.supportLevel === SupportLevel.DIRECTION_ONLY) {
      estimateConfidence = EstimateConfidence.LOW;
      if (!reasons.includes("仅提供方向参考，非精确估算")) {
        reasons.push("仅提供方向参考，非精确估算");
      }
    }

    // 10. 中等可解释性（非AI，结构化信息有限）
    const explanationConfidence = (fund.explanationConfidence ?? ExplanationConfidence.MEDIUM) as ExplanationConfidence;

    return { estimateConfidence, explanationConfidence, reasons };
  }
}

function lowerOne(level: EstimateConfidence): EstimateConfidence {
  if (level === EstimateConfidence.HIGH) return EstimateConfidence.MEDIUM;
  if (level === EstimateConfidence.MEDIUM) return EstimateConfidence.LOW;
  return EstimateConfidence.LOW;
}

function lowerLevel(level: EstimateConfidence): EstimateConfidence {
  return lowerOne(level);
}
