import { Router, Request, Response } from "express";
import { getFilteredNewsForFund } from "../services/newsService";
import { toBeijingISOString } from "../utils/time";
import type { ApiResponse } from "@fund-explainer/shared";

const router = Router();

/** 新闻条目 */
interface NewsItem {
  title: string;
  intro?: string;
  time?: string;
  source?: string;
}

// GET /api/news/recent - 获取最近财经新闻（按基金名+跟踪指数+行业加权过滤）
router.get("/recent", async (req: Request, res: Response) => {
  const fundName = (req.query.fundName as string) || "";
  const trackingIndex = (req.query.trackingIndex as string) || "";
  const industry = (req.query.industry as string) || "";

  try {
    const items = await getFilteredNewsForFund(fundName, trackingIndex, industry);

    const response: ApiResponse<{ fundName: string; trackingIndex: string; industry: string; items: NewsItem[] }> = {
      success: true,
      data: { fundName, trackingIndex, industry, items },
      message: `Found ${items.length} relevant news items for ${fundName || trackingIndex || industry}`,
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err) {
    res.status(500).json({
      success: false,
      errorCode: "NEWS_FETCH_FAILED",
      message: (err as Error).message,
      timestamp: toBeijingISOString(),
    });
  }
});

export { router as newsRouter };
