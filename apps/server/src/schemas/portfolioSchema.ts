import { z } from "zod";

export const holdingInputSchema = z.object({
  fundCode: z.string().min(1, "基金代码不能为空"),
  amount: z.number().positive("金额必须大于0").max(100_000_000, "金额不能超过1亿元"),
  firstBuyDate: z.string().optional(),
});

export const portfolioCalcSchema = z.object({
  mode: z.enum(["SIMULATION", "REAL"]),
  holdings: z.array(holdingInputSchema).min(1, "持仓列表不能为空").max(20, "单次最多计算20只基金"),
}).passthrough();

export const searchQuerySchema = z.object({
  keyword: z.string().optional().default(""),
});

export const fundCodeSchema = z.object({
  code: z.string().min(1),
});
