/**
 * 基金解释工具 - 集成测试
 * 覆盖所有 API 端点：健康检查、基金搜索、基金估算、组合计算、分析、系统状态
 * 不依赖真实外部 API 或真实 AI
 */
import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import type { Express } from "express";
import { createApp } from "../index";

let app: Express;

beforeAll(() => {
  // 确保测试环境使用 DEMO 模式，不受 .env 文件影响
  process.env.DATA_MODE = "DEMO";
  process.env.PUBLIC_DATA_ENABLED = "false";
  app = createApp();
});

// ══════════════════════════════════════════════════════════════════
// 测试 1: 健康检查 - GET /api/health 返回 ok 及正确格式
// ══════════════════════════════════════════════════════════════════
describe("测试1: 健康检查", () => {
  it("GET /api/health 返回 ok 及正确格式", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.service).toBe("fund-explainer-server");
    expect(res.body.data.status).toBe("ok");
    expect(res.body.data.version).toBe("0.1.0");
    expect(typeof res.body.data.environment).toBe("string");
    expect(typeof res.body.message).toBe("string");
    expect(typeof res.body.timestamp).toBe("string");
  });
});

// ══════════════════════════════════════════════════════════════════
// 测试 2: 基金搜索 - GET /api/funds/search?keyword= 按关键词搜索
// ══════════════════════════════════════════════════════════════════
describe("测试2: 基金搜索", () => {
  it("GET /api/funds/search 按关键词搜索返回预期结果", async () => {
    const res = await request(app).get("/api/funds/search?keyword=沪深300");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);

    // 验证搜索结果结构
    const fund = res.body.data[0];
    expect(fund.code).toBe("DEMO001");
    expect(fund.name).toContain("沪深300");
    expect(typeof fund.type).toBe("string");
    expect(typeof fund.industry).toBe("string");
    expect(typeof fund.supportLevel).toBe("string");
  });

  it("GET /api/funds/search 空关键词返回示例基金列表", async () => {
    const res = await request(app).get("/api/funds/search?keyword=");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it("GET /api/funds/search 无匹配关键词返回空数组", async () => {
    const res = await request(app).get("/api/funds/search?keyword=xyz不存在的基金");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual([]);
  });
});

// ══════════════════════════════════════════════════════════════════
// 测试 3: 基金估算 - GET /api/funds/DEMO001/estimate 返回估计数据
// ══════════════════════════════════════════════════════════════════
describe("测试3: 基金估算", () => {
  it("GET /api/funds/DEMO001/estimate 返回完整估算数据结构", async () => {
    const res = await request(app).get("/api/funds/DEMO001/estimate");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const data = res.body.data;
    expect(data.fundCode).toBe("DEMO001");
    expect(data.fundName).toBe("沪深300指数基金");
    expect(typeof data.strategyType).toBe("string");
    expect(typeof data.supportLevel).toBe("string");
    expect(typeof data.estimateConfidence).toBe("string");
    expect(data.estimateConfidence).toBe("HIGH");
    expect(typeof data.estimatedChangePercent).toBe("number");
    expect(data.isMock).toBe(true);
    expect(typeof data.modelVersion).toBe("string");
    expect(typeof data.dataTimestamp).toBe("string");
    expect(typeof data.sourceDescription).toBe("string");
  });
});

// ══════════════════════════════════════════════════════════════════
// 测试 4: 组合计算 - POST /api/portfolio/calculate 有效持仓返回计算结果
// ══════════════════════════════════════════════════════════════════
describe("测试4: 组合计算", () => {
  it("POST /api/portfolio/calculate 有效持仓返回完整计算结果", async () => {
    const res = await request(app)
      .post("/api/portfolio/calculate")
      .send({
        mode: "SIMULATION",
        holdings: [
          { fundCode: "DEMO001", amount: 10000 },
          { fundCode: "DEMO006", amount: 5000 },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const data = res.body.data;
    expect(typeof data.totalAmount).toBe("number");
    expect(data.totalAmount).toBe(15000);
    expect(typeof data.estimatedReturnAmount).toBe("number");
    expect(data.contributions).toHaveLength(2);
    expect(data.contributions[0].fundName).toBeTruthy();
    expect(data.contributions[0].amount).toBeGreaterThan(0);
    expect(typeof data.contributions[0].estimatedPnL).toBe("number");
    expect(typeof data.contributions[0].estimatedReturn).toBe("number");
    expect(data.contributions[0].rank).toBeGreaterThan(0);
    expect(data.dataMode).toBe("DEMO");
    expect(typeof data.modelVersion).toBe("string");
  });
});

// ══════════════════════════════════════════════════════════════════
// 测试 5: 计算覆盖率 - 混合支持/不支持基金的 calculableAmount 验证
// ══════════════════════════════════════════════════════════════════
describe("测试5: 计算覆盖率", () => {
  it("混合支持/不支持基金时 calculableAmount 和 uncalculableAmount 正确", async () => {
    // DEMO001 是 SUPPORTED (HIGH 置信度), DEMO012 是 DIRECTION_ONLY (LOW 置信度)
    // 两者在 portfolio 计算中都算作可计算，但 DEMO012 的置信度低
    const res = await request(app)
      .post("/api/portfolio/calculate")
      .send({
        mode: "SIMULATION",
        holdings: [
          { fundCode: "DEMO001", amount: 10000 },
          { fundCode: "DEMO012", amount: 5000 },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const data = res.body.data;
    expect(typeof data.calculableAmount).toBe("number");
    expect(typeof data.uncalculableAmount).toBe("number");
    expect(typeof data.calculationCoverage).toBe("number");

    // 两只基金都应该在可计算范围内（DEMO012 是 DIRECTION_ONLY，非 UNSUPPORTED）
    expect(data.calculableAmount).toBeGreaterThan(0);
    expect(data.calculableAmount).toBeLessThanOrEqual(15000);
    expect(typeof data.uncalculableAmount).toBe("number");
    expect(data.calculationCoverage).toBeGreaterThan(0);
    expect(data.totalAmount).toBe(15000);
  });
});

// ══════════════════════════════════════════════════════════════════
// 测试 6: 低可信度降级 - DEMO012 (LOW confidence) 估计返回区间值
// ══════════════════════════════════════════════════════════════════
describe("测试6: 低可信度降级", () => {
  it("DEMO012 (LOW 置信度) 估算返回 rangeMin/rangeMax 及适当置信度", async () => {
    const res = await request(app).get("/api/funds/DEMO012/estimate");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const data = res.body.data;
    expect(data.fundCode).toBe("DEMO012");
    expect(data.estimateConfidence).toBe("LOW");
    expect(typeof data.rangeMin).toBe("number");
    expect(typeof data.rangeMax).toBe("number");
    expect(data.rangeMin).not.toBeNull();
    expect(data.rangeMax).not.toBeNull();
    // 区间应为合理值（范围在正负间合理）
    expect(data.rangeMin).toBeLessThanOrEqual(data.rangeMax);
    expect(typeof data.direction).toBe("string");
    expect(typeof data.degradationReason).toBe("string");
    expect(data.degradationReason).toBeTruthy();
    expect(data.degradationReason!.length).toBeGreaterThan(0);
  });
});

// ══════════════════════════════════════════════════════════════════
// 测试 7: AI 规则降级 - AI_ENABLED=false 时分析返回 generatedBy="RULE"
// ══════════════════════════════════════════════════════════════════
describe("测试7: AI规则降级", () => {
  it("POST /api/analysis/portfolio 在无 AI 环境时返回规则分析 (generatedBy=RULE)", async () => {
    const res = await request(app)
      .post("/api/analysis/portfolio")
      .send({
        mode: "SIMULATION",
        holdings: [
          { fundCode: "DEMO001", amount: 10000 },
          { fundCode: "DEMO007", amount: 8000 },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const data = res.body.data;
    expect(data.generatedBy).toBe("RULE");
    expect(data.modelName).toBeNull();
    expect(typeof data.summary).toBe("string");
    expect(data.summary.length).toBeGreaterThan(0);
    expect(Array.isArray(data.evidence)).toBe(true);
    expect(typeof data.professionalExplanation).toBe("string");
    expect(Array.isArray(data.limitations)).toBe(true);
    expect(Array.isArray(data.sources)).toBe(true);
    expect(typeof data.estimateConfidenceText).toBe("string");
    expect(typeof data.explanationConfidenceText).toBe("string");
    expect(typeof data.generatedAt).toBe("string");
    expect(data.dataMode).toBe("DEMO");
  });
});

// ══════════════════════════════════════════════════════════════════
// 测试 8: 公开数据标记 - GET /api/system/data-status 返回 dataMode="DEMO"
// ══════════════════════════════════════════════════════════════════
describe("测试8: 公开数据标记", () => {
  it("GET /api/system/data-status 演示模式返回 dataMode=DEMO", async () => {
    const res = await request(app).get("/api/system/data-status");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const data = res.body.data;
    expect(data.dataMode).toBe("DEMO");
    expect(data.isMock).toBe(true);
    expect(data.hasRealDataSource).toBe(false);
    expect(typeof data.sourceDescription).toBe("string");
    expect(typeof data.sourceDisclaimer).toBe("string");
    expect(typeof data.demoDate).toBe("string");
    expect(typeof data.dataTimestamp).toBe("string");
    expect(typeof data.publicDataEnabled).toBe("boolean");
  });
});

// ══════════════════════════════════════════════════════════════════
// 测试 9: 手动刷新链路 - POST /api/system/public-data/refresh 返回正确结构
// ══════════════════════════════════════════════════════════════════
describe("测试9: 手动刷新链路", () => {
  it("POST /api/system/public-data/refresh 返回正确响应结构", async () => {
    const res = await request(app).post("/api/system/public-data/refresh");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const data = res.body.data;
    expect(typeof data.requestedCount).toBe("number");
    expect(typeof data.successCount).toBe("number");
    expect(typeof data.failedCount).toBe("number");
    expect(typeof data.fallbackCount).toBe("number");
    expect(typeof data.dataTimestamp).toBe("string");
    expect(typeof data.dataMode).toBe("string");
    expect(Array.isArray(data.details)).toBe(true);
  });
});

// ══════════════════════════════════════════════════════════════════
// 测试 10: 本地持仓恢复 - GET /api/system/demo-scenario 返回演示持仓
// ══════════════════════════════════════════════════════════════════
describe("测试10: 本地持仓恢复", () => {
  it("GET /api/system/demo-scenario 返回演示持仓及预期结构", async () => {
    const res = await request(app).get("/api/system/demo-scenario");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).not.toBeNull();

    const data = res.body.data;
    expect(typeof data.id).toBe("number");
    expect(typeof data.name).toBe("string");
    expect(data.name).toBeTruthy();
    expect(typeof data.description).toBe("string");
    expect(typeof data.demoDate).toBe("string");
    expect(Array.isArray(data.holdings)).toBe(true);
    expect(data.holdings.length).toBeGreaterThan(0);
    expect(data.enabled).toBe(true);

    // 验证持仓结构
    const holding = data.holdings[0];
    expect(typeof holding.fundCode).toBe("string");
    expect(typeof holding.amount).toBe("number");
    expect(holding.amount).toBeGreaterThan(0);
  });
});

// ══════════════════════════════════════════════════════════════════
// 测试 11: 无持仓状态 - GET /api/system/data-status 在空数据库状态也能正常响应
// ══════════════════════════════════════════════════════════════════
describe("测试11: 无持仓状态", () => {
  it("GET /api/system/data-status 返回有效数据（即使无持仓数据也能正常响应）", async () => {
    const res = await request(app).get("/api/system/data-status");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const data = res.body.data;
    // 验证所有预期字段都存在
    expect(typeof data.dataMode).toBe("string");
    expect(typeof data.configuredMode).toBe("string");
    expect(typeof data.effectiveMode).toBe("string");
    expect(typeof data.sourceDescription).toBe("string");
    expect(typeof data.sourceDisclaimer).toBe("string");
    expect(typeof data.demoDate).toBe("string");
    expect(typeof data.dataTimestamp).toBe("string");
    expect(typeof data.isMock).toBe("boolean");
    expect(typeof data.isDelayed).toBe("boolean");
    expect(typeof data.hasRealDataSource).toBe("boolean");
    expect(typeof data.publicDataEnabled).toBe("boolean");
    expect(typeof data.dataServiceHealthy).toBe("boolean");
    // lastRefreshTime 可以为 null
    expect(typeof data.publicSupportedFundCount).toBe("number");
    // fallbackReason 可以为 null
    expect(data.lastRefreshTime === null || typeof data.lastRefreshTime === "string").toBe(true);
    expect(data.fallbackReason === null || typeof data.fallbackReason === "string").toBe(true);
  });
});

// ══════════════════════════════════════════════════════════════════
// 测试 12: 全不支持基金 - 仅 DIRECTION_ONLY 基金计算
// ══════════════════════════════════════════════════════════════════
describe("测试12: 全不支持基金", () => {
  it("仅 DEMO012 (DIRECTION_ONLY) 的持仓计算返回适当的结果", async () => {
    const res = await request(app)
      .post("/api/portfolio/calculate")
      .send({
        mode: "SIMULATION",
        holdings: [{ fundCode: "DEMO012", amount: 5000 }],
      });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const data = res.body.data;
    expect(data.totalAmount).toBe(5000);
    expect(data.contributions).toHaveLength(1);
    expect(data.contributions[0].fundCode).toBe("DEMO012");
    // DEMO012 是 DIRECTION_ONLY（非 UNSUPPORTED），但仍可计算
    // 验证估算结果包含方向性信息
    expect(typeof data.contributions[0].direction).toBe("string");
    expect(data.contributions[0].supportLevel).toBe("DIRECTION_ONLY");
    expect(data.contributions[0].estimateConfidence).toBe("LOW");
    // 方向型基金会返回近似标记
    expect(typeof data.contributions[0].isApproximate).toBe("boolean");
    // 组合可信度：仅含 DIRECTION_ONLY 基金时，高中可信度占比为 0，返回 UNSUPPORTED
    expect(data.portfolioConfidence).toBe("UNSUPPORTED");
    expect(typeof data.calculableAmount).toBe("number");
    expect(typeof data.uncalculableAmount).toBe("number");
    expect(typeof data.calculationCoverage).toBe("number");
    // 验证 calculationCoverage 存在且 valid
    expect(data.calculationCoverage).toBeGreaterThanOrEqual(0);
  });
});

// ══════════════════════════════════════════════════════════════════
// 测试 13: 非法参数 - POST /api/portfolio/calculate 空持仓返回错误
// ══════════════════════════════════════════════════════════════════
describe("测试13: 非法参数", () => {
  it("POST /api/portfolio/calculate 空持仓返回 400 错误", async () => {
    const res = await request(app)
      .post("/api/portfolio/calculate")
      .send({ mode: "SIMULATION", holdings: [] });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(typeof res.body.errorCode).toBe("string");
    expect(typeof res.body.message).toBe("string");
  });

  it("POST /api/portfolio/calculate 非法金额返回错误", async () => {
    const res = await request(app)
      .post("/api/portfolio/calculate")
      .send({
        mode: "SIMULATION",
        holdings: [{ fundCode: "DEMO001", amount: -100 }],
      });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it("POST /api/portfolio/calculate 缺少 holdings 字段返回校验错误", async () => {
    const res = await request(app)
      .post("/api/portfolio/calculate")
      .send({ mode: "SIMULATION" });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it("POST /api/portfolio/calculate 空基金代码返回错误", async () => {
    const res = await request(app)
      .post("/api/portfolio/calculate")
      .send({
        mode: "SIMULATION",
        holdings: [{ fundCode: "", amount: 10000 }],
      });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it("POST /api/analysis/portfolio 空持仓返回错误", async () => {
    const res = await request(app)
      .post("/api/analysis/portfolio")
      .send({ mode: "SIMULATION", holdings: [] });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});

// ══════════════════════════════════════════════════════════════════
// 测试 14: 404 处理 - GET /api/funds/NONEXISTENT 返回 404
// ══════════════════════════════════════════════════════════════════
describe("测试14: 404处理", () => {
  it("GET /api/funds/NONEXISTENT 返回 404", async () => {
    const res = await request(app).get("/api/funds/NONEXISTENT");
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.errorCode).toBe("FUND_NOT_FOUND");
    expect(typeof res.body.message).toBe("string");
  });

  it("GET /api/funds/NONEXISTENT/estimate 返回 404", async () => {
    const res = await request(app).get("/api/funds/NONEXISTENT/estimate");
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.errorCode).toBe("FUND_NOT_FOUND");
  });

  it("GET 不存在的路径返回 404", async () => {
    const res = await request(app).get("/api/this-route-does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.errorCode).toBe("NOT_FOUND");
  });
});

// ══════════════════════════════════════════════════════════════════
// 测试 15: 数据库初始化 - demo-scenario 端点返回有效数据
// ══════════════════════════════════════════════════════════════════
describe("测试15: 数据库初始化", () => {
  it("GET /api/system/demo-scenario 初始化后返回有效演示数据", async () => {
    const res = await request(app).get("/api/system/demo-scenario");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).not.toBeNull();

    const data = res.body.data;
    expect(data.name).toBe("默认演示组合");
    expect(data.holdings.length).toBeGreaterThanOrEqual(1);
    // 验证每只持仓都有正确的 fundCode 和 amount
    for (const h of data.holdings) {
      expect(typeof h.fundCode).toBe("string");
      expect(h.fundCode.length).toBeGreaterThan(0);
      expect(typeof h.amount).toBe("number");
      expect(h.amount).toBeGreaterThan(0);
    }
  });
});

// ══════════════════════════════════════════════════════════════════
// 测试 16: 恢复演示组合 - POST /api/system/demo-scenario/reset
// ══════════════════════════════════════════════════════════════════
describe("测试16: 恢复演示组合", () => {
  it("POST /api/system/demo-scenario/reset 返回演示场景数据", async () => {
    const res = await request(app).post("/api/system/demo-scenario/reset");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const data = res.body.data;
    expect(data).not.toBeNull();
    expect(typeof data.id).toBe("number");
    expect(typeof data.name).toBe("string");
    expect(data.name).toBeTruthy();
    expect(typeof data.description).toBe("string");
    expect(typeof data.demoDate).toBe("string");
    expect(Array.isArray(data.holdings)).toBe(true);
    expect(data.holdings.length).toBeGreaterThan(0);
    expect(data.enabled).toBe(true);

    // 验证消息
    expect(res.body.message).toContain("Demo scenario");
  });
});

// ══════════════════════════════════════════════════════════════════
// 测试 17: 数据模式标记正确 - configuredMode/effectiveMode 一致性
// ══════════════════════════════════════════════════════════════════
describe("测试17: 数据模式标记正确", () => {
  it("GET /api/system/data-status 中 configuredMode 和 effectiveMode 一致", async () => {
    const res = await request(app).get("/api/system/data-status");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const data = res.body.data;
    expect(data.configuredMode).toBe(data.effectiveMode);
    expect(data.dataMode).toBe(data.effectiveMode);
    // 三个模式字段应指向同一状态
    expect(data.configuredMode).toBeTruthy();
    expect(data.effectiveMode).toBeTruthy();
    expect(data.dataMode).toBeTruthy();
    // 在演示模式下的特有标记
    expect(data.configuredMode).toBe("DEMO");
    expect(data.effectiveMode).toBe("DEMO");
    expect(data.dataMode).toBe("DEMO");
  });
});
