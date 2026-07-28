import type {
  PortfolioCalculationRequest, PortfolioCalculationResult,
  PortfolioFundContribution, FundEstimate,
} from "@fund-explainer/shared";
import {
  EstimateConfidence, SupportLevel, PortfolioConfidence, MODEL_VERSION,
} from "@fund-explainer/shared";
import { FundRepository } from "../repositories/fundRepository";
import { EtfRepository } from "../repositories/etfRepository";
import { FundService } from "./fundService";
import { getEffectiveMode } from "./marketSnapshotSyncService";
import { toBeijingISOString } from "../utils/time";

const fundRepo = new FundRepository();
const etfRepo = new EtfRepository();
const fundService = new FundService();

export class PortfolioService {
  calculate(request: PortfolioCalculationRequest): PortfolioCalculationResult {
    const { holdings } = request;

    // 校验
    if (!holdings || holdings.length === 0) {
      throw new CalculationError("持仓列表不能为空");
    }

    for (const h of holdings) {
      if (h.amount <= 0) {
        throw new CalculationError(`基金 ${h.fundCode} 金额必须大于0`);
      }
      if (h.amount > 100_000_000) {
        throw new CalculationError(`基金 ${h.fundCode} 金额不能超过1亿`);
      }
    }

    // 为每只基金获取估算
    const estimatesMap = new Map<string, FundEstimate>();
    for (const h of holdings) {
      const est = fundService.getEstimate(h.fundCode);
      if (est) estimatesMap.set(h.fundCode, est);
    }

    // 优先使用 ETF 历史日涨跌幅（与历史回顾同源），保证数据一致
    // 需要过往累计净值作为基底：estimatedPnL = 昨日净值 × 今日涨跌幅（而非 本金 × 涨跌幅）
    const historicalChangeMap = new Map<string, { changePercent: number; cumulativeBefore: number }>();
    for (const h of holdings) {
      try {
        const allRows = etfRepo.getHistoricalData(h.fundCode, 60);
        if (allRows.length > 0) {
          // 按日期升序排列（getHistoricalData 返回降序，需要反转）
          let sorted = [...allRows].reverse();

          // 如果有首次买入日期，只取买入当日及之后的数据（与历史回顾一致）
          const buyDate = (h as { firstBuyDate?: string }).firstBuyDate;
          if (buyDate) {
            sorted = sorted.filter(r => r.trade_date >= buyDate);
            if (sorted.length === 0) {
              // 买入日期晚于所有历史数据，无法用历史数据估算，降级
              continue;
            }
          }

          let cumulativeMultiplier = 1.0;
          // 累乘除最后一条外的所有涨跌幅，得到截至上一交易日的累计净值倍数
          for (let i = 0; i < sorted.length - 1; i++) {
            const cp = sorted[i].change_percent ?? 0;
            cumulativeMultiplier *= (1 + cp);
          }
          const lastChangePercent = sorted[sorted.length - 1].change_percent ?? 0;
          const cumulativeBefore = h.amount * cumulativeMultiplier;
          historicalChangeMap.set(h.fundCode, { changePercent: lastChangePercent, cumulativeBefore });
        }
      } catch {
        // 无历史数据时降级使用实时估算
      }
    }

    const totalAmount = holdings.reduce((s, h) => s + h.amount, 0);

    // 分类计算
    let calculableAmount = 0;
    let uncalculableAmount = 0;
    let estimatedReturnAmount = 0;
    let cumulativePnLBase = 0; // PnL 计算基底（累计净值），用于涨跌幅百分比分母

    // 按置信度加权的金额
    let highAmount = 0;
    let mediumAmount = 0;
    let lowAmount = 0;

    const contributions: PortfolioFundContribution[] = [];

    for (const h of holdings) {
      const est = estimatesMap.get(h.fundCode);

      // 基金不在系统支持范围内（如已被排除的 519xxx 普通公募基金）
      if (!est) {
        uncalculableAmount += h.amount;
        lowAmount += h.amount;
        contributions.push({
          fundCode: h.fundCode,
          fundName: h.fundCode,
          amount: h.amount,
          estimatedPnL: 0,
          estimatedReturn: null,
          contributionRate: 0,
          rank: 0,
          holdingWeight: h.amount / totalAmount,
          estimateConfidence: EstimateConfidence.UNSUPPORTED,
          supportLevel: SupportLevel.UNSUPPORTED,
          direction: "FLAT" as PortfolioFundContribution["direction"],
          rangeMin: null,
          rangeMax: null,
          isApproximate: true,
          degradationReason: "该基金暂不在系统支持范围内，建议删除后重新添加支持的ETF基金",
        });
        continue;
      }

      const isUnsupported = est?.supportLevel === SupportLevel.UNSUPPORTED;
      const isDirectionOnly = est?.supportLevel === SupportLevel.DIRECTION_ONLY;

      if (isUnsupported) {
        uncalculableAmount += h.amount;
        lowAmount += h.amount;
        contributions.push({
          fundCode: h.fundCode,
          fundName: est?.fundName ?? h.fundCode,
          amount: h.amount,
          estimatedPnL: 0,
          estimatedReturn: null,
          contributionRate: 0,
          rank: 0,
          holdingWeight: h.amount / totalAmount,
          estimateConfidence: EstimateConfidence.UNSUPPORTED,
          supportLevel: SupportLevel.UNSUPPORTED,
          direction: "FLAT" as PortfolioFundContribution["direction"],
          rangeMin: null,
          rangeMax: null,
          isApproximate: true,
          degradationReason: est?.degradationReason ?? "该基金暂不支持估算",
        });
        continue;
      }

      // 优先使用实时快照涨跌幅（当日盘中数据），历史数据作为兜底
      const histData = historicalChangeMap.get(h.fundCode);
      const changePercent = est?.estimatedChangePercent   // 实时快照优先
        ?? histData?.changePercent                         // 历史数据兜底
        ?? 0;
      // PnL 基准：优先用昨日累计净值（历史数据），才能正确反映"今日涨了多少"
      const baseAmount = histData ? histData.cumulativeBefore : h.amount;
      const estimatedPnL = baseAmount * changePercent;

      if (isDirectionOnly) {
        estimatedReturnAmount += estimatedPnL;
        calculableAmount += h.amount;
        cumulativePnLBase += baseAmount;
      } else {
        estimatedReturnAmount += estimatedPnL;
        calculableAmount += h.amount;
        cumulativePnLBase += baseAmount;
      }

      // 置信度加权统计
      const conf = est?.estimateConfidence ?? EstimateConfidence.LOW;
      if (conf === EstimateConfidence.HIGH) highAmount += h.amount;
      else if (conf === EstimateConfidence.MEDIUM) mediumAmount += h.amount;
      else lowAmount += h.amount;

      contributions.push({
        fundCode: h.fundCode,
        fundName: est?.fundName ?? h.fundCode,
        amount: h.amount,
        estimatedPnL: Math.round(estimatedPnL * 100) / 100,
        estimatedReturn: est?.estimatedChangePercent   // 实时快照优先
          ?? histData?.changePercent                     // 历史数据兜底
          ?? null,
        contributionRate: 0,
        rank: 0,
        holdingWeight: h.amount / totalAmount,
        estimateConfidence: est?.estimateConfidence ?? EstimateConfidence.LOW,
        supportLevel: est?.supportLevel ?? SupportLevel.SUPPORTED,
        direction: est?.direction ?? "FLAT" as PortfolioFundContribution["direction"],
        rangeMin: est?.rangeMin ?? null,
        rangeMax: est?.rangeMax ?? null,
        isApproximate: isDirectionOnly,
        degradationReason: est?.degradationReason ?? null,
      });
    }

    // 排序：按盈亏绝对值降序
    contributions.forEach(c => {
      c.contributionRate = estimatedReturnAmount !== 0
        ? Math.abs(c.estimatedPnL) / contributions.reduce((s, x) => s + Math.abs(x.estimatedPnL), 0)
        : 0;
    });
    contributions.sort((a, b) => Math.abs(b.estimatedPnL) - Math.abs(a.estimatedPnL));
    contributions.forEach((c, i) => { c.rank = i + 1; });

    // topGainer/topLoser (backward compat) + topPositive/topNegative
    const sorted = [...contributions].sort((a, b) => b.estimatedPnL - a.estimatedPnL);
    const topGainer = sorted.find((c: PortfolioFundContribution) => c.estimatedPnL > 0) ?? null;
    const topLoser = [...sorted].reverse().find((c: PortfolioFundContribution) => c.estimatedPnL < 0) ?? null;
    const topPositiveContributor = topGainer;
    const topNegativeContributor = topLoser;

    const holdingWeights = holdings.map(h => ({
      fundCode: h.fundCode,
      weight: h.amount / totalAmount,
    }));

    const estimatedReturnAmountRounded = Math.round(estimatedReturnAmount * 100) / 100;
    const calculationCoverage = totalAmount > 0 ? calculableAmount / totalAmount : 0;
    const estimatedChangePercent = cumulativePnLBase > 0
      ? estimatedReturnAmount / cumulativePnLBase
      : null;

    // 组合可信度
    const portfolioConfidence = this.calcPortfolioConfidence(
      totalAmount, highAmount, mediumAmount, lowAmount
    );

    const latestTimestamp = getLatestTimestamp(estimatesMap);
    const dataMode = getEffectiveMode();

    return {
      totalAmount,
      estimatedReturnAmount: estimatedReturnAmountRounded,
      estimatedChangePercent: estimatedChangePercent !== null
        ? Math.round(estimatedChangePercent * 10000) / 10000 : null,
      calculableAmount,
      uncalculableAmount,
      calculationCoverage: Math.round(calculationCoverage * 10000) / 10000,
      contributions,
      holdingWeights,
      topGainer,
      topLoser,
      topPositiveContributor,
      topNegativeContributor,
      portfolioConfidence,
      dataTimestamp: latestTimestamp,
      dataMode,
      modelVersion: MODEL_VERSION,
    };
  }

  private calcPortfolioConfidence(
    total: number, high: number, medium: number, low: number,
  ): PortfolioConfidence {
    if (total === 0) return PortfolioConfidence.UNSUPPORTED;
    const highRatio = high / total;
    const highMediumRatio = (high + medium) / total;

    if (highRatio >= 0.8) return PortfolioConfidence.HIGH;
    if (highMediumRatio >= 0.7) return PortfolioConfidence.MEDIUM;
    if (highMediumRatio > 0) return PortfolioConfidence.LOW;
    return PortfolioConfidence.UNSUPPORTED;
  }
}

export class CalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CalculationError";
  }
}

function getLatestTimestamp(estimates: Map<string, FundEstimate>): string {
  let latest = "";
  for (const est of estimates.values()) {
    if (est.dataTimestamp > latest) latest = est.dataTimestamp;
  }
  return latest || toBeijingISOString();
}
