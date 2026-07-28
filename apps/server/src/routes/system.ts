import { Router, Request, Response } from "express";
import { SystemService } from "../services/systemService";
import type { ApiResponse, DataStatus, DemoScenario, MarketSnapshotRefreshResponse } from "@fund-explainer/shared";
import { toBeijingISOString } from "../utils/time";

const router = Router();
const systemService = new SystemService();

router.get("/data-status", async (_req: Request, res: Response) => {
  try {
    const status = await systemService.getDataStatus();
    const response: ApiResponse<DataStatus> = {
      success: true,
      data: status,
      message: "Data status retrieved",
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err) {
    console.error("[ROUTE /api/system/data-status]", err);
    res.status(500).json({
      success: false,
      errorCode: "INTERNAL_ERROR",
      message: "服务器内部错误",
      timestamp: toBeijingISOString(),
    });
  }
});

router.get("/demo-scenario", (_req: Request, res: Response) => {
  try {
    const scenario = systemService.getDemoScenario();
    const response: ApiResponse<DemoScenario | null> = {
      success: true,
      data: scenario,
      message: scenario ? "Demo scenario retrieved" : "No demo scenario found",
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err) {
    console.error("[ROUTE /api/system/demo-scenario]", err);
    res.status(500).json({
      success: false,
      errorCode: "INTERNAL_ERROR",
      message: "服务器内部错误",
      timestamp: toBeijingISOString(),
    });
  }
});

router.post("/demo-scenario/reset", (_req: Request, res: Response) => {
  try {
    const scenario = systemService.getDemoScenario();
    const response: ApiResponse<DemoScenario | null> = {
      success: true,
      data: scenario,
      message: scenario ? "Demo scenario reset" : "No demo scenario found",
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err) {
    console.error("[ROUTE /api/system/demo-scenario/reset]", err);
    res.status(500).json({
      success: false,
      errorCode: "INTERNAL_ERROR",
      message: "服务器内部错误",
      timestamp: toBeijingISOString(),
    });
  }
});

router.post("/public-data/refresh", async (_req: Request, res: Response) => {
  try {
    const result = await systemService.refreshPublicData();
    const response: ApiResponse<MarketSnapshotRefreshResponse> = {
      success: true,
      data: result,
      message: `Refreshed: ${result.successCount} success, ${result.failedCount} failed, ${result.fallbackCount} fallback`,
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Refresh failed";
    const status = message.includes("频繁") ? 429 : 500;
    res.status(status).json({
      success: false,
      errorCode: "REFRESH_ERROR",
      message,
      timestamp: toBeijingISOString(),
    });
  }
});

export { router as systemRouter };
