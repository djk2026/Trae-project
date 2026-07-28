import type { FundDetail, FundEstimate, MarketSnapshot, StrategyType } from "@fund-explainer/shared";
import { SupportLevel } from "@fund-explainer/shared";
import type { EstimateStrategy, StrategyInput } from "./strategies";
import {
  IndexFundEstimateStrategy,
  EtfFeederEstimateStrategy,
  DirectionOnlyEstimateStrategy,
  UnsupportedEstimateStrategy,
} from "./strategies";
import { MarketDataFreshnessService } from "./freshnessService";
import { ConfidenceService } from "./confidenceService";

export class EstimateEngine {
  private indexStrategy = new IndexFundEstimateStrategy();
  private etfStrategy = new EtfFeederEstimateStrategy();
  private directionStrategy = new DirectionOnlyEstimateStrategy();
  private unsupportedStrategy = new UnsupportedEstimateStrategy();
  private freshnessService = new MarketDataFreshnessService();
  private confidenceService = new ConfidenceService();

  estimate(
    fund: FundDetail,
    indexSnapshot: MarketSnapshot | null,
    etfSnapshot: MarketSnapshot | null,
  ): FundEstimate {
    const strategy = this.select(fund);

    const freshness = this.freshnessService.check(indexSnapshot || etfSnapshot);
    const confidence = this.confidenceService.assess(fund, indexSnapshot, etfSnapshot, freshness);

    const input: StrategyInput = {
      fund,
      indexSnapshot,
      etfSnapshot,
      freshness,
      confidence: confidence.estimateConfidence,
      confidenceReasons: confidence.reasons,
    };

    const result = strategy.estimate(input);

    // 使用可信度服务的结果覆盖策略中的可信度（策略可能降级）
    if (strategy.type === ("UNSUPPORTED" as StrategyType)) {
      return result; // Unsupported策略已正确处理
    }

    return {
      ...result,
      estimateConfidence: result.estimateConfidence === "HIGH" ? confidence.estimateConfidence : result.estimateConfidence,
    };
  }

  select(fund: FundDetail): EstimateStrategy {
    if (fund.supportLevel === SupportLevel.UNSUPPORTED) {
      return this.unsupportedStrategy;
    }

    if (fund.supportLevel === SupportLevel.DIRECTION_ONLY) {
      return this.directionStrategy;
    }

    // ETF联接：有 targetEtfCode 且有 targetEtfAllocation
    if (fund.targetEtfCode && fund.targetEtfAllocation != null) {
      return this.etfStrategy;
    }

    return this.indexStrategy;
  }
}
