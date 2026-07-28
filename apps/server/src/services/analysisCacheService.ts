import type { AnalysisContext } from "@fund-explainer/shared";
import { createHash } from "crypto";

const cache = new Map<string, { data: string; expiresAt: number }>();
const TTL_MS = 5 * 60 * 1000; // 5分钟

export class AnalysisCacheService {
  getKey(context: AnalysisContext, modelName: string | null): string {
    const seed = {
      holdings: context.contributions.map(c => ({
        code: c.fundCode,
        amount: c.amount,
      })),
      returnAmount: context.estimatedReturnAmount,
      dataTimestamp: context.dataTimestamp,
      modelVersion: context.modelVersion,
      modelName,
    };
    return createHash("sha256").update(JSON.stringify(seed)).digest("hex");
  }

  get(key: string): string | null {
    const entry = cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      cache.delete(key);
      return null;
    }
    return entry.data;
  }

  set(key: string, data: string): void {
    cache.set(key, { data, expiresAt: Date.now() + TTL_MS });
  }
}
