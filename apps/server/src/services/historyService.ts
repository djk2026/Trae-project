import { getDb } from "../database/connection";
import type { HoldingRecord, FundHistoryItem, DailySnapshot, HistoryResponse, DrawdownDayInfo } from "@fund-explainer/shared";

interface EtfDailyRow {
  trade_date: string;
  change_percent: number | null;
}

export class HistoryService {
  /** 记录一笔操作（买入或赎回），存在则更新金额，不存在则插入 */
  recordOperation(op: {
    fundCode: string;
    fundName: string;
    amount: number;
    operationType: "buy" | "sell";
    operationDate: string;
  }): void {
    const db = getDb();
    const existing = db.prepare(
      "SELECT id FROM holding_history WHERE fund_code = ? AND operation_date = ? AND operation_type = ?"
    ).get(op.fundCode, op.operationDate, op.operationType) as { id: number } | undefined;

    if (existing) {
      db.prepare(
        "UPDATE holding_history SET fund_name = ?, amount = ?, initial_amount = ? WHERE id = ?"
      ).run(op.fundName, op.amount, op.amount, existing.id);
    } else {
      db.prepare(
        "INSERT INTO holding_history (fund_code, fund_name, amount, operation_type, operation_date, initial_amount, entry_date) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).run(op.fundCode, op.fundName, op.amount, op.operationType, op.operationDate, op.amount, op.operationDate);
    }
  }

  /** 清除指定基金的所有操作记录（重新添加持仓时调用） */
  clearFundRecords(fundCode: string): void {
    const db = getDb();
    db.prepare("DELETE FROM holding_history WHERE fund_code = ?").run(fundCode);
  }

  /** 兼容旧版 V1 调用 */
  recordEntry(entry: { fundCode: string; fundName: string; initialAmount: number; entryDate: string }): void {
    this.recordOperation({
      fundCode: entry.fundCode,
      fundName: entry.fundName,
      amount: entry.initialAmount,
      operationType: "buy",
      operationDate: entry.entryDate,
    });
  }

  /** 获取某基金的所有操作记录 */
  getRecords(fundCode: string): HoldingRecord[] {
    const db = getDb();
    return db.prepare(
      `SELECT id, fund_code AS fundCode, fund_name AS fundName,
              amount, operation_type AS operationType, operation_date AS operationDate
       FROM holding_history WHERE fund_code = ? ORDER BY operation_date ASC`
    ).all(fundCode) as HoldingRecord[];
  }

  /** 获取所有操作记录 */
  getAllRecords(): HoldingRecord[] {
    const db = getDb();
    return db.prepare(
      `SELECT id, fund_code AS fundCode, fund_name AS fundName,
              amount, operation_type AS operationType, operation_date AS operationDate
       FROM holding_history ORDER BY operation_date DESC`
    ).all() as HoldingRecord[];
  }

  /** 计算历史回顾 — 从客户端传入的真实持仓出发，基于 ETF 历史涨跌幅逐日累乘 */
  getHistory(
    positions: { fundCode: string; fundName: string; amount: number; firstBuyDate: string }[],
    fromDate?: string,
    toDate?: string
  ): HistoryResponse {
    const db = getDb();

    if (!toDate) {
      const bjOffset = 8 * 60 * 60 * 1000;
      const bjNow = new Date(Date.now() + bjOffset);
      toDate = bjNow.toISOString().split("T")[0];
    }

    const funds: FundHistoryItem[] = [];
    const dateValueMap = new Map<string, number>();
    // 记录每只基金的操作摘要，用于组合总资产首日参照点计算
    const fundOpsSummary = new Map<string, { initialAmount: number; sortedOps: HoldingRecord[] }>();

    let globalFrom = fromDate;
    let globalTo = toDate;
    let earliestBuyDate = "";

    for (const pos of positions) {
      const fundCode = pos.fundCode;
      const fundName = pos.fundName;
      const amount = pos.amount;
      const firstBuyDate = pos.firstBuyDate;

      const effectiveFrom = fromDate && fromDate > firstBuyDate ? fromDate : firstBuyDate;

      let rows = db.prepare(
        `SELECT trade_date, change_percent FROM etf_historical_data
         WHERE fund_code = ? AND trade_date >= ? AND trade_date <= ?
         ORDER BY trade_date ASC`
      ).all(fundCode, effectiveFrom || toDate, toDate) as EtfDailyRow[];

      // 如果指定日期范围内没有数据（如 firstBuyDate 是周末/未来），
      // 回退到查询该基金的全部历史数据
      const needFallback = rows.length === 0;
      if (needFallback) {
        rows = db.prepare(
          `SELECT trade_date, change_percent FROM etf_historical_data
           WHERE fund_code = ? AND trade_date <= ?
           ORDER BY trade_date ASC`
        ).all(fundCode, toDate) as EtfDailyRow[];
      }

      // 实际使用的起始日期：如果回退就用最早可用数据日
      const effectiveEntryDate = needFallback && rows.length > 0
        ? rows[0].trade_date
        : firstBuyDate;

      if (effectiveEntryDate < (earliestBuyDate || "9999")) {
        earliestBuyDate = effectiveEntryDate;
      }
      if (!globalFrom || effectiveEntryDate < globalFrom) {
        globalFrom = effectiveEntryDate;
      }

      // 获取该基金的加仓/赎回操作记录
      const ops = this.getRecords(fundCode)
        .sort((a, b) => a.operationDate.localeCompare(b.operationDate));

      // 如果没有操作记录：全部金额按 firstBuyDate 一次性投入（向后兼容）
      const hasOps = ops.length > 0;
      const netOps = hasOps
        ? ops.reduce((sum, op) => sum + (op.operationType === "buy" ? op.amount : -op.amount), 0)
        : 0;
      const initialAmount = hasOps ? (amount - netOps) : amount;

      // 存储操作摘要，供组合总资产计算使用
      fundOpsSummary.set(fundCode, { initialAmount, sortedOps: ops });

      // 按买入起始金额 × 逐日涨跌幅累乘
      const fundDateMap = new Map<string, number>();
      const buyFrom = effectiveEntryDate;
      let dataUsed = false;

      if (!hasOps) {
        // 无操作记录：全部金额从 firstBuyDate 开始累乘
        let currentValue = amount;
        for (const row of rows) {
          if (row.trade_date < buyFrom) continue;
          const pct = row.change_percent ?? 0;
          currentValue = currentValue * (1 + pct);
          fundDateMap.set(row.trade_date, currentValue);
          dataUsed = true;
        }
      } else {
        // 有操作记录：按时间线逐日计算
        // 初始本金先投入，后续操作在各自日期加入/扣减
        let runningValue = 0;
        let opIdx = 0;

        for (const row of rows) {
          const tradeDate = row.trade_date;
          if (tradeDate < buyFrom) continue;

          // 首个交易日投入初始本金
          if (runningValue === 0 && initialAmount > 0) {
            runningValue = initialAmount;
          }

          // 将该交易日及之前的加仓/赎回操作应用到本金
          while (opIdx < ops.length && ops[opIdx].operationDate <= tradeDate) {
            const op = ops[opIdx];
            const delta = op.operationType === "buy" ? op.amount : -op.amount;
            runningValue += delta;
            opIdx++;
          }

          if (runningValue > 0) {
            const pct = row.change_percent ?? 0;
            runningValue = runningValue * (1 + pct);
            fundDateMap.set(tradeDate, runningValue);
            dataUsed = true;
          }
        }

        // 兜底：尚未处理的操作记录（最后交易日之后的）
        while (opIdx < ops.length) {
          const op = ops[opIdx];
          const delta = op.operationType === "buy" ? op.amount : -op.amount;
          runningValue += delta;
          opIdx++;
        }
      }

      // 如果没有任何历史数据：兜底
      if (!dataUsed || rows.length === 0) {
        fundDateMap.set(firstBuyDate, amount);
      }

      // 生成该基金的 DailySnapshot
      const snapshots: DailySnapshot[] = [];
      const sortedDates = Array.from(fundDateMap.keys()).sort();
      // 起始参照点：初始本金 + 首个交易日及之前的操作金额
      let prevFundValue = initialAmount;
      if (hasOps && sortedDates.length > 0) {
        const firstDate = sortedDates[0];
        for (const op of ops) {
          if (op.operationDate <= firstDate) {
            prevFundValue += op.operationType === "buy" ? op.amount : -op.amount;
          }
        }
      }

      for (const date of sortedDates) {
        const cv = Math.round(fundDateMap.get(date)! * 100) / 100;
        const dailyReturn = Math.round((cv - prevFundValue) * 100) / 100;

        snapshots.push({
          date,
          currentValue: cv,
          dailyReturn,
          dailyReturnPercent: prevFundValue > 0 ? (cv - prevFundValue) / prevFundValue : 0,
        });

        const existing = dateValueMap.get(date) || 0;
        dateValueMap.set(date, existing + cv);

        prevFundValue = cv;
      }

      // 兜底：如果没有任何快照
      if (snapshots.length === 0) {
        snapshots.push({
          date: firstBuyDate,
          currentValue: amount,
          dailyReturn: 0,
          dailyReturnPercent: 0,
        });
        const existing = dateValueMap.get(firstBuyDate) || 0;
        dateValueMap.set(firstBuyDate, existing + amount);
      }

      const latestValue = snapshots.length > 0 ? snapshots[snapshots.length - 1].currentValue : amount;
      const totalReturn = latestValue - amount;

      funds.push({
        fundCode,
        fundName,
        initialAmount: amount,
        entryDate: effectiveEntryDate,
        dailySnapshots: snapshots,
        totalReturn: Math.round(totalReturn * 100) / 100,
        totalReturnPercent: amount > 0 ? Math.round((totalReturn / amount) * 10000) / 10000 : 0,
        latestValue,
        cumulativeNetInvestment: amount,
      });
    }

    // 按日期排序组合总资产
    const portfolioDailyTotals: { date: string; totalValue: number; dailyTotalReturn: number }[] = [];
    const sortedDates = Array.from(dateValueMap.keys()).sort();
    // 多基金不同起始日 + 中途操作场景：
    // 首日参照点 = 该日已启动基金的实际已投入金额（初始 + 该日及之前操作）
    // 后续每日参照点为前一日的总净值
    let isFirst = true;
    let prevTotal = 0;
    for (let i = 0; i < sortedDates.length; i++) {
      const date = sortedDates[i];
      const totalValue = Math.round(dateValueMap.get(date)! * 100) / 100;
      if (isFirst) {
        let activeSum = 0;
        for (const pos of positions) {
          if (pos.firstBuyDate > date) continue;
          const summary = fundOpsSummary.get(pos.fundCode);
          if (summary) {
            // 从0开始累加该日及之前的操作金额，不使用 initialAmount（可能存在多次买卖致其失真）
            let invested = 0;
            for (const op of summary.sortedOps) {
              if (op.operationDate <= date) {
                invested += op.operationType === "buy" ? op.amount : -op.amount;
              }
            }
            activeSum += invested;
          } else {
            activeSum += pos.amount;
          }
        }
        prevTotal = activeSum;
        isFirst = false;
      }
      const dailyTotalReturn = Math.round((totalValue - prevTotal) * 100) / 100;
      portfolioDailyTotals.push({ date, totalValue, dailyTotalReturn });
      prevTotal = totalValue;
    }

    // 计算最大回撤日
    let maxDrawdownDay: DrawdownDayInfo | null = null;

    if (portfolioDailyTotals.length > 0) {
      // 找到 dailyTotalReturn 最小（最负）的那天
      const sortedByReturn = [...portfolioDailyTotals].sort((a, b) => a.dailyTotalReturn - b.dailyTotalReturn);
      const worst = sortedByReturn[0];

      if (worst.dailyTotalReturn < 0) {
        const worstIdx = portfolioDailyTotals.findIndex(p => p.date === worst.date);

        // 前一天涨跌
        const prevDayChange = worstIdx > 0 ? portfolioDailyTotals[worstIdx - 1].dailyTotalReturn : 0;
        const prevDayChangePercent = worstIdx > 1
          ? (portfolioDailyTotals[worstIdx - 2].totalValue > 0
            ? Math.round((prevDayChange / portfolioDailyTotals[worstIdx - 2].totalValue) * 10000) / 10000
            : 0)
          : 0;

        // 近一周（前5个交易日）日均涨跌
        const startIdx = Math.max(0, worstIdx - 5);
        const prevDays = portfolioDailyTotals.slice(startIdx, worstIdx);
        const weekAvgChange = prevDays.length > 0
          ? Math.round((prevDays.reduce((s, d) => s + d.dailyTotalReturn, 0) / prevDays.length) * 100) / 100
          : 0;

        const prevTotalValue = worstIdx > 0 ? portfolioDailyTotals[worstIdx - 1].totalValue : worst.totalValue - worst.dailyTotalReturn;
        const dropPercent = prevTotalValue > 0 ? Math.round((worst.dailyTotalReturn / prevTotalValue) * 10000) / 10000 : 0;

        maxDrawdownDay = {
          date: worst.date,
          dropAmount: Math.round(worst.dailyTotalReturn * 100) / 100,
          dropPercent,
          prevDayChange,
          prevDayChangePercent,
          weekAvgChange,
        };
      }
    }

    return {
      period: { from: globalFrom || toDate, to: toDate },
      funds,
      portfolioDailyTotals,
      maxDrawdownDay,
    };
  }
}
