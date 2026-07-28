import { Router, Request, Response } from "express";
import { PortfolioService } from "../services/portfolioService";
import { portfolioCalcSchema } from "../schemas/portfolioSchema";
import type { ApiResponse, PortfolioCalculationResult } from "@fund-explainer/shared";
import { HoldingMode } from "@fund-explainer/shared";
import { toBeijingISOString } from "../utils/time";

const router = Router();
const portfolioService = new PortfolioService();

router.post("/calculate", async (req: Request, res: Response) => {
  const parsed = portfolioCalcSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      errorCode: "INVALID_INPUT",
      message: parsed.error.errors.map(e => e.message).join("; "),
      timestamp: toBeijingISOString(),
    });
    return;
  }

  try {
    const result = portfolioService.calculate({
      mode: parsed.data.mode as HoldingMode,
      holdings: parsed.data.holdings,
    });
    const response: ApiResponse<PortfolioCalculationResult> = {
      success: true,
      data: result,
      message: "Portfolio calculated",
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Calculation failed";
    const status = message.includes("不存在") ? 404 : 400;
    res.status(status).json({
      success: false,
      errorCode: "CALCULATION_ERROR",
      message,
      timestamp: toBeijingISOString(),
    });
  }
});

export { router as portfolioRouter };
