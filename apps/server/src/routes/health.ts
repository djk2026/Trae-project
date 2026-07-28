import { Router, Request, Response } from "express";
import { z } from "zod";
import type { ApiResponse, HealthStatus } from "@fund-explainer/shared";
import { toBeijingISOString } from "../utils/time";

export const healthRouter = Router();

// Zod 校验示例：可选的详细模式查询参数
const healthQuerySchema = z.object({
  detail: z
    .string()
    .optional()
    .transform((val) => val === "true" || val === "1"),
});

healthRouter.get("/", (req: Request, res: Response) => {
  const parsed = healthQuerySchema.safeParse(req.query);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      data: null,
      message: "Invalid query parameters",
      timestamp: toBeijingISOString(),
    });
    return;
  }

  const healthData: HealthStatus = {
    service: "fund-explainer-server",
    status: "ok",
    version: "0.1.0",
    environment: process.env.NODE_ENV || "development",
  };

  const response: ApiResponse<HealthStatus> = {
    success: true,
    data: healthData,
    message: "Server is healthy",
    timestamp: toBeijingISOString(),
  };

  // 如果请求详细模式，附加额外信息
  if (parsed.data.detail) {
    res.json({
      ...response,
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      nodeVersion: process.version,
    });
    return;
  }

  res.json(response);
});
