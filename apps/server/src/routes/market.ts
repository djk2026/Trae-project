import { Router, Request, Response } from "express";
import { MarketTemperatureService } from "../services/marketTemperatureService";
import { SystemService } from "../services/systemService";
import { getEffectiveMode } from "../services/marketSnapshotSyncService";
import { DataMode } from "@fund-explainer/shared";
import type { ApiResponse, MarketTemperature } from "@fund-explainer/shared";
import { toBeijingISOString } from "../utils/time";

const router = Router();
const marketTemperatureService = new MarketTemperatureService();
const systemService = new SystemService();

router.get("/temperature", async (req: Request, res: Response) => {
  try {
    // 公开网络模式下，先刷新行情数据
    if (getEffectiveMode() === DataMode.PUBLIC_NETWORK) {
      try {
        await systemService.refreshPublicData();
      } catch {
        // 刷新失败不影响，已有数据库快照兜底
      }
    }

    // 从 query 中获取持仓信息用于计算收益
    let holdings: { fundCode: string; amount: number }[] | undefined;
    const holdingsParam = req.query.holdings as string | undefined;
    if (holdingsParam) {
      try {
        holdings = JSON.parse(holdingsParam);
      } catch {
        // 解析失败则忽略，仅获取温度
      }
    }

    const temperature = await marketTemperatureService.getTemperature(holdings);

    const response: ApiResponse<MarketTemperature> = {
      success: true,
      data: temperature,
      message: "Market temperature retrieved",
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to get market temperature";
    res.status(500).json({
      success: false,
      errorCode: "TEMPERATURE_ERROR",
      message,
      timestamp: toBeijingISOString(),
    });
  }
});

router.get("/breadth-detail", (req: Request, res: Response) => {
  const category = (req.query.category as string) || "";
  if (!["up", "down", "flat"].includes(category)) {
    res.status(400).json({
      success: false,
      errorCode: "INVALID_CATEGORY",
      message: "category must be up, down, or flat",
      timestamp: toBeijingISOString(),
    });
    return;
  }

  try {
    const items = marketTemperatureService.getBreadthDetail(category as "up" | "down" | "flat");
    res.json({
      success: true,
      data: items,
      message: `Breadth detail for ${category}`,
      timestamp: toBeijingISOString(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to get breadth detail";
    res.status(500).json({
      success: false,
      errorCode: "BREADTH_DETAIL_ERROR",
      message,
      timestamp: toBeijingISOString(),
    });
  }
});

export { router as marketRouter };
