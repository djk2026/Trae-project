import { Router, Request, Response } from "express";
import { getConceptByName, getAllConceptSummaries } from "../services/knowledgeBase";
import type { ApiResponse } from "@fund-explainer/shared";
import { toBeijingISOString } from "../utils/time";

const router = Router();

/** 轻量概念摘要（供前端展示用） */
export interface ConceptSummary {
  conceptName: string;
  definition: string;
  relatedConcepts: string[];
}

/** 完整概念信息 */
export interface ConceptDetail {
  conceptName: string;
  definition: string;
  relatedConcepts: string[];
  matchKeywords: string[];
}

// GET /api/knowledge/concepts — 获取所有概念摘要
router.get("/concepts", (_req: Request, res: Response) => {
  try {
    const summaries = getAllConceptSummaries();
    const response: ApiResponse<ConceptSummary[]> = {
      success: true,
      data: summaries,
      message: `Found ${summaries.length} concepts`,
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err) {
    console.error("[ROUTE /api/knowledge/concepts]", err);
    res.status(500).json({
      success: false,
      errorCode: "INTERNAL_ERROR",
      message: "服务器内部错误",
      timestamp: toBeijingISOString(),
    });
  }
});

// GET /api/knowledge/concepts/:name — 按名称查找单个概念
router.get("/concepts/:name", (req: Request, res: Response) => {
  try {
    const { name } = req.params;
    const concept = getConceptByName(name);
    if (!concept) {
      res.status(404).json({
        success: false,
        errorCode: "CONCEPT_NOT_FOUND",
        message: `Concept "${name}" not found`,
        timestamp: toBeijingISOString(),
      });
      return;
    }
    const detail: ConceptDetail = {
      conceptName: concept.conceptName,
      definition: concept.definition,
      relatedConcepts: concept.relatedConcepts,
      matchKeywords: concept.matchKeywords,
    };
    const response: ApiResponse<ConceptDetail> = {
      success: true,
      data: detail,
      message: "Concept found",
      timestamp: toBeijingISOString(),
    };
    res.json(response);
  } catch (err) {
    console.error("[ROUTE /api/knowledge/concepts/:name]", err);
    res.status(500).json({
      success: false,
      errorCode: "INTERNAL_ERROR",
      message: "服务器内部错误",
      timestamp: toBeijingISOString(),
    });
  }
});

export { router as knowledgeRouter };
