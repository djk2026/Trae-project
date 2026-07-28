import type { MarketSnapshot } from "@fund-explainer/shared";
import { FreshnessStatus } from "@fund-explainer/shared";

/** Demo 模式默认过期阈值：24小时（86400000ms） */
const DEFAULT_FRESHNESS_THRESHOLD_MS = 24 * 60 * 60 * 1000;

export class MarketDataFreshnessService {
  private thresholdMs: number;

  constructor(thresholdMs?: number) {
    this.thresholdMs = thresholdMs ?? DEFAULT_FRESHNESS_THRESHOLD_MS;
  }

  check(snapshot: MarketSnapshot | null): FreshnessStatus {
    if (!snapshot) return FreshnessStatus.MISSING;

    const snapshotTime = new Date(snapshot.dataTimestamp).getTime();
    if (isNaN(snapshotTime)) return FreshnessStatus.MISSING;

    const now = Date.now();
    if (now - snapshotTime > this.thresholdMs) return FreshnessStatus.STALE;

    return FreshnessStatus.FRESH;
  }
}
