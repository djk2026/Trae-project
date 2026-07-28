import { DemoScenarioRepository } from "../repositories/demoScenarioRepository";
import type { DataStatus, DemoScenario } from "@fund-explainer/shared";
import {
  getConfiguredMode, getEffectiveMode, getFallbackReason,
  resetEffectiveMode,
  MarketSnapshotSyncService,
} from "./marketSnapshotSyncService";
import { getActiveProvider } from "./marketSnapshotSyncService";
import { DataMode } from "@fund-explainer/shared";
import { PublicNetworkMarketDataProvider } from "./publicNetworkMarketDataProvider";
import { toBeijingISOString } from "../utils/time";

export class SystemService {
  private demoRepo = new DemoScenarioRepository();
  private syncService = new MarketSnapshotSyncService();

  async getDataStatus(): Promise<DataStatus> {
    const configuredMode = getConfiguredMode();
    let effectiveMode = getEffectiveMode();
    let fallbackReason = getFallbackReason();

    // 如果当前是 DEMO_FALLBACK 但配置为 PUBLIC_NETWORK，
    // 尝试对数据服务做健康检查，若恢复则清除陈腐回退状态
    if (
      configuredMode === DataMode.PUBLIC_NETWORK &&
      effectiveMode === DataMode.DEMO_FALLBACK
    ) {
      const provider = new PublicNetworkMarketDataProvider();
      const healthy = await provider.healthCheck();
      if (healthy) {
        resetEffectiveMode();
        effectiveMode = DataMode.PUBLIC_NETWORK;
        fallbackReason = null;
      }
    }

    const isPublic = effectiveMode !== DataMode.DEMO;
    const provider = getActiveProvider();
    const ps = provider.getProviderStatus();

    return {
      dataMode: effectiveMode,
      configuredMode,
      effectiveMode,
      sourceDescription: isPublic
        ? "公开网络数据，可能存在延迟，仅用于产品原型和技术验证。"
        : "当前全部使用演示数据，不代表实时行情。",
      sourceDisclaimer: isPublic
        ? "行情来自公开网络，基金估算参数仍为Demo配置。"
        : "演示数据·仅供参考",
      demoDate: "2026-07-14",
      dataTimestamp: toBeijingISOString(),
      isMock: !isPublic,
      isDelayed: ps.isDelayed,
      hasRealDataSource: isPublic,
      publicDataEnabled: isPublic,
      dataServiceHealthy: isPublic ? true : ps.healthy,
      lastRefreshTime: this.syncService.getLastRefreshTime(),
      publicSupportedFundCount: isPublic ? this.syncService.getPublicSupportedFundCount() : 0,
      fallbackReason,
    };
  }

  getDemoScenario(): DemoScenario | null {
    return this.demoRepo.getDefault();
  }

  async refreshPublicData() {
    return this.syncService.refreshAll();
  }
}
