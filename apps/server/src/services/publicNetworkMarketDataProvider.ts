import type { MarketSnapshot } from "@fund-explainer/shared";
import type { SymbolItem, MarketDataProvider } from "./marketDataProvider";
import { toBeijingISOString } from "../utils/time";

interface DataServiceSnapshot {
  symbol: string;
  symbol_name: string;
  symbol_type: string;
  price: number | null;
  change_percent: number | null;
  data_timestamp: string | null;
  source_name: string;
  source_description: string;
  is_delayed: boolean;
  is_mock: boolean;
  fetch_status: "ok" | "failed" | "unsupported";
  error_message: string | null;
}

const DATA_SERVICE_URL = process.env.DATA_SERVICE_URL || "http://localhost:8000";
const PUBLIC_DATA_TIMEOUT_MS = parseInt(process.env.PUBLIC_DATA_TIMEOUT_MS || "8000", 10);
const PUBLIC_DATA_FALLBACK_TO_DEMO = process.env.PUBLIC_DATA_FALLBACK_TO_DEMO !== "false";

export class PublicNetworkMarketDataProvider implements MarketDataProvider {
  private lastError: string | null = null;
  private lastSuccessAt: string | null = null;

  async getSnapshots(items: SymbolItem[]): Promise<MarketSnapshot[]> {
    if (items.length === 0) return [];

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), PUBLIC_DATA_TIMEOUT_MS);

      const resp = await fetch(`${DATA_SERVICE_URL}/v1/market/snapshots`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbols: items.map(i => ({ symbol: i.symbol, type: i.type })) }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!resp.ok) {
        throw new Error(`Data service returned ${resp.status}`);
      }

      const data = await resp.json();
      const snapshots: DataServiceSnapshot[] = data.snapshots || [];

      this.lastSuccessAt = toBeijingISOString();
      this.lastError = null;

      return snapshots
        .filter(s => s.fetch_status === "ok" && s.change_percent != null)
        .map(s => ({
          symbol: s.symbol,
          symbolName: s.symbol_name,
          symbolType: s.symbol_type,
          market: "A_SHARE" as MarketSnapshot["market"],
          changePercent: s.change_percent as number,
          price: s.price ?? 0,
          dataTimestamp: s.data_timestamp ?? toBeijingISOString(),
          sourceName: s.source_name || "公开网络数据",
          isMock: false,
        }));
    } catch (err: unknown) {
      this.lastError = (err as Error).message;
      console.warn("[PublicNetworkMarketDataProvider] fetch failed:", this.lastError);

      if (PUBLIC_DATA_FALLBACK_TO_DEMO) {
        // Fallback: return empty, caller should use demo
        return [];
      }
      throw err;
    }
  }

  getProviderStatus() {
    return {
      mode: "PUBLIC_NETWORK",
      healthy: this.lastError === null,
      lastError: this.lastError,
      lastSuccessAt: this.lastSuccessAt,
      sourceName: "公开网络数据",
      isDelayed: true,
    };
  }

  async healthCheck(): Promise<boolean> {
    try {
      const resp = await fetch(`${DATA_SERVICE_URL}/health`, {
        signal: AbortSignal.timeout(5000),
      });
      return resp.ok;
    } catch {
      return false;
    }
  }
}
