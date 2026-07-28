import type { MarketTemperature, MarketTemperatureLevel } from "@fund-explainer/shared";
import { HoldingMode } from "@fund-explainer/shared";
import { toBeijingISOString } from "../utils/time";
import { PortfolioService } from "./portfolioService";
import { getDb } from "../database/connection";

/**
 * 根据涨跌比判断市场温度等级
 * 偏热 > 2.0  |  常温 0.5~2.0  |  偏冷 < 0.5
 */
function classifyTemperature(ratio: number | null): { level: MarketTemperatureLevel; label: string } {
  if (ratio === null || ratio === undefined) {
    return { level: "normal", label: "常温" };
  }
  if (ratio > 2.0) {
    return { level: "hot", label: "偏热" };
  }
  if (ratio < 0.5) {
    return { level: "cold", label: "偏冷" };
  }
  return { level: "normal", label: "常温" };
}

export class MarketTemperatureService {

  async getTemperature(holdingInputs?: { fundCode: string; amount: number }[]): Promise<MarketTemperature> {
    // 1. 直接从 market_snapshots 表统计 ETF 涨跌家数，无需任何外部 API
    const { upCount, downCount, flatCount, noDataCount } = this.countBreadthFromDb();

    // 2. 计算涨跌比和温度等级
    const breadthRatio = downCount > 0 ? upCount / downCount : null;
    const { level, label } = classifyTemperature(breadthRatio);

    // 3. 计算持仓收益（如果提供了持仓数据）
    let portfolioPnL = 0;
    let portfolioReturn: number | null = null;
    let hasHoldings = false;

    if (holdingInputs && holdingInputs.length > 0) {
      hasHoldings = true;
      try {
        const portfolioService = new PortfolioService();
        const result = portfolioService.calculate({
          mode: HoldingMode.SIMULATION,
          holdings: holdingInputs,
        });
        portfolioPnL = Math.round(result.estimatedReturnAmount * 100) / 100;
        portfolioReturn = result.estimatedChangePercent;
      } catch {
        // 计算失败时保持默认值
      }
    }

    return {
      level,
      label,
      breadthRatio: breadthRatio !== null ? Math.round(breadthRatio * 100) / 100 : null,
      upCount,
      downCount,
      flatCount,
      noDataCount,
      portfolioPnL,
      portfolioReturn,
      hasHoldings,
      dataTimestamp: toBeijingISOString(),
      sourceDescription: (upCount + downCount + flatCount + noDataCount) > 0
        ? "已收录ETF·涨跌统计"
        : "暂无ETF行情数据",
    };
  }

  /**
   * 直接从 market_snapshots 表统计涨跌家数。
   * 涨 = change_percent > 0，跌 = change_percent < 0，
   * 平 = change_percent = 0，无行情 = change_percent IS NULL。
   */
  private countBreadthFromDb(): { upCount: number; downCount: number; flatCount: number; noDataCount: number } {
    try {
      const db = getDb();
      // 用 GROUP BY symbol 去重，防止 market_snapshots 表中同一 symbol 有多行
      const stats = db.prepare(`
        SELECT
          COALESCE(SUM(CASE WHEN change_percent > 0 THEN 1 ELSE 0 END), 0) AS up_count,
          COALESCE(SUM(CASE WHEN change_percent < 0 THEN 1 ELSE 0 END), 0) AS down_count,
          COALESCE(SUM(CASE WHEN change_percent = 0 THEN 1 ELSE 0 END), 0) AS flat_count,
          COALESCE(SUM(CASE WHEN change_percent IS NULL THEN 1 ELSE 0 END), 0) AS no_data_count
        FROM (
          SELECT symbol, MAX(change_percent) AS change_percent
          FROM market_snapshots
          GROUP BY symbol
        )
      `).get() as { up_count: number; down_count: number; flat_count: number; no_data_count: number };

      return {
        upCount: stats.up_count,
        downCount: stats.down_count,
        flatCount: stats.flat_count,
        noDataCount: stats.no_data_count,
      };
    } catch {
      return { upCount: 0, downCount: 0, flatCount: 0, noDataCount: 0 };
    }
  }

  /**
   * 按类别获取涨跌基金明细。
   * up: change_percent > 0，按涨幅降序
   * down: change_percent < 0，按跌幅降序（change_percent 升序）
   * flat: change_percent = 0
   */
  getBreadthDetail(category: "up" | "down" | "flat"): { symbol: string; symbolName: string; changePercent: number | null }[] {
    try {
      const db = getDb();

      let whereClause: string;
      let orderClause: string;

      switch (category) {
        case "up":
          whereClause = "change_percent > 0";
          orderClause = "change_percent DESC";
          break;
        case "down":
          whereClause = "change_percent < 0";
          orderClause = "change_percent ASC";
          break;
        case "flat":
        default:
          whereClause = "change_percent = 0";
          orderClause = "symbol ASC";
          break;
      }

      const rows = db.prepare(`
        SELECT symbol, symbol_name, MAX(change_percent) AS change_percent
        FROM market_snapshots
        WHERE ${whereClause}
        GROUP BY symbol, symbol_name
        ORDER BY ${orderClause}
      `).all() as { symbol: string; symbol_name: string; change_percent: number | null }[];

      return rows.map(r => ({
        symbol: r.symbol,
        symbolName: r.symbol_name,
        changePercent: r.change_percent,
      }));
    } catch {
      return [];
    }
  }
}
