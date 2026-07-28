import type { MarketSnapshot, Market } from "@fund-explainer/shared";
import type { SymbolItem, MarketDataProvider } from "./marketDataProvider";
import { MarketSnapshotRepository } from "../repositories/marketSnapshotRepository";
import { toBeijingISOString } from "../utils/time";

const snapRepo = new MarketSnapshotRepository();

export class DemoMarketDataProvider implements MarketDataProvider {
  getSnapshots(items: SymbolItem[]): Promise<MarketSnapshot[]> {
    const symbols = items.map(i => i.symbol);
    return Promise.resolve(snapRepo.findBySymbols(symbols));
  }

  getProviderStatus() {
    return {
      mode: "DEMO",
      healthy: true,
      lastError: null,
      lastSuccessAt: toBeijingISOString(),
      sourceName: "演示数据",
      isDelayed: false,
    };
  }
}
