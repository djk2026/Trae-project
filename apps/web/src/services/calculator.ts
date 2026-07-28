/**
 * 前端工具函数
 * 核心计算逻辑已迁移至后端，前端仅保留展示辅助函数。
 */
import { EstimateDirection } from "@fund-explainer/shared";

/** 根据涨跌幅判断方向 */
export function classifyDirection(change: number): EstimateDirection {
  if (change > 0.01) return EstimateDirection.STRONG_UP;
  if (change > 0.001) return EstimateDirection.SLIGHT_UP;
  if (change < -0.01) return EstimateDirection.STRONG_DOWN;
  if (change < -0.001) return EstimateDirection.SLIGHT_DOWN;
  return EstimateDirection.FLAT;
}

/** 低可信度方向展示文本 */
export function getDirectionText(direction: EstimateDirection): string {
  switch (direction) {
    case EstimateDirection.STRONG_UP:
      return "预计大幅上涨";
    case EstimateDirection.SLIGHT_UP:
      return "预计小幅上涨";
    case EstimateDirection.FLAT:
      return "预计震荡";
    case EstimateDirection.SLIGHT_DOWN:
      return "预计小幅下跌";
    case EstimateDirection.STRONG_DOWN:
      return "预计大幅下跌";
    default:
      return "方向未知";
  }
}
