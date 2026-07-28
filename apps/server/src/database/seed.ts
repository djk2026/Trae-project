import { getDb } from "./connection";
import { initDb } from "./schema";

export function seedDatabase(): void {
  const db = getDb();
  initDb();

  // 清空三张表
  db.exec("DELETE FROM funds");
  db.exec("DELETE FROM market_snapshots");
  db.exec("DELETE FROM demo_scenarios");

  // --- funds 表：已废弃演示基金，所有ETF数据由 etf_funds 表提供 ---
  // 原12条 DEMO0XX 记录已移除，避免伪造代码污染真实ETF数据
  // QDII 基金（恒生科技、纳斯达克100）因无法获取实时行情，已移除

  // --- market_snapshots 表：指数+ETF行情 ---
  const insertSnapshot = db.prepare(`
    INSERT INTO market_snapshots (
      symbol, symbol_name, symbol_type, market, change_percent, price,
      data_timestamp, source_name, is_mock
    ) VALUES (
      @symbol, @symbol_name, @symbol_type, @market, @change_percent, @price,
      @data_timestamp, @source_name, @is_mock
    )
  `);

  const snapshots = [
    // 指数快照
    { symbol: "000300", symbol_name: "沪深300", symbol_type: "INDEX", market: "A_SHARE", change_percent: 0.0052, price: 1000 },
    { symbol: "000905", symbol_name: "中证500", symbol_type: "INDEX", market: "A_SHARE", change_percent: -0.0038, price: 1000 },
    { symbol: "000852", symbol_name: "中证1000", symbol_type: "INDEX", market: "A_SHARE", change_percent: -0.0071, price: 1000 },
    { symbol: "000688", symbol_name: "科创50", symbol_type: "INDEX", market: "A_SHARE", change_percent: 0.0123, price: 1000 },
    { symbol: "399006", symbol_name: "创业板指", symbol_type: "INDEX", market: "A_SHARE", change_percent: 0.0078, price: 1000 },
    { symbol: "990001", symbol_name: "国证半导体芯片", symbol_type: "INDEX", market: "A_SHARE", change_percent: 0.0281, price: 1000 },
    { symbol: "399808", symbol_name: "中证新能源", symbol_type: "INDEX", market: "A_SHARE", change_percent: -0.0154, price: 1000 },
    { symbol: "000932", symbol_name: "中证消费", symbol_type: "INDEX", market: "A_SHARE", change_percent: 0.0021, price: 1000 },
    { symbol: "000933", symbol_name: "中证医药", symbol_type: "INDEX", market: "A_SHARE", change_percent: -0.0045, price: 1000 },
    { symbol: "000922", symbol_name: "中证红利", symbol_type: "INDEX", market: "A_SHARE", change_percent: 0.0016, price: 1000 },
    // ETF快照（与对应指数一致，微调以体现跟踪误差）— 仅保留A股ETF
    { symbol: "588000", symbol_name: "华夏科创50ETF", symbol_type: "ETF", market: "A_SHARE", change_percent: 0.0119, price: 1000 },
    { symbol: "159995", symbol_name: "华夏半导体芯片ETF", symbol_type: "ETF", market: "A_SHARE", change_percent: 0.0278, price: 1000 },
    { symbol: "516160", symbol_name: "华安新能源ETF", symbol_type: "ETF", market: "A_SHARE", change_percent: -0.0151, price: 1000 },
    { symbol: "512010", symbol_name: "易方达医药ETF", symbol_type: "ETF", market: "A_SHARE", change_percent: -0.0044, price: 1000 },
  ];

  for (const s of snapshots) {
    insertSnapshot.run({
      ...s,
      data_timestamp: "2026-07-14T14:30:00.000Z",
      source_name: "演示数据",
      is_mock: 1,
    });
  }

  // --- demo_scenarios 表 ---
  db.prepare(`
    INSERT INTO demo_scenarios (id, name, description, demo_date, holdings_json, enabled)
    VALUES (@id, @name, @description, @demo_date, @holdings_json, @enabled)
  `).run({
    id: 1, name: "默认演示组合",
    description: "预置演示持仓组合，含正负收益基金",
    demo_date: "2026-07-14",
    holdings_json: JSON.stringify([
      { fundCode: "510300", amount: 10000 },
      { fundCode: "159995", amount: 5000 },
      { fundCode: "516160", amount: 8000 },
      { fundCode: "510500", amount: 5000 },
    ]),
    enabled: 1,
  });

  console.log("[DB] Seed data inserted");
}

export function resetDatabase(): void {
  const db = getDb();
  db.exec("DROP TABLE IF EXISTS funds");
  db.exec("DROP TABLE IF EXISTS market_snapshots");
  db.exec("DROP TABLE IF EXISTS demo_scenarios");
  initDb();
  seedDatabase();
  console.log("[DB] Database reset complete");
}
