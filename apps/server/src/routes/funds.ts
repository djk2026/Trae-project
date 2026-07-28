import { Router, Request, Response } from "express";
import { FundService } from "../services/fundService";
import { searchQuerySchema } from "../schemas/portfolioSchema";
import type { ApiResponse, FundSearchResult, FundDetail, FundEstimate } from "@fund-explainer/shared";
import { toBeijingISOString } from "../utils/time";

const router = Router();
const fundService = new FundService();

// GET /api/funds/all - 获取所有基金（用于模拟设置）
router.get("/all", (_req: Request, res: Response) => {
  try {
    const results = fundService.getAll();
    const response: ApiResponse<FundSearchResult[]> = {
      success: true,
      data: results,
      message: `Found ${results.length} funds`,
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err) {
    console.error("[ROUTE /api/funds/all]", err);
    res.status(500).json({
      success: false,
      errorCode: "INTERNAL_ERROR",
      message: "服务器内部错误",
      timestamp: toBeijingISOString(),
    });
  }
});

// GET /api/funds/search?keyword=
router.get("/search", (req: Request, res: Response) => {
  try {
    const parsed = searchQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        errorCode: "INVALID_QUERY",
        message: parsed.error.errors[0].message,
        timestamp: toBeijingISOString(),
      });
      return;
    }
    const results = fundService.search(parsed.data.keyword);
    const response: ApiResponse<FundSearchResult[]> = {
      success: true,
      data: results,
      message: `Found ${results.length} funds`,
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err) {
    console.error("[ROUTE /api/funds/search]", err);
    res.status(500).json({
      success: false,
      errorCode: "INTERNAL_ERROR",
      message: "服务器内部错误",
      timestamp: toBeijingISOString(),
    });
  }
});

// GET /api/funds/:code
router.get("/:code", (req: Request, res: Response) => {
  try {
    const { code } = req.params;
    const fund = fundService.getDetail(code);
    if (!fund) {
      res.status(404).json({
        success: false,
        errorCode: "FUND_NOT_FOUND",
        message: `Fund ${code} not found`,
        timestamp: toBeijingISOString(),
      });
      return;
    }
    const response: ApiResponse<FundDetail> = {
      success: true,
      data: fund,
      message: "Fund detail retrieved",
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err) {
    console.error("[ROUTE /api/funds/:code]", err);
    res.status(500).json({
      success: false,
      errorCode: "INTERNAL_ERROR",
      message: "服务器内部错误",
      timestamp: toBeijingISOString(),
    });
  }
});

// GET /api/funds/:code/estimate
router.get("/:code/estimate", (req: Request, res: Response) => {
  try {
    const { code } = req.params;
    const fund = fundService.getDetail(code);
    if (!fund) {
      res.status(404).json({
        success: false,
        errorCode: "FUND_NOT_FOUND",
        message: `Fund ${code} not found`,
        timestamp: toBeijingISOString(),
      });
      return;
    }
    const estimate = fundService.getEstimate(code);
    const response: ApiResponse<FundEstimate> = {
      success: true,
      data: estimate!,
      message: "Fund estimate retrieved",
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err) {
    console.error("[ROUTE /api/funds/:code/estimate]", err);
    res.status(500).json({
      success: false,
      errorCode: "INTERNAL_ERROR",
      message: "服务器内部错误",
      timestamp: toBeijingISOString(),
    });
  }
});

export { router as fundRouter };
