import { Router, Request, Response } from "express";
import type { ApiResponse, AnalysisResult } from "@fund-explainer/shared";
import { HoldingMode } from "@fund-explainer/shared";
import { portfolioCalcSchema } from "../schemas/portfolioSchema";
import { analyzePortfolioAsync } from "../services/analysisService";
import { toBeijingISOString } from "../utils/time";

const router = Router();

router.post("/portfolio", async (req: Request, res: Response) => {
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
    const bypassCache = req.body?.bypassCache === true;
    const aiConfig = req.body?.aiConfig;
    const result = await analyzePortfolioAsync(
      {
        mode: parsed.data.mode as HoldingMode,
        holdings: parsed.data.holdings,
      },
      { bypassCache, aiConfig },
    );

    const response: ApiResponse<AnalysisResult> = {
      success: true,
      data: result,
      message: result.generatedBy === "AI" ? "AI analysis completed" : "Rule-based analysis completed",
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Analysis failed";
    const status = message.includes("不存在") ? 404 : 400;
    res.status(status).json({
      success: false,
      errorCode: "ANALYSIS_ERROR",
      message,
      timestamp: toBeijingISOString(),
    });
  }
});

export { router as analysisRouter };
