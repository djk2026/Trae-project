import type { FundSearchResult, FundDetail, FundEstimate } from "@fund-explainer/shared";
import { SupportLevel, FundType, EstimateConfidence, ExplanationConfidence } from "@fund-explainer/shared";
import { FundRepository } from "../repositories/fundRepository";
import { EtfRepository } from "../repositories/etfRepository";
import { MarketSnapshotRepository } from "../repositories/marketSnapshotRepository";
import { EstimateEngine } from "./estimateEngine";

const fundRepo = new FundRepository();
const etfRepo = new EtfRepository();
const snapRepo = new MarketSnapshotRepository();
const engine = new EstimateEngine();

export class FundService {
  search(keyword: string, limit = 20): FundSearchResult[] {
    return fundRepo.search(keyword, limit);
  }

  getAll(): FundSearchResult[] {
    return fundRepo.findAll();
  }

  getDetail(code: string): FundDetail | null {
    // 1. 尝试从 funds 表（预配置基金）查找
    const fund = fundRepo.findById(code);
    if (fund) return fund;

    // 2. 未找到 → 尝试从 etf_funds 表创建合成 FundDetail
    const etf = etfRepo.findEtfByCode(code);
    if (etf) return this.createSyntheticFundDetail(etf);

    // 3. 完全未找到
    return null;
  }

  getEstimate(code: string): FundEstimate | null {
    // 1. 尝试从 funds 表（预配置基金）查找
    const fund = fundRepo.findById(code);
    if (fund) return this.estimateWithDetail(fund);

    // 2. 未找到 → 尝试从 etf_funds 表（全量ETF）查找
    const etf = etfRepo.findEtfByCode(code);
    if (etf) return this.estimateWithDetail(this.createSyntheticFundDetail(etf));

    // 3. 完全未找到
    return null;
  }

  private estimateWithDetail(fund: FundDetail): FundEstimate {
    // 收集需要的行情快照
    const symbols: string[] = [];
    if (fund.trackingIndexCode) symbols.push(fund.trackingIndexCode);
    if (fund.targetEtfCode) symbols.push(fund.targetEtfCode);
    const snapshots = snapRepo.findBySymbols(symbols);
    const snapshotMap = new Map(snapshots.map(s => [s.symbol, s]));

    const indexSnapshot = fund.trackingIndexCode ? snapshotMap.get(fund.trackingIndexCode) ?? null : null;
    const etfSnapshot = fund.targetEtfCode ? snapshotMap.get(fund.targetEtfCode) ?? null : null;

    return engine.estimate(fund, indexSnapshot, etfSnapshot);
  }

  /** 从 etf_funds 表记录创建合成的 FundDetail（用于全量ETF支撑） */
  private createSyntheticFundDetail(etf: import("../repositories/etfRepository").EtfFundRow): FundDetail {
    return {
      code: etf.code,
      name: etf.name,
      type: FundType.INDEX,
      supportLevel: SupportLevel.SUPPORTED,
      // 直接ETF持仓：ETF代码自身就是行情数据来源，用 trackingIndexCode 承载
      trackingIndexCode: etf.code,
      trackingIndexName: etf.tracking_index || etf.name,
      // targetEtfCode/targetEtfAllocation 仅用于 ETF联接基金，直接ETF不需设置
      targetEtfCode: undefined,
      targetEtfAllocation: undefined,
      cashAllocation: 0,
      market: "A_SHARE" as FundDetail["market"],
      industry: etf.industry || etf.tracking_index || "",
      sourceName: "公开行情数据",
      sourceDescription: "来自公开行情数据源，当前 ETF 价格即净值",
      trackingCoefficient: 1,
      trackingErrorAdjustment: 0,
      fxAdjustment: 0,
      customAdjustment: 0,
      targetEtfName: undefined,
      estimateConfidence: EstimateConfidence.MEDIUM,
      explanationConfidence: ExplanationConfidence.MEDIUM,
      experimentFlag: false,
      rangeMin: undefined,
      rangeMax: undefined,
      oneLiner: `${etf.name}实时行情`,
      evidence: ["数据来源：新浪财经公开行情"],
      professionalNote: "",
      limitations: "实时行情可能存在延迟，以交易所实际数据为准",
      createdAt: etf.last_updated,
      updatedAt: etf.last_updated,
    };
  }
}
