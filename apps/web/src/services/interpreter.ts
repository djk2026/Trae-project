/**
 * 规则解读生成服务
 * 基于后端计算结果通过规则动态生成一句话解读，非 AI 生成。
 */
import type { PortfolioCalculationResult, PortfolioInterpretation } from "@fund-explainer/shared";

/** 生成组合一句话规则解读 */
export function generateInterpretation(
  result: PortfolioCalculationResult | null
): PortfolioInterpretation {
  if (!result || result.contributions.length === 0) {
    return {
      text: "暂无持仓数据，请先添加基金。",
      source: "RULE",
      generatedAt: new Date().toISOString(),
    };
  }

  const parts: string[] = [];
  const { contributions, totalAmount, estimatedReturnAmount, topGainer, topLoser } = result;

  // 组合总结
  if (estimatedReturnAmount > 0) {
    parts.push("今日组合预计盈利");
  } else if (estimatedReturnAmount < 0) {
    parts.push("今日组合预计亏损");
  } else {
    parts.push("今日组合预计持平");
  }

  // 最大贡献来源
  if (topGainer && topLoser) {
    const totalAbs = Math.abs(topGainer.estimatedPnL) + Math.abs(topLoser.estimatedPnL);
    if (totalAbs > 0 && topGainer.amount + topLoser.amount > totalAmount * 0.4) {
      parts.push(
        `，${topGainer.fundName}贡献了主要涨幅，而${topLoser.fundName}是最大拖累。`
      );
    } else if (topGainer.contributionRate > 0.4) {
      parts.push(`，主要来自${topGainer.fundName}的贡献。`);
    }
  } else if (topGainer) {
    parts.push(`，主要来自${topGainer.fundName}的上涨。`);
  } else if (topLoser) {
    parts.push(`，主要来自${topLoser.fundName}的下跌。`);
  }

  // 板块方向
  const upCount = contributions.filter((c) => c.estimatedPnL > 0).length;
  const downCount = contributions.filter((c) => c.estimatedPnL < 0).length;

  if (downCount > upCount && downCount >= contributions.length * 0.6) {
    parts.push("多数持仓今日方向偏弱。");
  } else if (upCount > downCount && upCount >= contributions.length * 0.6) {
    parts.push("多数持仓今日方向偏强。");
  } else if (upCount > 0 && downCount > 0) {
    parts.push("持仓表现分化。");
  }

  return {
    text: parts.join(""),
    source: "RULE",
    generatedAt: new Date().toISOString(),
  };
}
