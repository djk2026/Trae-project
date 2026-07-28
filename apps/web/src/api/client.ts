/**
 * 统一 API 请求模块
 * 所有前端请求通过此模块发送，不允许在页面中直接使用 fetch 或请求地址
 */

import type {
  ApiResponse,
  FundSearchResult,
  FundDetail,
  FundEstimate,
  DataStatus,
  DemoScenario,
  PortfolioCalculationRequest,
  PortfolioCalculationResult,
  HealthStatus,
  AnalysisRequest,
  AnalysisResult,
  MarketSnapshotRefreshResponse,
  EtfListResponse,
  RecommendedEtfResponse,
  HistoricalDataResponse,
  QualityCheckResponse,
  MarketTemperature,
  HoldingEntry,
  HoldingRecord,
  AddHoldingRecordRequest,
  HistoryResponse,
  AiProviderConfig,
} from "@fund-explainer/shared";

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;

    return new Promise<T>((resolve, reject) => {
      uni.request({
        url,
        method: (options.method ?? "GET") as
          | "GET"
          | "POST"
          | "PUT"
          | "DELETE"
          | "OPTIONS"
          | "HEAD"
          | "TRACE"
          | "CONNECT",
        header: {
          "Content-Type": "application/json",
          ...(options.headers as Record<string, string>),
        },
        data: options.body ? JSON.parse(options.body as string) : undefined,
        timeout: 60000,
        success: (res) => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(res.data as T);
          } else {
            reject(
              new Error(
                `Request failed: ${res.statusCode} ${JSON.stringify(res.data)}`
              )
            );
          }
        },
        fail: (err) => {
          reject(new Error(err.errMsg || "Network error"));
        },
      });
    });
  }

  async get<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: "GET" });
  }

  async post<T>(endpoint: string, data?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async delete<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: "DELETE" });
  }

  // ──────── 系统接口 ────────

  /** 健康检查 */
  async getHealth(): Promise<ApiResponse<HealthStatus>> {
    return this.get<ApiResponse<HealthStatus>>("/api/health");
  }

  /** 获取数据状态 */
  async getDataStatus(): Promise<ApiResponse<DataStatus>> {
    return this.get<ApiResponse<DataStatus>>("/api/system/data-status");
  }

  /** 获取演示场景 */
  async getDemoScenario(): Promise<ApiResponse<DemoScenario | null>> {
    return this.get<ApiResponse<DemoScenario | null>>(
      "/api/system/demo-scenario"
    );
  }

  // ──────── 基金接口 ────────

  /** 搜索基金 */
  async searchFunds(
    keyword: string
  ): Promise<ApiResponse<FundSearchResult[]>> {
    const encoded = encodeURIComponent(keyword);
    return this.get<ApiResponse<FundSearchResult[]>>(
      `/api/funds/search?keyword=${encoded}`
    );
  }

  /** 获取基金详情 */
  async getFundDetail(code: string): Promise<ApiResponse<FundDetail>> {
    return this.get<ApiResponse<FundDetail>>(`/api/funds/${encodeURIComponent(code)}`);
  }

  /** 获取全部基金（用于模拟设置） */
  async getAllFunds(): Promise<ApiResponse<FundSearchResult[]>> {
    return this.get<ApiResponse<FundSearchResult[]>>("/api/funds/all");
  }

  /** 获取基金估算 */
  async getFundEstimate(code: string): Promise<ApiResponse<FundEstimate>> {
    return this.get<ApiResponse<FundEstimate>>(
      `/api/funds/${encodeURIComponent(code)}/estimate`
    );
  }

  // ──────── 组合接口 ────────

  /** 计算组合收益 */
  async calculatePortfolio(
    request: PortfolioCalculationRequest
  ): Promise<ApiResponse<PortfolioCalculationResult>> {
    return this.post<ApiResponse<PortfolioCalculationResult>>(
      "/api/portfolio/calculate",
      request
    );
  }

  /** 恢复默认演示组合 */
  async resetDemoScenario(): Promise<ApiResponse<DemoScenario | null>> {
    return this.post<ApiResponse<DemoScenario | null>>(
      "/api/system/demo-scenario/reset"
    );
  }

  // ──────── 公开数据 ────────

  /** 刷新公开市场数据 */
  async refreshPublicData(): Promise<ApiResponse<MarketSnapshotRefreshResponse>> {
    return this.post<ApiResponse<MarketSnapshotRefreshResponse>>(
      "/api/system/public-data/refresh"
    );
  }

  // ──────── 分析接口 ────────

  /** 获取持仓解读 */
  async analyzePortfolio(
    request: AnalysisRequest & { bypassCache?: boolean; aiConfig?: AiProviderConfig },
  ): Promise<ApiResponse<AnalysisResult>> {
    return this.post<ApiResponse<AnalysisResult>>(
      "/api/analysis/portfolio",
      request
    );
  }

  // ──────── ETF全量列表接口 ────────

  /** 搜索/获取ETF列表 */
  async getEtfList(keyword?: string, limit = 200): Promise<ApiResponse<EtfListResponse>> {
    const params = new URLSearchParams();
    if (keyword) params.set("keyword", keyword);
    params.set("limit", String(limit));
    return this.get<ApiResponse<EtfListResponse>>(`/api/etf/list?${params.toString()}`);
  }

  /** 获取推荐ETF列表（新手引导） */
  async getRecommendedEtfs(): Promise<ApiResponse<RecommendedEtfResponse>> {
    return this.get<ApiResponse<RecommendedEtfResponse>>("/api/etf/recommended");
  }

  /** 同步ETF列表 */
  async syncEtfList(): Promise<ApiResponse<{ total: number; added: number }>> {
    return this.post<ApiResponse<{ total: number; added: number }>>("/api/etf/sync");
  }

  /** 获取ETF历史数据 */
  async getEtfHistoricalData(code: string, days = 30): Promise<ApiResponse<HistoricalDataResponse>> {
    return this.get<ApiResponse<HistoricalDataResponse>>(
      `/api/etf/historical/${encodeURIComponent(code)}?days=${days}`
    );
  }

  /** 获取数据质量日志 */
  async getQualityLogs(limit = 50): Promise<ApiResponse<unknown[]>> {
    return this.get<ApiResponse<unknown[]>>(`/api/etf/quality-logs?limit=${limit}`);
  }

  // ──────── 知识卡片接口 ────────

  /** 获取所有知识概念摘要 */
  async getConceptSummaries(): Promise<ApiResponse<{ conceptName: string; definition: string; relatedConcepts: string[] }[]>> {
    return this.get<ApiResponse<{ conceptName: string; definition: string; relatedConcepts: string[] }[]>>("/api/knowledge/concepts");
  }

  /** 按名称获取单个概念 */
  async getConceptByName(name: string): Promise<ApiResponse<{ conceptName: string; definition: string; relatedConcepts: string[]; matchKeywords: string[] }>> {
    return this.get<ApiResponse<{ conceptName: string; definition: string; relatedConcepts: string[]; matchKeywords: string[] }>>(
      `/api/knowledge/concepts/${encodeURIComponent(name)}`
    );
  }

  // ──────── 新闻接口 ────────

  /** 获取最近财经新闻（按基金名+跟踪指数+行业加权过滤） */
  async getRecentNews(fundName?: string, trackingIndex?: string, industry?: string): Promise<ApiResponse<{ fundName: string; trackingIndex: string; industry: string; items: { title: string; intro?: string; time?: string; source?: string }[] }>> {
    const params: string[] = [];
    if (fundName) params.push(`fundName=${encodeURIComponent(fundName)}`);
    if (trackingIndex) params.push(`trackingIndex=${encodeURIComponent(trackingIndex)}`);
    if (industry) params.push(`industry=${encodeURIComponent(industry)}`);
    const query = params.length > 0 ? `?${params.join("&")}` : "";
    return this.get<ApiResponse<{ fundName: string; trackingIndex: string; industry: string; items: { title: string; intro?: string; time?: string; source?: string }[] }>>(`/api/news/recent${query}`);
  }

  // ──────── 市场温度 ────────

  /** 获取市场温度（含涨跌家数比和持仓收益） */
  async getMarketTemperature(holdings?: { fundCode: string; amount: number; firstBuyDate?: string }[]): Promise<ApiResponse<MarketTemperature>> {
    const params = holdings && holdings.length > 0
      ? `?holdings=${encodeURIComponent(JSON.stringify(holdings))}`
      : "";
    return this.get<ApiResponse<MarketTemperature>>(`/api/market/temperature${params}`);
  }

  /** 获取涨跌明细（按类别） */
  async getBreadthDetail(category: "up" | "down" | "flat"): Promise<ApiResponse<{ symbol: string; symbolName: string; changePercent: number | null }[]>> {
    return this.get(`/api/market/breadth-detail?category=${category}`);
  }

  // ──────── 历史回顾 ────────

  /** 记录持仓入场（V1 兼容） */
  async recordHoldingEntry(entry: HoldingEntry): Promise<ApiResponse<null>> {
    return this.post<ApiResponse<null>>("/api/holdings/history/record", entry);
  }

  /** 记录一笔操作（买入或赎回） */
  async recordHoldingOperation(data: AddHoldingRecordRequest): Promise<ApiResponse<null>> {
    return this.post<ApiResponse<null>>("/api/holdings/record", data);
  }

  /** 清除某基金的所有加仓/赎回操作记录 */
  async clearHoldingRecords(fundCode: string): Promise<ApiResponse<null>> {
    return this.delete<ApiResponse<null>>(`/api/holdings/records/${fundCode}`);
  }

  /** 获取历史回顾数据（POST — 传入真实持仓） */
  async getHistory(
    positions: { fundCode: string; fundName: string; amount: number; firstBuyDate: string }[],
    from?: string,
    to?: string
  ): Promise<ApiResponse<HistoryResponse>> {
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    return this.post<ApiResponse<HistoryResponse>>(`/api/holdings/history?${params.toString()}`, { positions });
  }

  /** 获取某基金的操作记录列表 */
  async getHoldingRecords(fundCode: string): Promise<ApiResponse<HoldingRecord[]>> {
    return this.get<ApiResponse<HoldingRecord[]>>(`/api/holdings/records?fundCode=${encodeURIComponent(fundCode)}`);
  }
}

export const apiClient = new ApiClient(BASE_URL);
