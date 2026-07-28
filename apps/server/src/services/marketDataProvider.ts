import type { MarketSnapshot, Market } from "@fund-explainer/shared";

export interface SymbolItem {
  symbol: string;
  type: "INDEX" | "ETF";
}

export interface MarketDataProvider {
  getSnapshots(items: SymbolItem[]): Promise<MarketSnapshot[]>;
  getProviderStatus(): {
    mode: string;
    healthy: boolean;
    lastError: string | null;
    lastSuccessAt: string | null;
    sourceName: string;
    isDelayed: boolean;
  };
}
