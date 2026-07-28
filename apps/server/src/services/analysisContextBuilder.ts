import type {
  PortfolioCalculationResult, PortfolioFundContribution,
  AnalysisContext, AnalysisContextContribution,
  FundDetail,
} from "@fund-explainer/shared";
import { FundRepository } from "../repositories/fundRepository";

const fundRepo = new FundRepository();

export class AnalysisContextBuilder {
  build(result: PortfolioCalculationResult): AnalysisContext {
    const top5 = result.contributions.slice(0, 5);

    // 构建组合摘要文字
    const sign = result.estimatedReturnAmount >= 0 ? "盈利" : "亏损";
    const pct = result.estimatedChangePercent != null
      ? `(${(result.estimatedChangePercent * 100).toFixed(2)}%)`
      : "";
    const summary = `组合预计${sign}¥${Math.abs(Math.round(result.estimatedReturnAmount * 100) / 100)}${pct}，共${result.contributions.length}只基金，估算覆盖${(result.calculationCoverage * 100).toFixed(0)}%金额`;

    const ctxContributions: AnalysisContextContribution[] = top5.map((c, i) =>
      this.buildContribution(c, i + 1)
    );

    return {
      portfolioSummary: summary,
      totalAmount: result.totalAmount,
      estimatedReturnAmount: result.estimatedReturnAmount,
      estimatedChangePercent: result.estimatedChangePercent,
      calculationCoverage: result.calculationCoverage,
      portfolioConfidence: result.portfolioConfidence,
      topPositiveContributor: result.topPositiveContributor
        ? this.buildContribution(result.topPositiveContributor, 0)
        : null,
      topNegativeContributor: result.topNegativeContributor
        ? this.buildContribution(result.topNegativeContributor, 0)
        : null,
      contributions: ctxContributions,
      dataMode: result.dataMode,
      dataTimestamp: result.dataTimestamp,
      modelVersion: result.modelVersion,
    };
  }

  private buildContribution(
    c: PortfolioFundContribution,
    rank: number,
  ): AnalysisContextContribution {
    const fund: FundDetail | null = fundRepo.findById(c.fundCode);

    return {
      fundCode: c.fundCode,
      fundName: c.fundName,
      fundType: fund?.type ?? "INDEX" as AnalysisContextContribution["fundType"],
      amount: c.amount,
      holdingWeight: Math.round(c.holdingWeight * 10000) / 10000,
      estimatedReturnAmount: c.estimatedPnL,
      estimatedChangePercent: c.estimatedReturn,
      direction: c.direction,
      estimateRange: { min: c.rangeMin, max: c.rangeMax },
      trackingIndexName: fund?.trackingIndexName ?? null,
      targetEtfName: fund?.targetEtfName ?? null,
      market: fund?.market ?? "A_SHARE" as AnalysisContextContribution["market"],
      industry: fund?.industry ?? "未知",
      estimateConfidence: c.estimateConfidence,
      explanationConfidence: fund?.explanationConfidence ?? "MEDIUM" as AnalysisContextContribution["explanationConfidence"],
      confidenceReasons: fund?.evidence ?? [],
      degradationReason: c.degradationReason,
      freshnessStatus: "FRESH" as AnalysisContextContribution["freshnessStatus"],
      sourceDescription: fund?.sourceDescription ?? "演示数据",
      isApproximate: c.isApproximate,
    };
  }
}
