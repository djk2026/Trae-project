import type { Request, Response, NextFunction } from "express";

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  // 不泄露堆栈、数据库路径或环境变量
  console.error(`[Error] ${err.message}`);

  res.status(500).json({
    success: false,
    errorCode: "INTERNAL_ERROR",
    message: "服务器内部错误",
    timestamp: new Date().toISOString(),
  });
}
