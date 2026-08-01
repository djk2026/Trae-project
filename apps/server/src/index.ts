import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { apiRouter } from "./routes/api";
import { errorHandler } from "./middleware/errorHandler";
import { requestLogger } from "./middleware/requestLogger";
import { initDb } from "./database/schema";
import { seedDatabase } from "./database/seed";
import { etfSyncService } from "./services/etfSyncService";
import { MarketSnapshotSyncService } from "./services/marketSnapshotSyncService";

// 加载 .env 文件：优先从项目根目录加载
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });
// 兜底：尝试从 CWD 加载
dotenv.config();

export function createApp() {
  const app = express();

  // 初始化数据库
  try {
    initDb();
    seedDatabase();
    console.log("[fund-explainer-server] Database initialized and seeded");
  } catch (err) {
    console.error("[fund-explainer-server] Database init failed:", (err as Error).message);
  }

  const corsOriginsStr = process.env.CORS_ORIGIN || "http://localhost:5173";
  const corsOrigins = corsOriginsStr.split(",").map(s => s.trim());

  app.use(cors({
    origin: (origin, callback) => {
      if (!origin || corsOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, true);
      }
    },
  }));
  app.use(express.json());
  app.use(requestLogger);

  app.use("/api", apiRouter);

  // In Docker/production mode, serve the built frontend as static files
  if (process.env.NODE_ENV === "production" || process.env.SERVE_STATIC === "true") {
    const frontendDist = path.resolve(__dirname, "../../web/dist/build/h5");
    console.log(`[fund-explainer-server] Serving static frontend from ${frontendDist}`);
    app.use(express.static(frontendDist));
    // SPA fallback: all non-API routes serve index.html
    app.get("*", (_req, res) => {
      res.sendFile(path.join(frontendDist, "index.html"));
    });
  } else {
    app.use((_req, res) => {
      res.status(404).json({
        success: false,
        errorCode: "NOT_FOUND",
        message: "Route not found",
        timestamp: new Date().toISOString(),
      });
    });
  }

  app.use(errorHandler);

  return app;
}

// 仅在直接运行时启动服务器
const isTestEnv = process.env.NODE_ENV === "test" || process.env.VITEST === "true";
if (!isTestEnv) {
  const app = createApp();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  const NODE_ENV = process.env.NODE_ENV || "development";

  const server = app.listen(PORT, () => {
    console.log(`[fund-explainer-server] Running on http://localhost:${PORT}`);
    console.log(`[fund-explainer-server] Environment: ${NODE_ENV}`);

    // 异步同步ETF列表
    etfSyncService.syncEtfList().then(result => {
      console.log(`[fund-explainer-server] ETF list synced: ${result.total} total`);
      // ETF列表同步完成后，自动触发行情数据同步
      const syncService = new MarketSnapshotSyncService();
      return syncService.refreshAll();
    }).then(refreshResult => {
      if (refreshResult) {
        console.log(`[fund-explainer-server] Market data synced: ${refreshResult.successCount} success, ${refreshResult.failedCount} failed`);
      }
    }).catch(err => {
      console.warn(`[fund-explainer-server] Market data sync skipped: ${err.message}`);
    });
  });

  function gracefulShutdown(signal: string) {
    console.log(`\n[fund-explainer-server] Received ${signal}, shutting down gracefully...`);
    server.close(() => {
      console.log("[fund-explainer-server] Server closed");
      process.exit(0);
    });
    setTimeout(() => {
      process.exit(1);
    }, 10000);
  }

  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
  process.on("SIGINT", () => gracefulShutdown("SIGINT"));
}
