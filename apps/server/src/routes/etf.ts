import { Router, Request, Response } from "express";
import { etfSyncService } from "../services/etfSyncService";
import { EtfRepository } from "../repositories/etfRepository";
import { MarketSnapshotRepository } from "../repositories/marketSnapshotRepository";
import { toBeijingISOString } from "../utils/time";
import type { ApiResponse, HistoricalDataPoint, EtfInfo, RecommendedEtf, RecommendedEtfResponse } from "@fund-explainer/shared";

const router = Router();
const repo = new EtfRepository();
const snapshotRepo = new MarketSnapshotRepository();

// GET /api/etf/list - 获取ETF全列表（含实时行情涨跌幅）
router.get("/list", (req: Request, res: Response) => {
  try {
    const keyword = (req.query.keyword as string) || "";
    const limit = parseInt(req.query.limit as string) || 200;

    let results: { code: string; name: string; exchange: string; trackingIndex: string; fundType: string }[];
    if (keyword) {
      results = etfSyncService.searchEtf(keyword, limit);
    } else {
      const all = repo.findAllEtfDetailed(limit, 0);
      results = all.map(r => ({
        code: r.code,
        name: r.name,
        exchange: r.exchange,
        trackingIndex: r.tracking_index,
        fundType: r.fund_type || "ETF",
      }));
    }

    // 批量查询实时行情涨跌幅
    const codes = results.map(r => r.code);
    const snapshots = snapshotRepo.findBySymbols(codes);
    const changeMap = new Map<string, number | null>();
    for (const s of snapshots) {
      changeMap.set(s.symbol, s.changePercent);
    }

    const etfs: EtfInfo[] = results.map(r => ({
      ...r,
      changePercent: changeMap.get(r.code) ?? null,
    }));

    const response: ApiResponse<{ total: number; etfs: EtfInfo[] }> = {
      success: true,
      data: { total: etfs.length, etfs },
      message: `Found ${etfs.length} ETFs`,
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err) {
    console.error("[ROUTE /api/etf/list]", err);
    res.status(500).json({
      success: false,
      errorCode: "INTERNAL_ERROR",
      message: "服务器内部错误",
      timestamp: toBeijingISOString(),
    });
  }
});

// POST /api/etf/sync - 触发从Python服务同步ETF列表
router.post("/sync", async (_req: Request, res: Response) => {
  try {
    const result = await etfSyncService.syncEtfList();
    const response: ApiResponse<typeof result> = {
      success: true,
      data: result,
      message: `ETF list synced: ${result.total} total, ${result.added} processed`,
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err) {
    res.status(500).json({
      success: false,
      errorCode: "SYNC_FAILED",
      message: (err as Error).message,
      timestamp: toBeijingISOString(),
    });
  }
});

// GET /api/etf/historical/:code - 获取ETF历史数据
router.get("/historical/:code", async (req: Request, res: Response) => {
  const { code } = req.params;
  const days = parseInt(req.query.days as string) || 30;

  try {
    // Try to fetch fresh data from Python service first
    const freshData = await etfSyncService.fetchHistoricalData(code, days);
    if (freshData && freshData.fetchStatus === "ok" && freshData.data.length > 0) {
      const response: ApiResponse<typeof freshData> = {
        success: true,
        data: freshData,
        message: "Historical data fetched from data service",
        timestamp: toBeijingISOString(),
      };
      res.json(response);
      return;
    }

    // Fallback to local DB
    const localData = repo.getHistoricalData(code, days);
    const response: ApiResponse<{ fundCode: string; days: number; data: HistoricalDataPoint[] }> = {
      success: true,
      data: {
        fundCode: code,
        days,
        data: localData.map(r => ({
          date: r.trade_date,
          open: r.open_price,
          high: r.high_price,
          low: r.low_price,
          close: r.close_price,
          volume: r.volume,
          amount: r.amount,
          changePercent: r.change_percent,
        })),
      },
      message: `Found ${localData.length} historical records (local)`,
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err) {
    res.status(500).json({
      success: false,
      errorCode: "FETCH_FAILED",
      message: (err as Error).message,
      timestamp: toBeijingISOString(),
    });
  }
});

// GET /api/etf/quality-logs - 获取数据质量日志
router.get("/quality-logs", (_req: Request, res: Response) => {
  try {
    const limit = parseInt(_req.query.limit as string) || 50;
    const logs = repo.getQualityLogs(limit);
    const response: ApiResponse<typeof logs> = {
      success: true,
      data: logs,
      message: `Found ${logs.length} quality log entries`,
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err) {
    console.error("[ROUTE /api/etf/quality-logs]", err);
    res.status(500).json({
      success: false,
      errorCode: "INTERNAL_ERROR",
      message: "服务器内部错误",
      timestamp: toBeijingISOString(),
    });
  }
});

// ──────── 推荐ETF（新手引导，教育性质）────────

/** 精选ETF推荐列表：覆盖宽基指数、行业主题、跨境投资、策略指数四大类 */
const RECOMMENDED_ETF_LIST: Omit<RecommendedEtf, "changePercent">[] = [
  {
    code: "510300",
    name: "沪深300ETF",
    reason: "跟踪沪深300，覆盖A股300家龙头，判断整体走势的核心指标",
    trackingIndex: "沪深300",
    fundType: "ETF",
    category: "宽基指数",
  },
  {
    code: "510050",
    name: "上证50ETF",
    reason: "跟踪上证50，沪市50只大盘蓝筹，代表中国经济中坚力量",
    trackingIndex: "上证50",
    fundType: "ETF",
    category: "宽基指数",
  },
  {
    code: "510500",
    name: "中证500ETF",
    reason: "跟踪中证500，覆盖中盘成长股，与沪深300形成风格互补",
    trackingIndex: "中证500",
    fundType: "ETF",
    category: "宽基指数",
  },
  {
    code: "159915",
    name: "创业板ETF",
    reason: "跟踪创业板指，聚焦高成长科技企业，观察科技赛道景气度",
    trackingIndex: "创业板指",
    fundType: "ETF",
    category: "宽基指数",
  },
  {
    code: "588000",
    name: "科创50ETF",
    reason: "跟踪科创50，汇集科创板硬科技龙头，代表科技创新前沿",
    trackingIndex: "科创50",
    fundType: "ETF",
    category: "宽基指数",
  },
  {
    code: "159941",
    name: "纳指ETF",
    reason: "跟踪纳斯达克100，一键布局全球科技巨头，跨境配置便捷入口",
    trackingIndex: "纳斯达克100",
    fundType: "ETF",
    category: "跨境投资",
  },
  {
    code: "512880",
    name: "证券ETF",
    reason: "跟踪证券公司指数，券商素有「牛市旗手」之称，对市场情绪反应灵敏",
    trackingIndex: "证券公司",
    fundType: "ETF",
    category: "行业主题",
  },
  {
    code: "510880",
    name: "红利ETF",
    reason: "跟踪上证红利指数，精选高股息公司，了解「股息率」价值指标",
    trackingIndex: "上证红利",
    fundType: "ETF",
    category: "策略指数",
  },
  {
    code: "159949",
    name: "创业板50ETF",
    reason: "跟踪创业板50，精选创业板市值大、流动性好的50只龙头",
    trackingIndex: "创业板50",
    fundType: "ETF",
    category: "宽基指数",
  },
];

// GET /api/etf/recommended - 获取推荐ETF列表（新手引导）
router.get("/recommended", (_req: Request, res: Response) => {
  try {
    // 查询推荐ETF的实时行情涨跌幅
    const codes = RECOMMENDED_ETF_LIST.map(r => r.code);
    const snapshots = snapshotRepo.findBySymbols(codes);
    const changeMap = new Map<string, number | null>();
    for (const s of snapshots) {
      changeMap.set(s.symbol, s.changePercent);
    }

    const recommended: RecommendedEtf[] = RECOMMENDED_ETF_LIST.map(r => ({
      ...r,
      changePercent: changeMap.get(r.code) ?? null,
    }));

    const response: ApiResponse<RecommendedEtfResponse> = {
      success: true,
      data: {
        recommended,
        updatedAt: toBeijingISOString(),
      },
      message: `Found ${recommended.length} recommended ETFs`,
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err) {
    console.error("[ROUTE /api/etf/recommended]", err);
    res.status(500).json({
      success: false,
      errorCode: "INTERNAL_ERROR",
      message: "服务器内部错误",
      timestamp: toBeijingISOString(),
    });
  }
});

export { router as etfRouter };
