import type { EtfListResponse, HistoricalDataResponse, QualityCheckResponse } from "@fund-explainer/shared";
import { EtfRepository } from "../repositories/etfRepository";

const DATA_SERVICE_URL = process.env.DATA_SERVICE_URL || "http://localhost:8000";
const logger = console;

const repo = new EtfRepository();

export class EtfSyncService {
  /**
   * Sync the full ETF list from the Python data service.
   * Fetches the curated ETF list and persists it to the local DB.
   */
  async syncEtfList(): Promise<{ total: number; added: number; cleaned: number }> {
    try {
      const resp = await fetch(`${DATA_SERVICE_URL}/v1/market/etf-list?limit=3000`, {
        signal: AbortSignal.timeout(60000),
      });
      if (!resp.ok) throw new Error(`Data service returned ${resp.status}`);

      const result = await resp.json() as { total: number; etfs: Array<Record<string, unknown>> };
      let added = 0;
      const activeCodes: string[] = [];
      for (const etf of result.etfs) {
        const code = (etf.code ?? etf.Code) as string;
        const name = (etf.name ?? etf.Name) as string;
        const exchange = (etf.exchange ?? etf.Exchange ?? "") as string;
        const trackingIndex = (etf.trackingIndex ?? etf.tracking ?? etf.TrackingIndex ?? "") as string;
        const industry = (etf.industry ?? etf.Industry ?? "") as string;
        const fundType = (etf.fundType ?? etf.fund_type ?? etf.FundType ?? "ETF") as string;
        repo.upsertEtf(code, name, exchange, trackingIndex, fundType, industry);
        activeCodes.push(code);
        added++;
      }

      // 清理不再存在于最新列表中的旧记录（如被排除的 519xxx 非ETF基金）
      repo.deactivateStaleEtfs(activeCodes);
      const inactiveCount = repo.findAllEtfCodes().length - activeCodes.length;

      logger.info(`ETF list synced: ${added} active, ${result.etfs.length - added} stale deactivated`);
      return { total: result.total, added, cleaned: Math.max(0, inactiveCount) };
    } catch (err) {
      logger.warn(`Failed to sync ETF list: ${(err as Error).message}`);
      return { total: 0, added: 0, cleaned: 0 };
    }
  }

  /**
   * Fetch historical data for a specific ETF from the Python service.
   */
  async fetchHistoricalData(code: string, days = 30): Promise<HistoricalDataResponse | null> {
    try {
      const resp = await fetch(
        `${DATA_SERVICE_URL}/v1/market/historical/${code}?days=${days}`,
        { signal: AbortSignal.timeout(15000) }
      );
      if (!resp.ok) return null;

      const raw: Record<string, unknown> = await resp.json();
      const data: HistoricalDataResponse = {
        fundCode: (raw.fund_code as string) || (raw.fundCode as string) || code,
        fundName: (raw.fund_name as string) || (raw.fundName as string) || "",
        days: (raw.days as number) || days,
        data: (raw.data as HistoricalDataResponse["data"]) || [],
        source: (raw.source as string) || "",
        fetchStatus: (raw.fetch_status as string) || (raw.fetchStatus as string) || "failed",
        errorMessage: (raw.error_message as string) || (raw.errorMessage as string) || null,
      };
      if (data.fetchStatus === "ok" && data.data.length > 0) {
        // Persist to local DB (map snake_case change_percent -> changePercent)
        for (const point of data.data) {
          const cp = (point as Record<string, unknown>).change_percent as number | null | undefined;
          repo.upsertHistoricalData(
            code, point.date, point.open, point.high, point.low,
            point.close, point.volume, point.amount,
            cp ?? point.changePercent
          );
        }
      }
      return data;
    } catch (err) {
      logger.warn(`Failed to fetch historical data for ${code}: ${(err as Error).message}`);
      return null;
    }
  }

  /**
   * Search ETFs locally by keyword.
   */
  searchEtf(keyword: string, limit = 30) {
    const results = repo.searchEtf(keyword, limit);
    return results.map(r => ({
      code: r.code,
      name: r.name,
      exchange: r.exchange,
      trackingIndex: r.tracking_index,
      industry: r.industry || "",
      fundType: r.fund_type || "ETF",
    }));
  }

  /**
   * Get ETF detail by code.
   */
  getEtfByCode(code: string) {
    const etf = repo.findEtfByCode(code);
    if (!etf) return null;
    return {
      code: etf.code,
      name: etf.name,
      exchange: etf.exchange,
      trackingIndex: etf.tracking_index,
      industry: etf.industry || "",
      fundType: etf.fund_type || "ETF",
    };
  }

  /**
   * Get local historical data for a fund.
   */
  getLocalHistoricalData(code: string, days = 30) {
    return repo.getHistoricalData(code, days);
  }
}

/** Singleton */
export const etfSyncService = new EtfSyncService();
