import type { MarketSnapshot, Market } from "@fund-explainer/shared";
import { getDb } from "../database/connection";

export class MarketSnapshotRepository {
  findBySymbols(symbols: string[]): MarketSnapshot[] {
    if (symbols.length === 0) return [];
    const db = getDb();
    const placeholders = symbols.map(() => "?").join(",");
    const rows = db.prepare(`
      SELECT symbol, symbol_name, symbol_type, market, change_percent, price, data_timestamp,
             source_name, is_mock
      FROM market_snapshots WHERE symbol IN (${placeholders})
    `).all(...symbols) as Array<Record<string, unknown>>;

    return rows.map((row) => ({
      symbol: row.symbol as string,
      symbolName: row.symbol_name as string,
      symbolType: row.symbol_type as string,
      market: (row.market as string) as Market,
      changePercent: row.change_percent as number,
      price: row.price as number,
      dataTimestamp: row.data_timestamp as string,
      sourceName: row.source_name as string,
      isMock: (row.is_mock as number) === 1,
    }));
  }

  findBySymbol(symbol: string): MarketSnapshot | null {
    const results = this.findBySymbols([symbol]);
    return results[0] || null;
  }
}
