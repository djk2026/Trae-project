import { Router, Request, Response } from "express";
import type { ApiResponse, HistoryResponse, HoldingRecord } from "@fund-explainer/shared";
import { HistoryService } from "../services/historyService";
import { etfSyncService } from "../services/etfSyncService";
import { toBeijingISOString } from "../utils/time";

const router = Router();
const historyService = new HistoryService();

// POST /api/holdings/record - 记录一笔操作（买入或赎回）
router.post("/record", (req: Request, res: Response) => {
  try {
    const { fundCode, fundName, amount, operationType, operationDate } = req.body;
    if (!fundCode || !fundName || !amount || !operationType || !operationDate) {
      res.status(400).json({
        success: false,
        errorCode: "INVALID_INPUT",
        message: "Missing required fields: fundCode, fundName, amount, operationType, operationDate",
        timestamp: toBeijingISOString(),
      });
      return;
    }
    if (!["buy", "sell"].includes(operationType)) {
      res.status(400).json({
        success: false,
        errorCode: "INVALID_INPUT",
        message: "operationType must be 'buy' or 'sell'",
        timestamp: toBeijingISOString(),
      });
      return;
    }

    historyService.recordOperation({ fundCode, fundName, amount, operationType, operationDate });
    res.json({
      success: true,
      data: null,
      message: "Operation recorded",
      timestamp: toBeijingISOString(),
    });
  } catch (err) {
    console.error("[POST /api/holdings/record]", err);
    res.status(500).json({
      success: false,
      errorCode: "INTERNAL_ERROR",
      message: "服务器内部错误",
      timestamp: toBeijingISOString(),
    });
  }
});

// POST /api/holdings/history - 获取历史回顾（客户端传入真实持仓）
router.post("/history", async (req: Request, res: Response) => {
  try {
    const { positions } = req.body as {
      positions?: { fundCode: string; fundName: string; amount: number; firstBuyDate: string }[];
    };

    if (!positions || !Array.isArray(positions) || positions.length === 0) {
      res.status(400).json({
        success: false,
        errorCode: "INVALID_INPUT",
        message: "Missing or empty positions array. Each item requires: fundCode, fundName, amount, firstBuyDate",
        timestamp: toBeijingISOString(),
      });
      return;
    }

    // 为每个持仓基金拉取 ETF 历史涨跌幅数据
    const fundCodes = [...new Set(positions.map(p => p.fundCode))];
    for (const code of fundCodes) {
      await etfSyncService.fetchHistoricalData(code, 60);
    }

    const from = req.query.from as string | undefined;
    const to = req.query.to as string | undefined;

    const data = historyService.getHistory(positions, from, to);
    const response: ApiResponse<HistoryResponse> = {
      success: true,
      data,
      message: `History from ${data.period.from} to ${data.period.to}, ${data.funds.length} funds`,
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err) {
    console.error("[ROUTE /api/holdings/history]", err);
    res.status(500).json({
      success: false,
      errorCode: "INTERNAL_ERROR",
      message: "服务器内部错误",
      timestamp: toBeijingISOString(),
    });
  }
});

// GET /api/holdings/records?fundCode=xxx - 获取某基金的加仓/赎回记录列表
router.get("/records", (req: Request, res: Response) => {
  try {
    const fundCode = req.query.fundCode as string | undefined;
    if (!fundCode) {
      res.status(400).json({
        success: false,
        errorCode: "INVALID_INPUT",
        message: "Missing query parameter: fundCode",
        timestamp: toBeijingISOString(),
      });
      return;
    }

    const records: HoldingRecord[] = historyService.getRecords(fundCode);
    const response: ApiResponse<HoldingRecord[]> = {
      success: true,
      data: records,
      message: `${records.length} records found`,
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err) {
    console.error("[ROUTE /api/holdings/records]", err);
    res.status(500).json({
      success: false,
      errorCode: "INTERNAL_ERROR",
      message: "服务器内部错误",
      timestamp: toBeijingISOString(),
    });
  }
});

// DELETE /api/holdings/records/:fundCode - 清除某基金的所有操作记录
router.delete("/records/:fundCode", (req: Request, res: Response) => {
  try {
    const { fundCode } = req.params;
    if (!fundCode) {
      res.status(400).json({
        success: false,
        errorCode: "INVALID_INPUT",
        message: "Missing path parameter: fundCode",
        timestamp: toBeijingISOString(),
      });
      return;
    }

    historyService.clearFundRecords(fundCode);
    res.json({
      success: true,
      data: null,
      message: `All records for ${fundCode} cleared`,
      timestamp: toBeijingISOString(),
    });
  } catch (err) {
    console.error(`[DELETE /api/holdings/records/${req.params.fundCode}]`, err);
    res.status(500).json({
      success: false,
      errorCode: "INTERNAL_ERROR",
      message: "服务器内部错误",
      timestamp: toBeijingISOString(),
    });
  }
});

export { router as holdingsRouter };
