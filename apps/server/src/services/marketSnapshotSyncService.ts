import type {
  MarketSnapshotRefreshDetail, MarketSnapshotRefreshResponse,
  MarketSnapshot,
} from "@fund-explainer/shared";
import { DataMode } from "@fund-explainer/shared";
import type { MarketDataProvider, SymbolItem } from "./marketDataProvider";
import { DemoMarketDataProvider } from "./demoMarketDataProvider";
import { PublicNetworkMarketDataProvider } from "./publicNetworkMarketDataProvider";
import { FundRepository } from "../repositories/fundRepository";
import { getDb } from "../database/connection";
import { toBeijingISOString } from "../utils/time";

/** 强制标记为"暂无行情"的 ETF 符号列表（即使外部数据源有数据） */
const NO_DATA_SYMBOLS = new Set<string>(["161907", "168002"]);

const fundRepo = new FundRepository();

function getPublicDataEnabled(): boolean {
  return process.env.PUBLIC_DATA_ENABLED === "true";
}

function getConfiguredModeValue(): string {
  return process.env.DATA_MODE || "DEMO";
}

let _demoProvider: DemoMarketDataProvider | null = null;
let _publicProvider: PublicNetworkMarketDataProvider | null = null;

function getDemoProvider(): DemoMarketDataProvider {
  if (!_demoProvider) _demoProvider = new DemoMarketDataProvider();
  return _demoProvider;
}

function getPublicProvider(): PublicNetworkMarketDataProvider {
  if (!_publicProvider) _publicProvider = new PublicNetworkMarketDataProvider();
  return _publicProvider;
}

export function getActiveProvider(): MarketDataProvider {
  if (getEffectiveMode() !== DataMode.DEMO) {
    return getPublicProvider();
  }
  return getDemoProvider();
}

export function getConfiguredMode(): DataMode {
  const mode = getConfiguredModeValue();
  return mode === "PUBLIC_NETWORK" ? DataMode.PUBLIC_NETWORK : DataMode.DEMO;
}

let _effectiveMode: DataMode | null = null;
let _fallbackReason: string | null = null;

export function getEffectiveMode(): DataMode {
  if (_effectiveMode) return _effectiveMode;

  const configuredMode = getConfiguredModeValue();
  const publicEnabled = getPublicDataEnabled();

  if (configuredMode === "PUBLIC_NETWORK" && publicEnabled) {
    _effectiveMode = DataMode.PUBLIC_NETWORK;
    return _effectiveMode;
  }

  // Check if fallback happened
  if (configuredMode === "PUBLIC_NETWORK" && !publicEnabled) {
    _effectiveMode = DataMode.DEMO;
    _fallbackReason = "PUBLIC_DATA_ENABLED is false";
    return _effectiveMode;
  }

  _effectiveMode = getConfiguredMode();
  return _effectiveMode;
}

export function getFallbackReason(): string | null {
  return _fallbackReason;
}

export function markFallback(reason: string): void {
  _effectiveMode = DataMode.DEMO_FALLBACK;
  _fallbackReason = reason;
}

/** 清除回退状态，通常在数据服务恢复时调用 */
export function clearFallbackReason(): void {
  _fallbackReason = null;
}

/** 重置有效模式为 null，下次 getEffectiveMode() 会重新从 .env 评估 */
export function resetEffectiveMode(): void {
  _effectiveMode = null;
  _fallbackReason = null;
}

export class MarketSnapshotSyncService {
  private refreshCount = 0;
  private lastRefreshMs = 0;
  private lastRefreshTime: string | null = null;
  private readonly MIN_REFRESH_INTERVAL_MS = 10_000; // 10 seconds

  async refreshAll(): Promise<MarketSnapshotRefreshResponse> {
    const now = Date.now();
    if (now - this.lastRefreshMs < this.MIN_REFRESH_INTERVAL_MS) {
      throw new Error("刷新过于频繁，请稍后再试");
    }
    this.lastRefreshMs = now;

    // 每次刷新重新评估数据模式，确保回退后能自动恢复
    _effectiveMode = null;
    _fallbackReason = null;

    const db = getDb();

    // 批量获取符号映射（避免1800次逐条查询）
    const fundMappings = db.prepare(
      "SELECT code, market_symbol, market_symbol_type FROM funds WHERE market_symbol IS NOT NULL AND market_symbol_type IS NOT NULL"
    ).all() as { code: string; market_symbol: string; market_symbol_type: string }[];
    const fundMap = new Map(fundMappings.map(r => [r.code, { symbol: r.market_symbol, type: r.market_symbol_type as "INDEX" | "ETF" }]));

    const etfCodes = db.prepare(
      "SELECT code FROM etf_funds WHERE is_active = 1"
    ).all() as { code: string }[];
    const etfSet = new Set(etfCodes.map(r => r.code));

    const fundCodes = fundRepo.findAllCodes();
    const symbolSet = new Map<string, SymbolItem>();

    for (const code of fundCodes) {
      let mapping: { symbol: string; type: "INDEX" | "ETF" } | null = null;
      if (fundMap.has(code)) {
        mapping = fundMap.get(code)!;
      } else if (etfSet.has(code)) {
        mapping = { symbol: code, type: "ETF" as const };
      }
      if (mapping) {
        const key = `${mapping.symbol}:${mapping.type}`;
        if (!symbolSet.has(key)) {
          symbolSet.set(key, { symbol: mapping.symbol, type: mapping.type });
        }
      }
    }

    // 也包含 etf_funds 表中尚未被覆盖的全量 ETF（funds 表中可能不包含）
    for (const etf of etfCodes) {
      if (!symbolSet.has(`${etf.code}:ETF`)) {
        symbolSet.set(`${etf.code}:ETF`, { symbol: etf.code, type: "ETF" as const });
      }
    }

    const items = Array.from(symbolSet.values());
    const details: MarketSnapshotRefreshDetail[] = [];
    let successCount = 0;
    let failedCount = 0;
    let fallbackCount = 0;

    if (getEffectiveMode() === DataMode.DEMO) {
      // Demo mode: just return from DB
      return {
        requestedCount: items.length,
        successCount: 0,
        failedCount: 0,
        fallbackCount: items.length,
        dataTimestamp: toBeijingISOString(),
        dataMode: DataMode.DEMO,
        details: items.map(i => ({
          symbol: i.symbol, type: i.type,
          status: "fallback" as const,
          source: "演示数据",
        })),
      };
    }

    // Public network mode: fetch from Python service
    try {
      const provider = getPublicProvider();
      const snapshots = await provider.getSnapshots(items);

      if (snapshots.length === 0) {
        // All failed, fallback to demo
        markFallback("无法获取公开网络数据");
        fallbackCount = items.length;
        for (const item of items) {
          details.push({ symbol: item.symbol, type: item.type, source: "公开网络", status: "failed" });
        }
      } else {
        // Update DB with fresh snapshots
        this.upsertSnapshots(snapshots);

        // 收集获取失败的 symbol，后续需要将 change_percent 置 NULL
        const failedSymbols: string[] = [];

        for (const item of items) {
          const found = snapshots.find(s => s.symbol === item.symbol);
          if (found) {
            successCount++;
            details.push({ symbol: item.symbol, type: item.type, source: "公开网络", status: "success" });
          } else {
            failedCount++;
            failedSymbols.push(item.symbol);
            details.push({
              symbol: item.symbol, type: item.type, source: "公开网络",
              status: "failed", errorMessage: "未获取到数据",
            });
          }
        }

        // 将获取失败的 symbol 在 DB 中的 change_percent 置 NULL，避免旧数据干扰涨跌统计
        if (failedSymbols.length > 0) {
          this.clearChangePercentForSymbols(failedSymbols);
        }

        // 强制将黑名单中的符号标记为"暂无行情"（即使外部数据源返回了数据）
        const noDataInScope = Array.from(NO_DATA_SYMBOLS).filter(s => items.some(i => i.symbol === s));
        if (noDataInScope.length > 0) {
          this.clearChangePercentForSymbols(noDataInScope);
        }
      }
    } catch (err: unknown) {
      markFallback((err as Error).message);
      fallbackCount = items.length;
      for (const item of items) {
        details.push({ symbol: item.symbol, type: item.type, source: "公开网络", status: "failed" });
      }
    }

    this.lastRefreshTime = toBeijingISOString();
    this.refreshCount++;

    return {
      requestedCount: items.length,
      successCount,
      failedCount,
      fallbackCount,
      dataTimestamp: toBeijingISOString(),
      dataMode: getEffectiveMode(),
      details,
    };
  }

  /**
   * 将指定 symbols 在 market_snapshots 表中的 change_percent 置为 NULL。
   * 用于数据同步时某个 ETF 获取失败的情况，避免旧涨跌幅数据干扰涨跌统计。
   */
  private clearChangePercentForSymbols(symbols: string[]): void {
    const db = getDb();
    const now = toBeijingISOString();
    const stmt = db.prepare(
      "UPDATE market_snapshots SET change_percent = NULL, data_timestamp = ?, source_name = '公开网络' WHERE symbol = ?"
    );
    const tx = db.transaction(() => {
      for (const symbol of symbols) {
        stmt.run(now, symbol);
      }
    });
    tx();
  }

  private upsertSnapshots(snapshots: MarketSnapshot[]): void {
    const db = getDb();
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO market_snapshots
        (symbol, symbol_name, symbol_type, market, change_percent, price, data_timestamp, source_name, is_mock)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const tx = db.transaction(() => {
      for (const s of snapshots) {
        stmt.run(s.symbol, s.symbolName, s.symbolType, s.market, s.changePercent, s.price,
          s.dataTimestamp, s.sourceName, s.isMock ? 1 : 0);
      }
    });
    tx();
  }

  /** 获取基金的公开数据标的映射（从数据库 market_symbol 字段） */
  private getPublicSymbolMapping(fundCode: string): { symbol: string; type: "INDEX" | "ETF" } | null {
    const db = getDb();
    const row = db.prepare(
      "SELECT market_symbol, market_symbol_type FROM funds WHERE code = ?"
    ).get(fundCode) as { market_symbol?: string; market_symbol_type?: string } | undefined;

    if (row && row.market_symbol && row.market_symbol_type) {
      return { symbol: row.market_symbol, type: row.market_symbol_type as "INDEX" | "ETF" };
    }

    // 如果不在 funds 表中，检查 etf_funds 表（全量ETF代码直接使用自身作为市场符号）
    const etfRow = db.prepare(
      "SELECT code FROM etf_funds WHERE code = ? AND is_active = 1"
    ).get(fundCode) as { code?: string } | undefined;

    if (etfRow && etfRow.code) {
      return { symbol: etfRow.code, type: "ETF" };
    }

    return null;
  }

  getLastRefreshTime(): string | null {
    return this.lastRefreshTime;
  }

  getPublicSupportedFundCount(): number {
    const fundCodes = fundRepo.findAllCodes();
    let count = 0;
    for (const code of fundCodes) {
      if (this.getPublicSymbolMapping(code)) count++;
    }
    return count;
  }
}
