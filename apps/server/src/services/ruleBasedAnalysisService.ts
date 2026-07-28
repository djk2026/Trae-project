import type { AnalysisContext, AnalysisResult } from "@fund-explainer/shared";
import { DataMode } from "@fund-explainer/shared";
import { toBeijingISOString } from "../utils/time";

export class RuleBasedAnalysisService {
  generate(context: AnalysisContext): AnalysisResult {
    const summary = this.buildSummary(context);
    const evidence = this.buildEvidence(context);
    const professionalExplanation = this.buildProfessionalExplanation(context);
    const limitations = this.buildLimitations(context);
    const sources = [context.dataMode === DataMode.DEMO ? "演示数据·仅供参考" : "基金数据库"];
    return {
      summary,
      evidence,
      professionalExplanation,
      limitations,
      sources,
      generatedBy: "RULE",
      modelName: null,
      generatedAt: toBeijingISOString(),
      dataTimestamp: context.dataTimestamp,
      dataMode: context.dataMode,
      perFundAnalysis: this.buildPerFundAnalysis(context),
    };
  }

  private buildPerFundAnalysis(context: AnalysisContext): Record<string, string> {
    const result: Record<string, string> = {};
    for (const c of context.contributions) {
      const changeStr = c.estimatedChangePercent != null
        ? (c.estimatedChangePercent >= 0 ? "上涨" : "下跌") + Math.abs(c.estimatedChangePercent * 100).toFixed(2) + "%"
        : "暂无涨跌数据";
      const hasIndex = c.trackingIndexName;
      const hasIndustry = c.industry && c.industry !== "未知";
      if (hasIndex) {
        const industryPart = hasIndustry ? `，主要反映${c.industry}方向` : "";
        result[c.fundCode] = `${c.fundName}跟踪${c.trackingIndexName}，今日估算${changeStr}${industryPart}。建议关注相关板块新闻了解背后原因。`;
      } else if (hasIndustry) {
        result[c.fundCode] = `${c.fundName}属于${c.industry}方向，今日估算${changeStr}。建议关注该行业最新动态。`;
      } else {
        result[c.fundCode] = `${c.fundName}今日估算${changeStr}。建议关注相关市场新闻了解背后原因。`;
      }
    }
    return result;
  }

  private buildSummary(context: AnalysisContext): string {
    const totalAmount = context.totalAmount;
    const returnAmount = context.estimatedReturnAmount;
    const coverage = context.calculationCoverage;

    // 全部不支持
    const allUnsupported = context.contributions.length === 0
      || context.contributions.every(c => c.estimateConfidence === "UNSUPPORTED");
    if (allUnsupported) {
      return "当前持仓基金暂不支持盘中估算，无法生成收益预测。";
    }

    const absRet = Math.abs(Math.round(returnAmount * 100) / 100);
    const topPos = context.topPositiveContributor;
    const topNeg = context.topNegativeContributor;

    // 接近持平
    if (Math.abs(returnAmount) < 0.5) {
      let msg = "今日组合预计接近持平";
      if (topPos && topNeg) {
        msg += `，${topPos.fundName}的正贡献与${topNeg.fundName}的负贡献相互抵消`;
      }
      if (coverage < 1) {
        msg += `；当前估算覆盖组合金额的${(coverage * 100).toFixed(0)}%`;
      }
      return msg + "。";
    }

    // 盈利
    if (returnAmount > 0) {
      let msg = `今日组合预计盈利¥${absRet}`;
      if (topPos) {
        const topPct = Math.round(Math.abs(topPos.estimatedReturnAmount) / absRet * 100);
        msg += `，主要来自${topPos.fundName}`;
        if (topPos.estimatedChangePercent != null && topPos.estimatedChangePercent > 0) {
          msg += `（预计涨${(topPos.estimatedChangePercent * 100).toFixed(2)}%）`;
        }
        msg += `，该基金约占持仓${(topPos.holdingWeight * 100).toFixed(0)}%`;
        msg += `，预计贡献盈利¥${Math.abs(Math.round(topPos.estimatedReturnAmount * 100) / 100)}`;
      }
      if (coverage < 1) {
        msg += `；当前估算覆盖组合金额的${(coverage * 100).toFixed(0)}%`;
      }
      return msg + "。";
    }

    // 亏损
    let msg = `今日组合预计亏损¥${absRet}`;
    if (topNeg) {
      const topPct = Math.round(Math.abs(topNeg.estimatedReturnAmount) / absRet * 100);
      msg += `，主要来自${topNeg.fundName}`;
      if (topNeg.estimatedChangePercent != null && topNeg.estimatedChangePercent < 0) {
        msg += `（预计跌${Math.abs(topNeg.estimatedChangePercent * 100).toFixed(2)}%）`;
      }
      msg += `，该基金约占持仓${(topNeg.holdingWeight * 100).toFixed(0)}%`;
      msg += `，预计贡献亏损¥${Math.abs(Math.round(topNeg.estimatedReturnAmount * 100) / 100)}`;
    }
    if (coverage < 1) {
      msg += `；当前估算覆盖组合金额的${(coverage * 100).toFixed(0)}%`;
    }
    return msg + "。";
  }

  private buildEvidence(context: AnalysisContext): string[] {
    const evidence: string[] = [];

    // 1. 组合预计收益
    const sign = context.estimatedReturnAmount >= 0 ? "+" : "-";
    const pct = context.estimatedChangePercent != null
      ? `(${sign}${(Math.abs(context.estimatedChangePercent) * 100).toFixed(2)}%)`
      : "";
    evidence.push(
      `组合预计收益：${sign}¥${Math.abs(Math.round(context.estimatedReturnAmount * 100) / 100)}${pct}`,
    );

    // 2. 主要基金贡献（前2只）
    for (const c of context.contributions.slice(0, 2)) {
      const cSign = c.estimatedReturnAmount >= 0 ? "+" : "-";
      evidence.push(
        `${c.fundName}：持仓¥${c.amount.toLocaleString()}，预计贡献${cSign}¥${Math.abs(Math.round(c.estimatedReturnAmount * 100) / 100)}`,
      );
    }

    // 3. 指数/行业方向
    const directions = context.contributions
      .filter(c => c.trackingIndexName)
      .slice(0, 2)
      .map(c => `${c.trackingIndexName}方向：${this.directionLabel(c.direction)}`);
    if (directions.length > 0) {
      evidence.push(directions.join("；"));
    }

    // 4. 覆盖率
    if (context.calculationCoverage < 1) {
      evidence.push(`估算覆盖组合金额的${(context.calculationCoverage * 100).toFixed(0)}%`);
    }

    return evidence;
  }

  private buildProfessionalExplanation(context: AnalysisContext): string {
    const parts: string[] = [];

    // 主要收益来源
    const topByAbsolute = [...context.contributions]
      .sort((a, b) => Math.abs(b.estimatedReturnAmount) - Math.abs(a.estimatedReturnAmount));
    if (topByAbsolute.length > 0) {
      const top = topByAbsolute[0];
      const isPos = top.estimatedReturnAmount >= 0;
      parts.push(
        `组合收益主要${isPos ? "正向" : "负向"}贡献来自${top.fundName}（跟踪${top.trackingIndexName ?? top.industry}），该基金为${top.targetEtfName ? "ETF联接基金" : "指数基金"}，估算依据为关联${top.targetEtfName ? `ETF（${top.targetEtfName}）` : `指数（${top.trackingIndexName}）`}的涨跌幅。`,
      );
    }

    // 低可信度说明
    const lowConfFunds = context.contributions.filter(
      c => c.estimateConfidence === "LOW" || c.isApproximate,
    );
    if (lowConfFunds.length > 0) {
      const names = lowConfFunds.map(c => c.fundName).join("、");
      parts.push(
        `${names}可信度较低，${lowConfFunds.map(c => c.degradationReason ?? "仅提供方向参考").join("；")}，实际涨跌幅可能存在较大偏差。`,
      );
    }

    parts.push(
      `当前所有数据均为演示数据（${context.modelVersion}），不代表实时行情，不构成投资建议。最终请以基金公司公布的正式净值为准。`,
    );

    return parts.join("");
  }

  private buildLimitations(context: AnalysisContext): string[] {
    const limits = [
      "盘中估算不是正式净值，最终以基金公司披露为准。",
      "当前为Demo数据，不代表实时行情。",
    ];

    if (context.contributions.some(c => c.estimateConfidence === "LOW" || c.isApproximate)) {
      limits.push("部分基金仅提供方向参考，涨跌幅为近似估算，可能存在较大偏差。");
    }

    if (context.calculationCoverage < 0.99) {
      limits.push(`当前估算仅覆盖组合金额的${(context.calculationCoverage * 100).toFixed(0)}%，未覆盖部分暂不支持估算。`);
    }

    limits.push("不构成投资建议，投资者应独立做出投资决策。");

    return limits;
  }

  private buildEstimateConfidenceText(context: AnalysisContext): string {
    const confMap: Record<string, string> = {
      HIGH: "估算可信度高：跟踪指数明确，行情数据完整且新鲜。",
      MEDIUM: "估算可信度中等：存在跟踪误差、汇率波动等因素影响。",
      LOW: "估算可信度较低：数据不足或仅提供方向参考。",
      UNSUPPORTED: "暂不支持估算。",
    };
    return confMap[context.portfolioConfidence]
      ?? "估算可信度：请参考各基金单独说明。";
  }

  private buildExplanationConfidenceText(context: AnalysisContext): string {
    return "当前为规则化解读（非AI生成），基于结构化数据自动生成，解读依据为各基金的跟踪指数、行业分类和估算结果。";
  }

  private directionLabel(direction: string): string {
    const map: Record<string, string> = {
      STRONG_UP: "大幅上涨",
      SLIGHT_UP: "小幅上涨",
      FLAT: "震荡",
      SLIGHT_DOWN: "小幅下跌",
      STRONG_DOWN: "大幅下跌",
    };
    return map[direction] ?? direction;
  }
}
