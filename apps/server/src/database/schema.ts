import { getDb } from "./connection";

export function initDb(): void {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS funds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      fund_type TEXT NOT NULL,
      tracking_index_code TEXT,
      tracking_index_name TEXT,
      target_etf_code TEXT,
      target_etf_name TEXT,
      target_etf_allocation REAL,
      cash_allocation REAL,
      market TEXT NOT NULL,
      industry TEXT NOT NULL,
      support_level TEXT NOT NULL DEFAULT 'SUPPORTED',
      estimate_confidence TEXT,
      explanation_confidence TEXT,
      experiment_flag INTEGER NOT NULL DEFAULT 0,
      source_name TEXT NOT NULL DEFAULT '演示数据',
      source_description TEXT NOT NULL DEFAULT '演示数据·仅供参考',
      tracking_coefficient REAL,
      tracking_error_adjustment REAL,
      fx_adjustment REAL,
      custom_adjustment REAL DEFAULT 0,
      range_min REAL,
      range_max REAL,
      one_liner TEXT NOT NULL DEFAULT '',
      evidence TEXT NOT NULL DEFAULT '[]',
      professional_note TEXT NOT NULL DEFAULT '',
      limitations TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS market_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      symbol TEXT NOT NULL,
      symbol_name TEXT NOT NULL,
      symbol_type TEXT NOT NULL,
      market TEXT NOT NULL DEFAULT 'A_SHARE',
      change_percent REAL,
      price REAL NOT NULL DEFAULT 0,
      data_timestamp TEXT NOT NULL,
      source_name TEXT NOT NULL DEFAULT '演示数据',
      is_mock INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS demo_scenarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      demo_date TEXT NOT NULL,
      holdings_json TEXT NOT NULL DEFAULT '[]',
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ETF全量基金信息表
    CREATE TABLE IF NOT EXISTS etf_funds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      exchange TEXT NOT NULL DEFAULT '',
      tracking_index TEXT NOT NULL DEFAULT '',
      industry TEXT NOT NULL DEFAULT '',
      fund_type TEXT NOT NULL DEFAULT 'ETF',
      management_company TEXT NOT NULL DEFAULT '',
      establishment_date TEXT,
      listing_date TEXT,
      fund_size REAL,
      is_active INTEGER NOT NULL DEFAULT 1,
      last_updated TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ETF历史日线数据表
    CREATE TABLE IF NOT EXISTS etf_historical_data (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fund_code TEXT NOT NULL,
      trade_date TEXT NOT NULL,
      open_price REAL,
      high_price REAL,
      low_price REAL,
      close_price REAL,
      volume REAL,
      amount REAL,
      change_percent REAL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(fund_code, trade_date)
    );

    -- 数据质量监控日志表
    CREATE TABLE IF NOT EXISTS data_quality_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      check_type TEXT NOT NULL,
      fund_code TEXT,
      severity TEXT NOT NULL DEFAULT 'low',
      description TEXT NOT NULL,
      affected_symbols TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'open',
      detected_at TEXT NOT NULL,
      resolved_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 持仓操作记录表（历史回顾 V2：支持多次买入/赎回）
    CREATE TABLE IF NOT EXISTS holding_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fund_code TEXT NOT NULL,
      fund_name TEXT NOT NULL,
      amount REAL NOT NULL,
      operation_type TEXT NOT NULL DEFAULT 'buy',
      operation_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Migration: add new columns if not exists
  const columns = [
    "target_etf_allocation", "cash_allocation", "custom_adjustment"
  ];
  const fundsCols = db.prepare("PRAGMA table_info(funds)").all() as { name: string }[];
  const existingNames = new Set(fundsCols.map(c => c.name));
  for (const col of columns) {
    if (!existingNames.has(col)) {
      db.exec(`ALTER TABLE funds ADD COLUMN ${col} REAL`);
    }
  }
  // market column in market_snapshots
  const snapCols = db.prepare("PRAGMA table_info(market_snapshots)").all() as { name: string }[];
  if (!snapCols.some(c => c.name === "market")) {
    db.exec("ALTER TABLE market_snapshots ADD COLUMN market TEXT NOT NULL DEFAULT 'A_SHARE'");
  }

  // migration: market symbol columns
  const marketCols = ["market_symbol", "market_symbol_type"];
  for (const col of marketCols) {
    if (!existingNames.has(col)) {
      db.exec(`ALTER TABLE funds ADD COLUMN ${col} TEXT`);
    }
  }

  // migration: industry column in etf_funds
  const etfCols = db.prepare("PRAGMA table_info(etf_funds)").all() as { name: string }[];
  if (!etfCols.some(c => c.name === "industry")) {
    db.exec("ALTER TABLE etf_funds ADD COLUMN industry TEXT NOT NULL DEFAULT ''");
  }

  // migration: dedup market_snapshots (keep only the latest row per symbol)
  const dupCheck = db.prepare(`
    SELECT symbol, COUNT(*) as cnt FROM market_snapshots GROUP BY symbol HAVING cnt > 1
  `).all() as { symbol: string; cnt: number }[];
  if (dupCheck.length > 0) {
    console.log(`[DB] Deduplicating ${dupCheck.length} symbols in market_snapshots...`);
    db.exec(`
      DELETE FROM market_snapshots
      WHERE id NOT IN (
        SELECT MAX(id) FROM market_snapshots GROUP BY symbol
      )
    `);
    const afterCount = db.prepare("SELECT COUNT(*) as cnt FROM market_snapshots").get() as { cnt: number };
    console.log(`[DB] market_snapshots dedup done, rows: ${afterCount.cnt}`);
  }

  // add UNIQUE constraint on symbol to prevent future duplicates
  const idxExists = db.prepare(
    "SELECT 1 FROM sqlite_master WHERE type='index' AND name='idx_market_snapshots_symbol'"
  ).get();
  if (!idxExists) {
    db.exec("CREATE UNIQUE INDEX idx_market_snapshots_symbol ON market_snapshots(symbol)");
    console.log("[DB] Created unique index on market_snapshots(symbol)");
  }

  // migration: holding_history V1 → V2 (add operation_type/operation_date/amount, migrate old data)
  const hhCols = db.prepare("PRAGMA table_info(holding_history)").all() as { name: string }[];
  const hasOldColumns = hhCols.some(c => c.name === "entry_date" || c.name === "initial_amount");
  if (hasOldColumns) {
    // 添加新列（如果不存在）
    if (!hhCols.some(c => c.name === "operation_type")) {
      db.exec("ALTER TABLE holding_history ADD COLUMN operation_type TEXT NOT NULL DEFAULT 'buy'");
    }
    if (!hhCols.some(c => c.name === "operation_date")) {
      db.exec("ALTER TABLE holding_history ADD COLUMN operation_date TEXT");
    }
    if (!hhCols.some(c => c.name === "amount")) {
      db.exec("ALTER TABLE holding_history ADD COLUMN amount REAL");
    }
    // 迁移旧数据：entry_date → operation_date, initial_amount → amount, operation_type = 'buy'
    const oldCount = db.prepare("SELECT COUNT(*) as cnt FROM holding_history WHERE operation_date IS NULL").get() as { cnt: number };
    if (oldCount.cnt > 0) {
      db.exec("UPDATE holding_history SET operation_date = entry_date, amount = initial_amount, operation_type = 'buy' WHERE operation_date IS NULL");
      console.log(`[DB] Migrated ${oldCount.cnt} holding_history records to V2`);
    }
  }

  console.log("[DB] Tables initialized");
}
