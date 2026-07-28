import type { FundDetail, FundSearchResult } from "@fund-explainer/shared";
import { getDb } from "../database/connection";

interface FundRow {
  id: number;
  code: string;
  name: string;
  fund_type: string;
  tracking_index_code: string | null;
  tracking_index_name: string | null;
  target_etf_code: string | null;
  target_etf_name: string | null;
  target_etf_allocation: number | null;
  cash_allocation: number | null;
  market: string;
  industry: string;
  support_level: string;
  estimate_confidence: string | null;
  explanation_confidence: string | null;
  experiment_flag: number;
  source_name: string;
  source_description: string;
  tracking_coefficient: number | null;
  tracking_error_adjustment: number | null;
  fx_adjustment: number | null;
  custom_adjustment: number | null;
  range_min: number | null;
  range_max: number | null;
  one_liner: string;
  evidence: string;
  professional_note: string;
  limitations: string;
  created_at: string;
  updated_at: string;
}

const ALL_FUND_FIELDS = `
  id, code, name, fund_type, tracking_index_code, tracking_index_name,
  target_etf_code, target_etf_name, target_etf_allocation, cash_allocation,
  market, industry, support_level,
  estimate_confidence, explanation_confidence, experiment_flag,
  source_name, source_description,
  tracking_coefficient, tracking_error_adjustment, fx_adjustment, custom_adjustment,
  range_min, range_max,
  one_liner, evidence, professional_note, limitations, created_at, updated_at
`;

function rowToFundDetail(row: FundRow): FundDetail {
  return {
    code: row.code,
    name: row.name,
    type: row.fund_type as FundDetail["type"],
    trackingIndexCode: row.tracking_index_code ?? undefined,
    trackingIndexName: row.tracking_index_name ?? undefined,
    targetEtfCode: row.target_etf_code ?? undefined,
    targetEtfName: row.target_etf_name ?? undefined,
    targetEtfAllocation: row.target_etf_allocation ?? undefined,
    cashAllocation: row.cash_allocation ?? undefined,
    market: row.market as FundDetail["market"],
    industry: row.industry,
    supportLevel: row.support_level as FundDetail["supportLevel"],
    estimateConfidence: (row.estimate_confidence as FundDetail["estimateConfidence"]) ?? undefined,
    explanationConfidence: (row.explanation_confidence as FundDetail["explanationConfidence"]) ?? undefined,
    experimentFlag: row.experiment_flag === 1,
    sourceName: row.source_name,
    sourceDescription: row.source_description,
    trackingCoefficient: row.tracking_coefficient ?? undefined,
    trackingErrorAdjustment: row.tracking_error_adjustment ?? undefined,
    fxAdjustment: row.fx_adjustment ?? undefined,
    customAdjustment: row.custom_adjustment ?? undefined,
    rangeMin: row.range_min ?? undefined,
    rangeMax: row.range_max ?? undefined,
    oneLiner: row.one_liner,
    evidence: JSON.parse(row.evidence || "[]"),
    professionalNote: row.professional_note,
    limitations: row.limitations,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class FundRepository {
  search(keyword: string, limit = 20): FundSearchResult[] {
    const db = getDb();
    const safeKeyword = keyword.trim();

    if (!safeKeyword) {
      // 无关键词时返回热门ETF推荐（从 etf_funds 表获取，替代原来硬编码的 DEMO 代码）
      const rows = db.prepare(`
        SELECT code, name, 'ETF' as fund_type, null as tracking_index_code, tracking_index as tracking_index_name,
               '' as industry, 'SUPPORTED' as support_level, 'MEDIUM' as estimate_confidence, 'MEDIUM' as explanation_confidence,
               0 as experiment_flag
        FROM etf_funds WHERE is_active = 1
        LIMIT ?
      `).all(limit) as Array<Record<string, unknown>>;
      return rows.map(mapSearchRow);
    }

    const like = `%${safeKeyword}%`;
    const fundRows = db.prepare(`
      SELECT code, name, fund_type, tracking_index_code, tracking_index_name,
             industry, support_level, estimate_confidence, explanation_confidence,
             experiment_flag
      FROM funds
      WHERE code LIKE ? OR name LIKE ? OR tracking_index_name LIKE ? OR industry LIKE ?
      LIMIT ?
    `).all(like, like, like, like, limit) as Array<Record<string, unknown>>;

    // 同时搜索 etf_funds 表（1591只ETF），合并去重
    const etfRows = db.prepare(`
      SELECT code, name, 'ETF' as fund_type, null as tracking_index_code, tracking_index as tracking_index_name,
             '' as industry, 'SUPPORTED' as support_level, 'MEDIUM' as estimate_confidence, 'MEDIUM' as explanation_confidence,
             0 as experiment_flag
      FROM etf_funds
      WHERE is_active = 1 AND (code LIKE ? OR name LIKE ?)
      LIMIT ?
    `).all(like, like, limit) as Array<Record<string, unknown>>;

    const allRows = [...fundRows, ...etfRows];
    // 按 code 去重（funds 表优先）
    const seen = new Set<string>();
    const deduped: Array<Record<string, unknown>> = [];
    for (const r of allRows) {
      const c = r.code as string;
      if (!seen.has(c)) {
        seen.add(c);
        deduped.push(r);
      }
    }
    return deduped.slice(0, limit).map(mapSearchRow);
  }

  findById(code: string): FundDetail | null {
    const db = getDb();
    const row = db.prepare(`
      SELECT ${ALL_FUND_FIELDS}
      FROM funds WHERE code = ?
    `).get(code) as FundRow | undefined;

    if (!row) return null;
    return rowToFundDetail(row);
  }

  findAllCodes(): string[] {
    const db = getDb();
    const fundCodes = db.prepare("SELECT code FROM funds").all() as { code: string }[];
    // 也包含 ETF 代码，使模拟收益支持全量 ETF
    const etfCodes = db.prepare("SELECT code FROM etf_funds WHERE is_active = 1").all() as { code: string }[];
    const codes = new Set([...fundCodes.map(r => r.code), ...etfCodes.map(r => r.code)]);
    return Array.from(codes);
  }

  findAll(): FundSearchResult[] {
    const db = getDb();
    const rows = db.prepare(`
      SELECT code, name, fund_type, tracking_index_code, tracking_index_name,
             industry, support_level, estimate_confidence, explanation_confidence,
             experiment_flag
      FROM funds ORDER BY code
    `).all() as Array<Record<string, unknown>>;
    return rows.map(mapSearchRow);
  }
}

function mapSearchRow(row: Record<string, unknown>): FundSearchResult {
  return {
    code: row.code as string,
    name: row.name as string,
    type: row.fund_type as FundSearchResult["type"],
    trackingIndexCode: (row.tracking_index_code as string) ?? undefined,
    trackingIndexName: (row.tracking_index_name as string) ?? undefined,
    industry: row.industry as string,
    supportLevel: row.support_level as FundSearchResult["supportLevel"],
    estimateConfidence: (row.estimate_confidence as FundSearchResult["estimateConfidence"]) ?? undefined,
    explanationConfidence: (row.explanation_confidence as FundSearchResult["explanationConfidence"]) ?? undefined,
    experimentFlag: (row.experiment_flag as number) === 1,
  };
}
