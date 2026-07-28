import { getDb } from "../database/connection";

export interface EtfFundRow {
  id: number;
  code: string;
  name: string;
  exchange: string;
  tracking_index: string;
  industry: string;
  fund_type: string;
  management_company: string;
  establishment_date: string | null;
  listing_date: string | null;
  fund_size: number | null;
  is_active: number;
  last_updated: string;
}

export interface EtfHistoricalDataRow {
  id: number;
  fund_code: string;
  trade_date: string;
  open_price: number | null;
  high_price: number | null;
  low_price: number | null;
  close_price: number | null;
  volume: number | null;
  amount: number | null;
  change_percent: number | null;
}

export interface DataQualityLogRow {
  id: number;
  check_type: string;
  fund_code: string | null;
  severity: string;
  description: string;
  affected_symbols: string;
  status: string;
  detected_at: string;
  resolved_at: string | null;
}

export class EtfRepository {
  findAllEtfCodes(): string[] {
    const db = getDb();
    return (db.prepare("SELECT code FROM etf_funds WHERE is_active = 1").all() as { code: string }[]).map(r => r.code);
  }

  findAllEtfDetailed(limit = 200, offset = 0): EtfFundRow[] {
    const db = getDb();
    return db.prepare(
      "SELECT * FROM etf_funds WHERE is_active = 1 ORDER BY code LIMIT ? OFFSET ?"
    ).all(limit, offset) as EtfFundRow[];
  }

  findEtfByCode(code: string): EtfFundRow | null {
    const db = getDb();
    const row = db.prepare("SELECT * FROM etf_funds WHERE code = ? AND is_active = 1").get(code) as EtfFundRow | undefined;
    return row ?? null;
  }

  searchEtf(keyword: string, limit = 30): EtfFundRow[] {
    const db = getDb();
    const like = `%${keyword}%`;
    return db.prepare(
      `SELECT * FROM etf_funds
       WHERE is_active = 1 AND (code LIKE ? OR name LIKE ? OR tracking_index LIKE ?)
       ORDER BY code LIMIT ?`
    ).all(like, like, like, limit) as EtfFundRow[];
  }

  upsertEtf(code: string, name: string, exchange: string, trackingIndex: string, fundType = "ETF", industry = ""): void {
    const db = getDb();
    db.prepare(`
      INSERT INTO etf_funds (code, name, exchange, tracking_index, industry, fund_type, last_updated)
      VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(code) DO UPDATE SET
        name = excluded.name,
        exchange = excluded.exchange,
        tracking_index = excluded.tracking_index,
        industry = excluded.industry,
        fund_type = excluded.fund_type,
        is_active = 1,
        last_updated = datetime('now')
    `).run(code, name, exchange, trackingIndex, industry, fundType);
  }

  /** 将不在最新列表中的代码标记为不活跃（软删除） */
  deactivateStaleEtfs(activeCodes: string[]): void {
    if (activeCodes.length === 0) return;
    const db = getDb();
    const placeholders = activeCodes.map(() => "?").join(",");
    db.prepare(
      `UPDATE etf_funds SET is_active = 0 WHERE code NOT IN (${placeholders})`
    ).run(...activeCodes);
  }

  upsertHistoricalData(
    fundCode: string, tradeDate: string,
    openPrice: number | null, highPrice: number | null, lowPrice: number | null,
    closePrice: number | null, volume: number | null, amount: number | null,
    changePercent: number | null
  ): void {
    const db = getDb();
    db.prepare(`
      INSERT INTO etf_historical_data
        (fund_code, trade_date, open_price, high_price, low_price, close_price, volume, amount, change_percent)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(fund_code, trade_date) DO UPDATE SET
        open_price = excluded.open_price,
        high_price = excluded.high_price,
        low_price = excluded.low_price,
        close_price = excluded.close_price,
        volume = excluded.volume,
        amount = excluded.amount,
        change_percent = excluded.change_percent
    `).run(fundCode, tradeDate, openPrice, highPrice, lowPrice, closePrice, volume, amount, changePercent);
  }

  getHistoricalData(fundCode: string, days = 30): EtfHistoricalDataRow[] {
    const db = getDb();
    return db.prepare(
      `SELECT * FROM etf_historical_data
       WHERE fund_code = ?
       ORDER BY trade_date DESC
       LIMIT ?`
    ).all(fundCode, days) as EtfHistoricalDataRow[];
  }

  insertQualityLog(checkType: string, severity: string, description: string, fundCode: string | null = null, affectedSymbols: string[] = []): void {
    const db = getDb();
    db.prepare(`
      INSERT INTO data_quality_logs (check_type, fund_code, severity, description, affected_symbols, status, detected_at)
      VALUES (?, ?, ?, ?, ?, 'open', datetime('now'))
    `).run(checkType, fundCode, severity, description, JSON.stringify(affectedSymbols));
  }

  getQualityLogs(limit = 50): DataQualityLogRow[] {
    const db = getDb();
    return db.prepare(
      "SELECT * FROM data_quality_logs ORDER BY detected_at DESC LIMIT ?"
    ).all(limit) as DataQualityLogRow[];
  }
}
