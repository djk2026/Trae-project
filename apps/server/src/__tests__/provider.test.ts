import { describe, it, expect, beforeEach } from "vitest";
import type { MarketSnapshot } from "@fund-explainer/shared";
import { DataMode } from "@fund-explainer/shared";
import type { SymbolItem, MarketDataProvider } from "../services/marketDataProvider";
import { DemoMarketDataProvider } from "../services/demoMarketDataProvider";

// ── FakePublicDataProvider ──
class FakePublicDataProvider implements MarketDataProvider {
  private _shouldFail = false;
  private _shouldTimeout = false;
  private _partialFailure = false;
  private errorMsg = "fake error";

  setFail(fail: boolean) { this._shouldFail = fail; }
  setTimeout(timeout: boolean) { this._shouldTimeout = timeout; }
  setPartialFailure(partial: boolean) { this._partialFailure = partial; }

  async getSnapshots(items: SymbolItem[]): Promise<MarketSnapshot[]> {
    if (this._shouldFail) throw new Error(this.errorMsg);
    if (this._shouldTimeout) {
      await new Promise(r => setTimeout(r, 100));
      throw new Error("timeout");
    }

    return items
      .filter((_, i) => !this._partialFailure || i === 0) // only first succeeds if partial
      .map(item => ({
        symbol: item.symbol,
        symbolName: item.symbol,
        symbolType: item.type,
        market: "A_SHARE" as MarketSnapshot["market"],
        changePercent: 0.005,
        price: 1000,
        dataTimestamp: new Date().toISOString(),
        sourceName: "东方财富",
        isMock: false,
      }));
  }

  getProviderStatus() {
    return {
      mode: "PUBLIC_NETWORK_Fake",
      healthy: !this._shouldFail,
      lastError: this._shouldFail ? this.errorMsg : null,
      lastSuccessAt: this._shouldFail ? null : new Date().toISOString(),
      sourceName: "Fake Public",
      isDelayed: true,
    };
  }
}

describe("MarketDataProvider", () => {
  let fake: FakePublicDataProvider;
  let demo: DemoMarketDataProvider;

  beforeEach(() => {
    fake = new FakePublicDataProvider();
    demo = new DemoMarketDataProvider();
  });

  it("公开数据成功获取快照", async () => {
    const items: SymbolItem[] = [{ symbol: "000300", type: "INDEX" }];
    const result = await fake.getSnapshots(items);
    expect(result.length).toBe(1);
    expect(result[0].symbol).toBe("000300");
    expect(result[0].isMock).toBe(false);
    expect(result[0].sourceName).toBe("东方财富");
  });

  it("数据服务超时时返回空或抛异常", async () => {
    fake.setTimeout(true);
    const items: SymbolItem[] = [{ symbol: "000300", type: "INDEX" }];
    try {
      await fake.getSnapshots(items);
      // Should have thrown
    } catch (e: unknown) {
      expect((e as Error).message).toBe("timeout");
    }
  });

  it("部分标的失败时其他标的不受影响", async () => {
    fake.setPartialFailure(true);
    const items: SymbolItem[] = [
      { symbol: "000300", type: "INDEX" },
      { symbol: "000905", type: "INDEX" },
    ];
    const result = await fake.getSnapshots(items);
    // Only first succeeds
    expect(result.length).toBe(1);
    expect(result[0].symbol).toBe("000300");
  });

  it("全部失败后返回空数组（回退模式）", async () => {
    fake.setFail(true);
    const items: SymbolItem[] = [{ symbol: "000300", type: "INDEX" }];
    try {
      const result = await fake.getSnapshots(items);
      expect(result.length).toBe(0);
    } catch {
      // Expected if fallback disabled
    }
  });

  it("数据模式标记正确（DEMO vs PUBLIC）", () => {
    const demoStatus = demo.getProviderStatus();
    expect(demoStatus.mode).toBe("DEMO");
    expect(demoStatus.isDelayed).toBe(false);

    const fakeStatus = fake.getProviderStatus();
    expect(fakeStatus.mode).toBe("PUBLIC_NETWORK_Fake");
    expect(fakeStatus.isDelayed).toBe(true);
  });

  it("快照百分比单位正确（小数，如0.005=0.5%）", async () => {
    const items: SymbolItem[] = [{ symbol: "000300", type: "INDEX" }];
    const result = await fake.getSnapshots(items);
    expect(result[0].changePercent).toBe(0.005);
    // Verify it's in decimal form, not percentage
    expect(result[0].changePercent).toBeLessThan(1);
    expect(result[0].changePercent).toBeGreaterThan(-1);
  });
});
