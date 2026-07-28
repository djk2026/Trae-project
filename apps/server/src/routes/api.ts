import { Router } from "express";
import { healthRouter } from "./health";
import { fundRouter } from "./funds";
import { portfolioRouter } from "./portfolio";
import { systemRouter } from "./system";
import { analysisRouter } from "./analysis";
import { etfRouter } from "./etf";
import { knowledgeRouter } from "./knowledge";
import { newsRouter } from "./news";
import { marketRouter } from "./market";
import { holdingsRouter } from "./holdings";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/system", systemRouter);
apiRouter.use("/funds", fundRouter);
apiRouter.use("/portfolio", portfolioRouter);
apiRouter.use("/analysis", analysisRouter);
apiRouter.use("/etf", etfRouter);
apiRouter.use("/knowledge", knowledgeRouter);
apiRouter.use("/news", newsRouter);
apiRouter.use("/market", marketRouter);
apiRouter.use("/holdings", holdingsRouter);
