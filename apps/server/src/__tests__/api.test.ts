/**
 * 后端 API 集成测试
 * 测试所有 API 端点：健康检查、基金搜索、基金详情、基金估算、组合计算、数据状态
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

// ──────── 系统接口 ────────

describe("GET /api/health", () => {
  it("返回健康状态", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe("ok");
  });
});

describe("GET /api/system/data-status", () => {
  it("返回演示模式数据状态", async () => {
    const res = await request(app).get("/api/system/data-status");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.dataMode).toBe("DEMO");
    expect(res.body.data.isMock).toBe(true);
    expect(res.body.data.hasRealDataSource).toBe(false);
  });
});

describe("GET /api/system/demo-scenario", () => {
  it("返回默认演示组合", async () => {
    const res = await request(app).get("/api/system/demo-scenario");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeTruthy();
    expect(res.body.data.name).toBe("默认演示组合");
    expect(res.body.data.holdings).toHaveLength(4);
  });
});

// ──────── 基金接口 ────────

describe("GET /api/funds/search", () => {
  it("空关键词返回示例基金", async () => {
    const res = await request(app).get("/api/funds/search?keyword=");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it("按名称搜索", async () => {
    const res = await request(app).get("/api/funds/search?keyword=沪深300");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data[0].name).toContain("沪深300");
  });

  it("按代码搜索", async () => {
    const res = await request(app).get("/api/funds/search?keyword=DEMO001");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].code).toBe("DEMO001");
  });

  it("按行业搜索", async () => {
    const res = await request(app).get(
      "/api/funds/search?keyword=" + encodeURIComponent("半导体")
    );
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it("无匹配结果返回空数组", async () => {
    const res = await request(app).get("/api/funds/search?keyword=xyznotexist");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual([]);
  });
});

describe("GET /api/funds/:code", () => {
  it("返回基金详情", async () => {
    const res = await request(app).get("/api/funds/DEMO001");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.code).toBe("DEMO001");
    expect(res.body.data.name).toBe("沪深300指数基金");
    expect(res.body.data.type).toBe("INDEX");
    expect(res.body.data.oneLiner).toBeTruthy();
  });

  it("不存在的基金返回404", async () => {
    const res = await request(app).get("/api/funds/DOESNOTEXIST");
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.errorCode).toBe("FUND_NOT_FOUND");
  });
});

describe("GET /api/funds/:code/estimate", () => {
  it("返回基金估算（HIGH置信度）", async () => {
    const res = await request(app).get("/api/funds/DEMO001/estimate");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.fundCode).toBe("DEMO001");
    expect(res.body.data.estimateConfidence).toBe("HIGH");
    expect(typeof res.body.data.estimatedChangePercent).toBe("number");
    expect(res.body.data.isMock).toBe(true);
  });

  it("LOW置信度基金返回区间估算", async () => {
    const res = await request(app).get("/api/funds/DEMO012/estimate");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.estimateConfidence).toBe("LOW");
    expect(res.body.data.rangeMin ?? res.body.data.rangeMax ?? res.body.data.direction).toBeTruthy();
    expect(res.body.data.degradationReason).toBeTruthy();
  });

  it("不存在的基金返回404", async () => {
    const res = await request(app).get("/api/funds/DOESNOTEXIST/estimate");
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});

// ──────── 组合接口 ────────

describe("POST /api/portfolio/calculate", () => {
  it("单只基金计算", async () => {
    const res = await request(app)
      .post("/api/portfolio/calculate")
      .send({
        mode: "SIMULATION",
        holdings: [{ fundCode: "DEMO001", amount: 10000 }],
      });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.totalAmount).toBe(10000);
    expect(res.body.data.contributions).toHaveLength(1);
    expect(res.body.data.contributions[0].fundName).toBe("沪深300指数基金");
    expect(res.body.data.dataMode).toBe("DEMO");
  });

  it("多基金组合汇总", async () => {
    const res = await request(app)
      .post("/api/portfolio/calculate")
      .send({
        mode: "SIMULATION",
        holdings: [
          { fundCode: "DEMO001", amount: 10000 },
          { fundCode: "DEMO006", amount: 5000 },
          { fundCode: "DEMO007", amount: 8000 },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.totalAmount).toBe(23000);
    expect(res.body.data.contributions).toHaveLength(3);
  });

  it("持仓占比计算", async () => {
    const res = await request(app)
      .post("/api/portfolio/calculate")
      .send({
        mode: "SIMULATION",
        holdings: [
          { fundCode: "DEMO001", amount: 10000 },
          { fundCode: "DEMO006", amount: 5000 },
        ],
      });
    const weights = res.body.data.holdingWeights;
    expect(weights).toHaveLength(2);
    const totalWeight = weights.reduce(
      (sum: number, w: { weight: number }) => sum + w.weight,
      0
    );
    expect(totalWeight).toBeCloseTo(1, 5);
  });

  it("收益贡献排序（按绝对值降序）", async () => {
    const res = await request(app)
      .post("/api/portfolio/calculate")
      .send({
        mode: "SIMULATION",
        holdings: [
          { fundCode: "DEMO001", amount: 10000 },
          { fundCode: "DEMO006", amount: 5000 },
          { fundCode: "DEMO007", amount: 8000 },
        ],
      });
    const contribs = res.body.data.contributions;
    for (let i = 1; i < contribs.length; i++) {
      expect(Math.abs(contribs[i - 1].estimatedPnL)).toBeGreaterThanOrEqual(
        Math.abs(contribs[i].estimatedPnL)
      );
    }
  });

  it("返回最大盈利和最大亏损来源", async () => {
    const res = await request(app)
      .post("/api/portfolio/calculate")
      .send({
        mode: "SIMULATION",
        holdings: [
          { fundCode: "DEMO001", amount: 10000 },
          { fundCode: "DEMO007", amount: 8000 },
        ],
      });
    // DEMO001 should be gainer (0.52% tracking ~= positive), DEMO007 should be loser (-1.54%)
    expect(res.body.data.topGainer).toBeTruthy();
    expect(res.body.data.topLoser).toBeTruthy();
  });

  it("空持仓返回错误", async () => {
    const res = await request(app)
      .post("/api/portfolio/calculate")
      .send({ mode: "SIMULATION", holdings: [] });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it("非法金额返回错误", async () => {
    const res = await request(app)
      .post("/api/portfolio/calculate")
      .send({
        mode: "SIMULATION",
        holdings: [{ fundCode: "DEMO001", amount: -1 }],
      });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it("超大金额返回错误", async () => {
    const res = await request(app)
      .post("/api/portfolio/calculate")
      .send({
        mode: "SIMULATION",
        holdings: [{ fundCode: "DEMO001", amount: 200_000_000 }],
      });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it("未知基金返回错误", async () => {
    const res = await request(app)
      .post("/api/portfolio/calculate")
      .send({
        mode: "SIMULATION",
        holdings: [{ fundCode: "DOESNOTEXIST", amount: 10000 }],
      });
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it("缺少持仓字段返回校验错误", async () => {
    const res = await request(app)
      .post("/api/portfolio/calculate")
      .send({ mode: "SIMULATION" });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it("基金代码不能为空", async () => {
    const res = await request(app)
      .post("/api/portfolio/calculate")
      .send({
        mode: "SIMULATION",
        holdings: [{ fundCode: "", amount: 10000 }],
      });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});

// ──────── 异常处理 ────────

describe("404 处理", () => {
  it("不存在的路径返回404", async () => {
    const res = await request(app).get("/api/nonexistent");
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.errorCode).toBe("NOT_FOUND");
  });
});
