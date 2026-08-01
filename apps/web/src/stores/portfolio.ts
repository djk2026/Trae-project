/**
 * 持仓 Store
 * 管理持仓状态、模式、搜索历史，后端组合计算与分析结果
 */
import { defineStore } from "pinia";
import { ref, computed } from "vue";
import type {
  Holding,
  PortfolioCalculationResult,
  PortfolioInterpretation,
  AnalysisResult,
  DataStatus,
  MarketSnapshotRefreshResponse,
  AiProviderConfig,
} from "@fund-explainer/shared";
import { HoldingMode, DataMode } from "@fund-explainer/shared";
import { getStorage, setStorage, removeStorage } from "./storage";
import { generateInterpretation } from "../services/interpreter";
import { apiClient } from "../api/client";

/** 扩展持仓数据类型（用于 holding-detail 页面编辑） */
export interface ExtendedHoldingData {
  confirmedAmount: number;
  shares?: number;
  netInvestment?: number;
  averageCost?: number;
  firstBuyDate?: string;
  note?: string;
  groupName?: string;
}

const STORAGE_KEY_HOLDINGS = "holdings";
const STORAGE_KEY_MODE = "holding_mode";
const STORAGE_KEY_HAS_VISITED = "has_visited";
const STORAGE_KEY_RECENT_SEARCHES = "recent_searches";
const STORAGE_KEY_EXTENDED_HOLDINGS = "extended_holdings";

export const usePortfolioStore = defineStore("portfolio", () => {
  const holdings = ref<Holding[]>(getStorage(STORAGE_KEY_HOLDINGS, []));
  const mode = ref<HoldingMode>(
    getStorage(STORAGE_KEY_MODE, HoldingMode.SIMULATION)
  );
  const hasVisited = ref(getStorage(STORAGE_KEY_HAS_VISITED, false));
  const recentSearches = ref<string[]>(
    getStorage(STORAGE_KEY_RECENT_SEARCHES, [])
  );
  const isLoading = ref(false);
  const loadError = ref<string | null>(null);
  const portfolioResult = ref<PortfolioCalculationResult | null>(null);
  const fundNames = ref<Record<string, string>>({});
  const extendedHoldings = ref<Record<string, ExtendedHoldingData>>(
    getStorage(STORAGE_KEY_EXTENDED_HOLDINGS, {})
  );

  // 分析结果（来自后端 /api/analysis/portfolio）
  const analysisResult = ref<AnalysisResult | null>(null);
  const isAnalysisLoading = ref(false);
  const thinkingText = ref<string>("");

  // 数据状态（来自后端 /api/system/data-status）
  const dataStatus = ref<DataStatus | null>(null);
  const isDataStatusLoading = ref(false);

  const holdingCount = computed(() => holdings.value.length);
  const isSimulation = computed(() => mode.value === HoldingMode.SIMULATION);
  const isReal = computed(() => mode.value === HoldingMode.REAL);
  const hasResult = computed(() => portfolioResult.value !== null);

  // 规则解读（基于组合计算结果，作为兜底）
  const ruleInterpretation = computed<PortfolioInterpretation>(() =>
    generateInterpretation(portfolioResult.value)
  );

  // 持仓签名：用于检测组合结果是否真正变化，避免重复 AI 分析
  let lastAnalysisSignature = "";
  function computeSignature(result: PortfolioCalculationResult): string {
    const round3 = (n: number) => Math.round(n * 1000) / 1000;
    const codes = result.contributions
      .map(c => `${c.fundCode}:${c.amount}:${round3(c.estimatedReturn)}`)
      .sort()
      .join(",");
    return `${result.totalAmount}:${round3(result.estimatedReturnAmount)}:${codes}`;
  }

  function persistHoldings() {
    setStorage(STORAGE_KEY_HOLDINGS, holdings.value);
  }

  function persistMode() {
    setStorage(STORAGE_KEY_MODE, mode.value);
  }

  function persistExtendedHoldings() {
    setStorage(STORAGE_KEY_EXTENDED_HOLDINGS, extendedHoldings.value);
  }

  // ──────── 数据模式标签 ────────

  const dataModeLabel = computed<string>(() => {
    if (!dataStatus.value) return "演示模式";
    switch (dataStatus.value.effectiveMode) {
      case DataMode.PUBLIC_NETWORK:
        return "公开网络数据";
      case DataMode.DEMO_FALLBACK:
        return "演示数据（回退）";
      case DataMode.DEMO:
      default:
        return "演示模式";
    }
  });

  const dataSourceText = computed<string>(() => {
    if (!dataStatus.value) return "演示数据·仅供参考";
    return dataStatus.value.sourceDescription || dataStatus.value.sourceDisclaimer || "演示数据·仅供参考";
  });

  // ──────── API 操作 ────────

  async function refreshPublicData(): Promise<MarketSnapshotRefreshResponse | null> {
    try {
      const res = await apiClient.refreshPublicData();
      if (res.success) {
        // 刷新完后更新数据状态
        await fetchDataStatus();
        return res.data;
      }
    } catch (err) {
      console.warn("[refreshPublicData]", (err as Error).message);
    }
    return null;
  }

  async function fetchPortfolioCalculation(forceAnalysis = false): Promise<void> {
    if (holdings.value.length === 0) {
      portfolioResult.value = null;
      analysisResult.value = null;
      thinkingText.value = "";
      loadError.value = null;
      return;
    }

    isLoading.value = true;
    loadError.value = null;

    try {
      const res = await apiClient.calculatePortfolio({
        mode: mode.value,
        holdings: holdings.value.map((h) => ({
          fundCode: h.fundCode,
          amount: h.amount,
          firstBuyDate: extendedHoldings.value[h.fundCode]?.firstBuyDate,
        })),
      });

      if (res.success) {
        portfolioResult.value = res.data;
        for (const c of res.data.contributions) {
          fundNames.value[c.fundCode] = c.fundName;
        }
        const sig = computeSignature(res.data);
        if (forceAnalysis || sig !== lastAnalysisSignature || !analysisResult.value) {
          lastAnalysisSignature = sig;
          fetchAnalysis(forceAnalysis);
        }
      } else {
        loadError.value = res.message || "计算失败";
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "网络请求失败";
      if (msg.includes("request:fail") || msg.includes("Network")) {
        loadError.value = "无法连接后端服务，请检查后端是否已启动。";
      } else {
        loadError.value = msg;
      }
    } finally {
      isLoading.value = false;
    }
  }

  async function fetchDataStatus(): Promise<void> {
    isDataStatusLoading.value = true;
    try {
      const res = await apiClient.getDataStatus();
      if (res.success) {
        dataStatus.value = res.data;
      }
    } catch {
      // 数据状态获取失败不影响主流程
    } finally {
      isDataStatusLoading.value = false;
    }
  }

  async function restoreDemoScenario(): Promise<void> {
    try {
      const res = await apiClient.resetDemoScenario();
      if (res.success && res.data) {
        holdings.value = res.data.holdings.map((h) => ({
          fundCode: h.fundCode,
          amount: h.amount,
          mode: mode.value,
        }));
        persistHoldings();
        // 重建基金名缓存
        fundNames.value = {};
        await fetchPortfolioCalculation();
      }
    } catch {
      uni.showToast({ title: "恢复失败", icon: "none", duration: 1500 });
    }
  }

  async function fetchAnalysis(bypassCache = false): Promise<void> {
    if (holdings.value.length === 0) return;

    isAnalysisLoading.value = true;
    try {
      // 读取用户自定义 AI 配置
      const aiConfig = getStorage<AiProviderConfig>("ai_provider_config", {
        enabled: false,
        provider: "deepseek",
        apiKey: "",
        baseUrl: "",
        model: "",
      });

      const requestBody: any = {
        mode: mode.value,
        holdings: holdings.value.map((h) => ({
          fundCode: h.fundCode,
          amount: h.amount,
        })),
        bypassCache,
      };

      // 仅在用户启用 AI 且配置完整时才发送
      if (aiConfig.enabled && aiConfig.apiKey && aiConfig.baseUrl && aiConfig.model) {
        requestBody.aiConfig = aiConfig;
      }

      const res = await apiClient.analyzePortfolio(requestBody);
      if (res.success) {
        analysisResult.value = res.data;
      }
    } catch {
      // AI/分析失败不阻塞，保持旧结果
    } finally {
      isAnalysisLoading.value = false;
    }
  }

  // ──────── 本地操作 ────────

  function setMode(newMode: HoldingMode) {
    mode.value = newMode;
    persistMode();
  }

  function setHasVisited() {
    hasVisited.value = true;
    setStorage(STORAGE_KEY_HAS_VISITED, true);
  }

  function addHolding(
    fundCode: string,
    amount: number,
    fundName: string,
    holdingMode: HoldingMode
  ) {
    fundNames.value[fundCode] = fundName;
    const existing = holdings.value.find(
      (h) => h.fundCode === fundCode && h.mode === holdingMode
    );
    if (existing) {
      existing.amount = amount;
    } else {
      holdings.value.push({ fundCode, amount, mode: holdingMode });
    }
    persistHoldings();
  }

  function removeHolding(fundCode: string) {
    holdings.value = holdings.value.filter((h) => h.fundCode !== fundCode);
    delete extendedHoldings.value[fundCode];
    persistHoldings();
    persistExtendedHoldings();
  }

  /** 原子替换持仓：先删除旧条目再添加新条目，只触发一次持久化 */
  function replaceHolding(
    fundCode: string,
    amount: number,
    fundName: string,
    holdingMode: HoldingMode
  ) {
    fundNames.value[fundCode] = fundName;
    holdings.value = holdings.value.filter(
      (h) => !(h.fundCode === fundCode && h.mode === holdingMode)
    );
    holdings.value.push({ fundCode, amount, mode: holdingMode });
    persistHoldings();
  }

  function updateAmount(index: number, amount: number) {
    if (index >= 0 && index < holdings.value.length) {
      holdings.value[index].amount = amount;
      persistHoldings();
    }
  }

  function clearHoldings() {
    holdings.value = [];
    portfolioResult.value = null;
    analysisResult.value = null;
    thinkingText.value = "";
    loadError.value = null;
    extendedHoldings.value = {};
    persistHoldings();
    persistExtendedHoldings();
  }

  function moveHolding(fromIndex: number, toIndex: number) {
    if (
      fromIndex < 0 ||
      fromIndex >= holdings.value.length ||
      toIndex < 0 ||
      toIndex >= holdings.value.length
    )
      return;
    const item = holdings.value.splice(fromIndex, 1)[0];
    holdings.value.splice(toIndex, 0, item);
    persistHoldings();
  }

  function addRecentSearch(query: string) {
    if (!query.trim()) return;
    const filtered = recentSearches.value.filter((s) => s !== query);
    filtered.unshift(query);
    recentSearches.value = filtered.slice(0, 10);
    setStorage(STORAGE_KEY_RECENT_SEARCHES, recentSearches.value);
  }

  function clearRecentSearches() {
    recentSearches.value = [];
    removeStorage(STORAGE_KEY_RECENT_SEARCHES);
  }

  function updateExtendedHolding(fundCode: string, data: ExtendedHoldingData) {
    extendedHoldings.value[fundCode] = data;
    persistExtendedHoldings();
  }

  function getExtendedHolding(fundCode: string): ExtendedHoldingData | null {
    return extendedHoldings.value[fundCode] ?? null;
  }

  return {
    holdings,
    mode,
    hasVisited,
    recentSearches,
    isLoading,
    loadError,
    portfolioResult,
    fundNames,
    analysisResult,
    isAnalysisLoading,
    thinkingText,
    holdingCount,
    isSimulation,
    isReal,
    hasResult,
    ruleInterpretation,
    setMode,
    setHasVisited,
    addHolding,
    removeHolding,
    replaceHolding,
    updateAmount,
    clearHoldings,
    moveHolding,
    addRecentSearch,
    clearRecentSearches,
    updateExtendedHolding,
    getExtendedHolding,
    extendedHoldings,
    fetchPortfolioCalculation,
    fetchAnalysis,
    fetchDataStatus,
    restoreDemoScenario,
    dataStatus,
    isDataStatusLoading,
    dataModeLabel,
    dataSourceText,
    refreshPublicData,
  };
});
