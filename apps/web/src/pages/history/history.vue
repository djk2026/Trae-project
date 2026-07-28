<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { apiClient } from "../../api/client";
import { usePortfolioStore } from "../../stores/portfolio";
import type { FundHistoryItem, DrawdownDayInfo, DailySnapshot } from "@fund-explainer/shared";
const store = usePortfolioStore();

// ──────── 组合总览数据 ────────
// 累计净投入：来自真实持仓（与今日动态一致）
// 累计收益：来自历史回顾 API 的逐日累乘计算
// 当前净值 = 累计净投入 + 累计收益（而非独立取值，保证一致性）

const totalNetInvestment = computed(() => store.portfolioResult?.totalAmount ?? 0);

const totalReturnAmount = computed(() => {
  const sum = funds.value.reduce((s, f) => s + (f.totalReturn ?? 0), 0);
  return Math.round(sum * 100) / 100;
});

const currentNetValue = computed(() =>
  Math.round((totalNetInvestment.value + totalReturnAmount.value) * 100) / 100
);

const totalReturnRate = computed(() =>
  totalNetInvestment.value > 0
    ? Math.round((totalReturnAmount.value / totalNetInvestment.value) * 10000) / 10000
    : 0
);

const dateRangeRef = ref("");

const holdingDays = ref(0);

// ──────── 历史回顾数据（来自 holding_history 表） ────────

const isLoading = ref(true);
const loadError = ref<string | null>(null);
const funds = ref<FundHistoryItem[]>([]);
const portfolioTotals = ref<{ date: string; totalValue: number; dailyTotalReturn: number }[]>([]);
const maxDrawdownDay = ref<DrawdownDayInfo | null>(null);

// ──────── 每日总资产分页 ────────

const portfolioExpanded = ref(true);
const portfolioPage = ref(1);
const portfolioPageSize = 5;

const portfolioTotalPages = computed(() =>
  Math.max(1, Math.ceil(portfolioTotals.value.length / portfolioPageSize))
);

const portfolioPageData = computed(() => {
  const start = (portfolioPage.value - 1) * portfolioPageSize;
  return portfolioTotals.value.slice(start, start + portfolioPageSize);
});

function goPortfolioPage(dir: -1 | 1) {
  const next = portfolioPage.value + dir;
  if (next >= 1 && next <= portfolioTotalPages.value) {
    portfolioPage.value = next;
  }
}

function togglePortfolio() {
  portfolioExpanded.value = !portfolioExpanded.value;
}

// ──────── 各基金独立折叠 & 分页 ────────

const fundExpandedMap = ref<Record<string, boolean>>({});
const fundPageMap = ref<Record<string, number>>({});
const fundPageSize = 5;

function isFundExpanded(fundCode: string): boolean {
  return fundExpandedMap.value[fundCode] !== false;
}

function toggleFund(fundCode: string) {
  const v = fundExpandedMap.value;
  v[fundCode] = v[fundCode] === false ? true : false;
}

function getFundPageData(f: FundHistoryItem): DailySnapshot[] {
  const page = fundPageMap.value[f.fundCode] || 1;
  const start = (page - 1) * fundPageSize;
  return f.dailySnapshots.slice(start, start + fundPageSize);
}

function getFundTotalPages(f: FundHistoryItem): number {
  return Math.max(1, Math.ceil(f.dailySnapshots.length / fundPageSize));
}

function goFundPage(fundCode: string, dir: -1 | 1) {
  const page = fundPageMap.value[fundCode] || 1;
  const total = getFundTotalPages(funds.value.find(ff => ff.fundCode === fundCode)!);
  const next = page + dir;
  if (next >= 1 && next <= total) {
    fundPageMap.value[fundCode] = next;
  }
}

function getFundPageKey(fundCode: string): number {
  return fundPageMap.value[fundCode] || 1;
}

function getFundPageTotalKey(fundCode: string): number {
  const f = funds.value.find(ff => ff.fundCode === fundCode);
  return f ? getFundTotalPages(f) : 1;
}

// ──────── 追加记录弹窗 ────────

const showRecordModal = ref(false);
const recordFundCode = ref("");
const recordOperationType = ref<"buy" | "sell">("buy");
const recordAmount = ref("");
const recordDate = ref("");

const fundOptions = computed(() => {
  return store.holdings
    .filter(h => h.mode === "REAL" || h.mode === "SIMULATION")
    .map(h => ({ code: h.fundCode, name: store.fundNames[h.fundCode] || h.fundCode }));
});

const fundSelectorExpanded = ref(false);
const isSubmitting = ref(false);

const selectedFundName = computed(() => {
  return fundOptions.value.find(f => f.code === recordFundCode.value)?.name || "请选择基金";
});

const todayStr = computed(() => new Date().toISOString().split("T")[0]);

function onRecordDateChange(e: { detail: { value: string } }) {
  recordDate.value = e.detail.value;
}

function selectFund(code: string) {
  recordFundCode.value = code;
  fundSelectorExpanded.value = false;
}

function openRecordModal() {
  recordAmount.value = "";
  recordDate.value = new Date().toISOString().split("T")[0];
  recordOperationType.value = "buy";
  recordFundCode.value = fundOptions.value.length > 0 ? fundOptions.value[0].code : "";
  fundSelectorExpanded.value = false;
  showRecordModal.value = true;
}

function closeRecordModal() {
  if (isSubmitting.value) return;
  showRecordModal.value = false;
  fundSelectorExpanded.value = false;
}

async function handleRecordSubmit() {
  if (isSubmitting.value) return;
  
  const amt = parseFloat(recordAmount.value);
  if (isNaN(amt) || amt <= 0) {
    uni.showToast({ title: "请输入有效金额", icon: "none" });
    return;
  }
  if (!recordDate.value.trim()) {
    uni.showToast({ title: "请选择日期", icon: "none" });
    return;
  }
  if (!recordFundCode.value) {
    uni.showToast({ title: "请选择基金", icon: "none" });
    return;
  }

  const fund = fundOptions.value.find(f => f.code === recordFundCode.value);
  const fundName = fund?.name || recordFundCode.value;
  const opType = recordOperationType.value;

  isSubmitting.value = true;
  try {
    await apiClient.recordHoldingOperation({
      fundCode: recordFundCode.value,
      fundName,
      amount: amt,
      operationType: opType,
      operationDate: recordDate.value.trim(),
    });

    // 更新实际持仓金额
    const holding = store.holdings.find(
      h => h.fundCode === recordFundCode.value && (h.mode === "REAL" || h.mode === "SIMULATION")
    );
    if (holding) {
      const newAmount = opType === "buy"
        ? holding.amount + amt
        : Math.max(0, holding.amount - amt);
      store.addHolding(recordFundCode.value, newAmount, fundName, holding.mode);

      // 同步更新 extendedHoldings 中的 confirmedAmount
      const ext = store.getExtendedHolding(recordFundCode.value);
      if (ext) {
        const baseAmount = ext?.confirmedAmount != null ? ext.confirmedAmount : holding.amount;
        const newConfirmed = opType === "buy"
          ? baseAmount + amt
          : Math.max(0, baseAmount - amt);
        store.updateExtendedHolding(recordFundCode.value, {
          ...ext,
          confirmedAmount: newConfirmed,
        });
      }
    }

    // 刷新历史数据（内部会同时刷新组合计算）
    uni.showToast({ title: "记录成功", icon: "success" });
    isSubmitting.value = false;
    closeRecordModal();
    loadHistory();
  } catch (err) {
    console.error("[handleRecordSubmit]", err);
    isSubmitting.value = false;
    uni.showToast({ title: "记录失败，请重试", icon: "none" });
  }
}

// ──────── 工具函数 ────────

function formatAmount(val: number): string {
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: "CNY",
    minimumFractionDigits: 2,
  }).format(val);
}

function formatSignedAmount(val: number): string {
  const sign = val >= 0 ? "+" : "";
  return sign + formatAmount(val);
}

function formatPercent(val: number | null | undefined): string {
  if (val == null || isNaN(val)) return "--";
  const sign = val >= 0 ? "+" : "";
  return sign + (val * 100).toFixed(2) + "%";
}

function pnlColor(val: number): string {
  if (val > 0) return "#E53E3E";
  if (val < 0) return "#07C160";
  return "#718096";
}

function getDayLabel(dateStr: string): string {
  const d = new Date(dateStr);
  const days = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  return days[d.getDay()];
}

// ──────── 加载 ────────

async function loadHistory() {
  isLoading.value = true;
  loadError.value = null;
  try {
    // 1. 从真实持仓构建 positions 数组
    const holdings = store.holdings.filter(h => h.mode === "REAL" || h.mode === "SIMULATION");
    const positions = holdings.map(h => {
      const ext = store.extendedHoldings[h.fundCode];
      return {
        fundCode: h.fundCode,
        fundName: store.fundNames[h.fundCode] || h.fundCode,
        amount: ext?.confirmedAmount ?? h.amount,
        firstBuyDate: ext?.firstBuyDate ?? new Date().toISOString().split("T")[0],
      };
    });

    if (positions.length === 0) {
      funds.value = [];
      portfolioTotals.value = [];
      maxDrawdownDay.value = null;
      return;
    }

    // 2. 并行加载组合计算（用于累计净投入）+ 历史回顾数据
    const [_, historyRes] = await Promise.all([
      store.fetchPortfolioCalculation(true),
      apiClient.getHistory(positions),
    ]);

    if (historyRes.success && historyRes.data) {
      const data = historyRes.data;
      funds.value = data.funds;
      portfolioTotals.value = data.portfolioDailyTotals;
      maxDrawdownDay.value = data.maxDrawdownDay;
      portfolioPage.value = 1;
      dateRangeRef.value = `${data.period.from} ~ ${data.period.to}`;

      if (data.funds.length > 0) {
        let earliest = data.funds[0].entryDate;
        for (const f of data.funds) {
          if (f.entryDate < earliest) earliest = f.entryDate;
        }
        const fromD = new Date(earliest);
        const toD = new Date(data.period.to);
        holdingDays.value = Math.max(0, Math.ceil((toD.getTime() - fromD.getTime()) / (1000 * 60 * 60 * 24)));
      }
    }
  } catch (err) {
    loadError.value = (err as Error).message || "加载失败";
  } finally {
    isLoading.value = false;
  }
}

function goBack() {
  uni.navigateBack();
}

onMounted(() => {
  loadHistory();
});
</script>

<template>
  <view class="page">
    <view class="nav">
      <view class="nav__back" @click="goBack">← 返回</view>
      <text class="nav__title">历史回顾</text>
      <view class="nav__right" @click="loadHistory">刷新</view>
    </view>

    <view v-if="isLoading" class="status">
      <text class="status__text">加载中...</text>
    </view>

    <view v-else-if="loadError" class="status status--error">
      <text class="status__text">{{ loadError }}</text>
    </view>

    <scroll-view v-else class="content" scroll-y>
      <!-- 组合总览 -->
      <view class="summary-card">
        <text class="summary-card__title">组合总览</text>
        <view class="summary-card__stats">
          <view class="summary-card__stat">
            <text class="summary-card__label">累计净投入</text>
            <text class="summary-card__value">{{ formatAmount(totalNetInvestment) }}</text>
          </view>
          <view class="summary-card__stat">
            <text class="summary-card__label">当前净值</text>
            <text class="summary-card__value">{{ formatAmount(currentNetValue) }}</text>
          </view>
          <view class="summary-card__stat">
            <text class="summary-card__label">累计收益</text>
            <text class="summary-card__value" :style="{ color: pnlColor(totalReturnAmount) }">
              {{ formatSignedAmount(totalReturnAmount) }}
            </text>
            <text class="summary-card__percent" :style="{ color: pnlColor(totalReturnAmount) }">
              {{ formatPercent(totalReturnRate) }}
            </text>
          </view>
        </view>
        <view class="summary-card__extra">
          <text class="summary-card__days">已持有 {{ holdingDays }} 天</text>
        </view>
        <text class="summary-card__range">{{ dateRangeRef }}</text>
      </view>

      <!-- 最大回撤日卡片 -->
      <view v-if="maxDrawdownDay" class="drawdown-card">
        <view class="drawdown-card__header">
          <text class="drawdown-card__title">最大回撤日</text>
          <text class="drawdown-card__date">{{ maxDrawdownDay.date }}</text>
        </view>
        <view class="drawdown-card__rows">
          <view class="drawdown-card__row">
            <text class="drawdown-card__row-label">当日下跌</text>
            <text
              class="drawdown-card__row-value"
              :style="{ color: pnlColor(maxDrawdownDay.dropAmount) }"
            >
              {{ formatSignedAmount(maxDrawdownDay.dropAmount) }}
              （{{ formatPercent(maxDrawdownDay.dropPercent) }}）
            </text>
          </view>
          <view class="drawdown-card__row">
            <text class="drawdown-card__row-label">前一日涨跌</text>
            <text
              class="drawdown-card__row-value"
              :style="{ color: pnlColor(maxDrawdownDay.prevDayChange) }"
            >
              {{ formatSignedAmount(maxDrawdownDay.prevDayChange) }}
              （{{ formatPercent(maxDrawdownDay.prevDayChangePercent) }}）
            </text>
          </view>
        </view>
      </view>

      <!-- 每日总资产明细 -->
      <text v-if="portfolioTotals.length > 0" class="section-title">每日总资产明细</text>
      <view v-if="portfolioTotals.length > 0" class="daily-total-card">
        <view class="daily-total-card__header">
          <view class="daily-total-card__toggle" @click="togglePortfolio">
            <text>{{ portfolioExpanded ? '收起 ▲' : '展开 ▼' }}</text>
          </view>
        </view>
        <view v-if="portfolioExpanded" class="daily-total-card__list">
          <view
            v-for="item in portfolioPageData"
            :key="item.date"
            class="daily-total-card__row"
          >
            <view class="daily-total-card__row-left">
              <text class="daily-total-card__date">{{ item.date.slice(5) }}</text>
              <text class="daily-total-card__weekday">{{ getDayLabel(item.date) }}</text>
            </view>
            <text class="daily-total-card__value">{{ formatAmount(item.totalValue) }}</text>
            <text
              class="daily-total-card__pnl"
              :style="{ color: pnlColor(item.dailyTotalReturn) }"
            >
              {{ formatSignedAmount(item.dailyTotalReturn) }}
            </text>
          </view>
        </view>
        <view v-if="portfolioExpanded && portfolioTotalPages > 1" class="daily-total-card__pager">
          <view
            class="daily-total-card__pager-btn"
            :class="{ 'daily-total-card__pager-btn--disabled': portfolioPage <= 1 }"
            @click="goPortfolioPage(-1)"
          >
            <text>← 上一页</text>
          </view>
          <text class="daily-total-card__pager-info">{{ portfolioPage }} / {{ portfolioTotalPages }}</text>
          <view
            class="daily-total-card__pager-btn"
            :class="{ 'daily-total-card__pager-btn--disabled': portfolioPage >= portfolioTotalPages }"
            @click="goPortfolioPage(1)"
          >
            <text>下一页 →</text>
          </view>
        </view>
      </view>

      <!-- 各基金明细 -->
      <view v-if="funds.length > 0" class="funds-section">
        <text class="section-title">各基金明细</text>
        <view
          v-for="f in funds"
          :key="f.fundCode"
          class="fund-card"
        >
          <view class="fund-card__header">
            <view>
              <text class="fund-card__name">{{ f.fundName }}</text>
            </view>
            <view class="fund-card__summary">
              <text class="fund-card__from">{{ formatAmount(f.cumulativeNetInvestment || f.initialAmount) }}</text>
              <text class="fund-card__arrow">→</text>
              <text class="fund-card__to">{{ formatAmount(f.latestValue) }}</text>
              <text
                class="fund-card__total-return"
                :style="{ color: pnlColor(f.totalReturn) }"
              >
                {{ formatPercent(f.totalReturnPercent) }}
              </text>
            </view>
          </view>
          <view class="fund-card__code-row">
            <text class="fund-card__code">{{ f.fundCode }}</text>
            <view class="fund-card__toggle" @click="toggleFund(f.fundCode)">
              <text>{{ isFundExpanded(f.fundCode) ? '收起 ▲' : '展开 ▼' }}</text>
            </view>
          </view>
          <view
            v-if="isFundExpanded(f.fundCode) && f.dailySnapshots.length > 0"
            class="fund-card__daily"
          >
            <view
              v-for="snap in getFundPageData(f)"
              :key="snap.date"
              class="fund-card__day"
            >
              <view class="fund-card__day-left">
                <text class="fund-card__day-date">{{ snap.date.slice(5) }}</text>
                <text class="fund-card__day-weekday">{{ getDayLabel(snap.date) }}</text>
              </view>
              <text class="fund-card__day-value">{{ formatAmount(snap.currentValue) }}</text>
              <text
                class="fund-card__day-pnl"
                :style="{ color: pnlColor(snap.dailyReturn) }"
              >
                {{ snap.dailyReturn >= 0 ? "+" : "" }}{{ formatAmount(snap.dailyReturn) }}
              </text>
            </view>
            <view v-if="getFundTotalPages(f) > 1" class="fund-card__pager">
              <view
                class="fund-card__pager-btn"
                :class="{ 'fund-card__pager-btn--disabled': getFundPageKey(f.fundCode) <= 1 }"
                @click="goFundPage(f.fundCode, -1)"
              >
                <text>← 上一页</text>
              </view>
              <text class="fund-card__pager-info">{{ getFundPageKey(f.fundCode) }} / {{ getFundPageTotalKey(f.fundCode) }}</text>
              <view
                class="fund-card__pager-btn"
                :class="{ 'fund-card__pager-btn--disabled': getFundPageKey(f.fundCode) >= getFundPageTotalKey(f.fundCode) }"
                @click="goFundPage(f.fundCode, 1)"
              >
                <text>下一页 →</text>
              </view>
            </view>
          </view>
          <view v-else-if="isFundExpanded(f.fundCode)" class="fund-card__empty">
            <text>暂无交易日数据</text>
          </view>
        </view>
      </view>

      <view v-if="funds.length === 0 && !isLoading" class="empty">
        <text class="empty__text">暂无持仓记录</text>
        <text class="empty__desc">在「持仓详情」页填写首次买入日期和金额后，将在此展示历史收益</text>
      </view>

      <!-- 底部占位（为悬浮按钮留空间） -->
      <view class="bottom-spacer" />
    </scroll-view>

    <!-- 悬浮按钮 -->
    <view v-if="!isLoading && !loadError" class="float-btn" @click="openRecordModal">
      <text class="float-btn__text">＋ 记录加仓/赎回</text>
    </view>

    <!-- 追加记录弹窗 -->
    <view v-if="showRecordModal" class="modal-mask" @click="closeRecordModal">
      <view class="modal-card" @click.stop>
        <text class="modal-card__title">记录加仓/赎回</text>

        <!-- 选择基金 -->
        <view class="form-group">
          <text class="form-group__label">选择基金 <text class="form-group__required">*</text></text>
          <view class="form-group__select-wrap" @click="fundSelectorExpanded = !fundSelectorExpanded">
            <text class="form-group__select-text">{{ selectedFundName }}</text>
            <text class="form-group__select-arrow">{{ fundSelectorExpanded ? '▲' : '▼' }}</text>
          </view>
          <view v-if="fundSelectorExpanded" class="fund-selector-dropdown">
            <view
              v-for="f in fundOptions"
              :key="f.code"
              class="fund-selector-dropdown__item"
              :class="{ 'fund-selector-dropdown__item--active': f.code === recordFundCode }"
              @click.stop="selectFund(f.code)"
            >
              <text class="fund-selector-dropdown__name">{{ f.name }}</text>
              <text v-if="f.code === recordFundCode" class="fund-selector-dropdown__check">✓</text>
            </view>
          </view>
        </view>

        <!-- 操作类型 -->
        <view class="modal-card__tabs">
          <view
            class="modal-card__tab"
            :class="{ 'modal-card__tab--active': recordOperationType === 'buy' }"
            @click="recordOperationType = 'buy'"
          >
            <text>买入</text>
          </view>
          <view
            class="modal-card__tab"
            :class="{ 'modal-card__tab--active': recordOperationType === 'sell' }"
            @click="recordOperationType = 'sell'"
          >
            <text>赎回</text>
          </view>
        </view>

        <!-- 日期 -->
        <view class="form-group">
          <text class="form-group__label">操作日期 <text class="form-group__required">*</text></text>
          <picker
            class="form-group__picker-wrap"
            mode="date"
            :value="recordDate"
            :end="todayStr"
            @change="onRecordDateChange"
          >
            <text class="form-group__picker-text">{{ recordDate || '请选择日期' }}</text>
          </picker>
        </view>

        <!-- 金额 -->
        <view class="form-group">
          <text class="form-group__label">金额 <text class="form-group__required">*</text></text>
          <view class="form-group__input-wrap">
            <text class="form-group__prefix">¥</text>
            <input
              v-model="recordAmount"
              class="form-group__input"
              type="digit"
              placeholder="请输入操作金额"
              placeholder-style="color: #A0AEC0"
            />
          </view>
        </view>

        <view class="modal-card__actions">
          <view class="modal-card__cancel" @click="closeRecordModal">
            <text>取消</text>
          </view>
          <view
            class="modal-card__confirm"
            :class="{ 'modal-card__confirm--disabled': isSubmitting }"
            @click="handleRecordSubmit"
          >
            <text>{{ isSubmitting ? '提交中...' : '确认记录' }}</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: #F5F5F5;
  display: flex;
  flex-direction: column;
  position: relative;
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 32rpx;
  background: #FFFFFF;
  flex-shrink: 0;

  &__back {
    font-size: 28rpx;
    color: #2B6FF2;
  }

  &__title {
    font-size: 32rpx;
    font-weight: 600;
    color: #1A1A2E;
  }

  &__right {
    font-size: 26rpx;
    color: #007AFF;
    padding: 4rpx 12rpx;
  }
}

.status {
  flex: 1;
  display: flex;
  justify-content: center;
  padding-top: 120rpx;

  &--error &__text {
    color: #E53E3E;
  }

  &__text {
    font-size: 28rpx;
    color: #A0AEC0;
  }
}

.content {
  flex: 1;
  padding: 20rpx 24rpx;
  padding-bottom: 140rpx;
  max-width: 430px;
  width: 100%;
  margin: 0 auto;
  box-sizing: border-box;
}

// ──────── 组合总览卡片 ────────

.summary-card {
  background: #FFFFFF;
  border-radius: 20rpx;
  padding: 32rpx 28rpx 24rpx;
  margin-bottom: 20rpx;

  &__title {
    font-size: 30rpx;
    font-weight: 700;
    color: #1A1A2E;
    display: block;
    text-align: center;
    margin-bottom: 24rpx;
  }

  &__stats {
    display: flex;
    justify-content: space-around;
    gap: 8rpx;
  }

  &__stat {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8rpx;
    flex: 1;
    min-width: 0;
    overflow: hidden;
  }

  &__label {
    font-size: 22rpx;
    color: #A0AEC0;
    white-space: nowrap;
  }

  &__value {
    font-size: 30rpx;
    font-weight: 700;
    color: #1A1A2E;
    white-space: nowrap;
  }

  &__percent {
    font-size: 22rpx;
    font-weight: 600;
    white-space: nowrap;
  }

  &__extra {
    display: flex;
    justify-content: center;
    margin-top: 20rpx;
  }

  &__days {
    font-size: 24rpx;
    color: #2B6FF2;
    font-weight: 500;
    background: #EBF2FF;
    padding: 8rpx 24rpx;
    border-radius: 30rpx;
  }

  &__range {
    display: block;
    text-align: center;
    margin-top: 14rpx;
    font-size: 20rpx;
    color: #C0C0C0;
  }
}

// ──────── 最大回撤日卡片 ────────

.section-title {
  font-size: 26rpx;
  font-weight: 600;
  color: #718096;
  margin-bottom: 12rpx;
  padding-left: 8rpx;
  display: block;
}

.drawdown-card {
  background: #F0FFF4;
  border-radius: 20rpx;
  padding: 24rpx 28rpx;
  margin-bottom: 20rpx;
  border-left: 6rpx solid #07C160;

  &__header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16rpx;
  }

  &__title {
    font-size: 28rpx;
    font-weight: 700;
    color: #00873E;
  }

  &__date {
    font-size: 26rpx;
    font-weight: 700;
    color: #00873E;
  }

  &__rows {
    display: flex;
    flex-direction: column;
    gap: 12rpx;
  }

  &__row {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  &__row-label {
    font-size: 24rpx;
    color: #718096;
  }

  &__row-value {
    font-size: 26rpx;
    font-weight: 600;
    color: #1A1A2E;
    text-align: right;
    flex: 1;
  }
}

// ──────── 每日总资产明细 ────────

.daily-total-card {
  background: #FFFFFF;
  border-radius: 20rpx;
  padding: 24rpx 28rpx;
  margin-bottom: 20rpx;

  &__header {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    margin-bottom: 12rpx;
  }

  &__toggle {
    font-size: 24rpx;
    color: #2B6FF2;
    padding: 4rpx 12rpx;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 0;
  }

  &__row {
    display: flex;
    align-items: center;
    padding: 16rpx 0;
    border-bottom: 1rpx solid #F7FAFC;

    &:last-child {
      border-bottom: none;
    }
  }

  &__row-left {
    width: 130rpx;
    display: flex;
    align-items: center;
    gap: 8rpx;
    flex-shrink: 0;
  }

  &__date {
    font-size: 24rpx;
    color: #4A5568;
    font-weight: 500;
  }

  &__weekday {
    font-size: 20rpx;
    color: #A0AEC0;
  }

  &__value {
    flex: 1;
    text-align: center;
    font-size: 26rpx;
    color: #1A1A2E;
    font-weight: 600;
  }

  &__pnl {
    width: 150rpx;
    text-align: right;
    font-size: 26rpx;
    font-weight: 600;
    flex-shrink: 0;
  }

  &__pager {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 20rpx;
    margin-top: 8rpx;
    border-top: 1rpx solid #F0F0F0;
  }

  &__pager-btn {
    font-size: 24rpx;
    color: #2B6FF2;
    padding: 8rpx 16rpx;

    &--disabled {
      color: #C0C0C0;
    }
  }

  &__pager-info {
    font-size: 24rpx;
    color: #718096;
  }
}

// ──────── 各基金明细 ────────

.funds-section {
  margin-bottom: 16rpx;
}

.fund-card {
  background: #FFFFFF;
  border-radius: 20rpx;
  padding: 24rpx;
  margin-bottom: 16rpx;

  &__header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 16rpx;
    padding-bottom: 16rpx;
    border-bottom: 1rpx solid #F0F0F0;
    gap: 16rpx;
  }

  &__name {
    font-size: 28rpx;
    font-weight: 700;
    color: #1A1A2E;
    display: block;
    margin-bottom: 4rpx;
  }

  &__code {
    font-size: 22rpx;
    color: #A0AEC0;
  }

  &__code-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 4rpx;
  }

  &__toggle {
    font-size: 22rpx;
    color: #2B6FF2;
  }

  &__summary {
    display: flex;
    align-items: center;
    gap: 6rpx;
    flex-shrink: 0;
    flex-wrap: wrap;
    justify-content: flex-end;
  }

  &__from {
    font-size: 26rpx;
    font-weight: 700;
    color: #1A1A2E;
  }

  &__arrow {
    font-size: 26rpx;
    font-weight: 700;
    color: #1A1A2E;
  }

  &__to {
    font-size: 26rpx;
    font-weight: 700;
    color: #1A1A2E;
  }

  &__total-return {
    font-size: 24rpx;
    font-weight: 600;
  }

  &__daily {
    display: flex;
    flex-direction: column;
    gap: 10rpx;
  }

  &__day {
    display: flex;
    align-items: center;
    padding: 8rpx 0;
    border-bottom: 1rpx solid #F7FAFC;

    &:last-child {
      border-bottom: none;
    }
  }

  &__day-left {
    width: 130rpx;
    display: flex;
    align-items: center;
    gap: 8rpx;
    flex-shrink: 0;
  }

  &__day-date {
    font-size: 24rpx;
    color: #4A5568;
    font-weight: 500;
  }

  &__day-weekday {
    font-size: 20rpx;
    color: #A0AEC0;
  }

  &__day-value {
    flex: 1;
    text-align: center;
    font-size: 24rpx;
    color: #1A1A2E;
    font-weight: 600;
  }

  &__day-pnl {
    width: 150rpx;
    text-align: right;
    font-size: 24rpx;
    font-weight: 600;
    flex-shrink: 0;
  }

  &__empty {
    padding: 16rpx 0;
    text-align: center;

    text {
      font-size: 24rpx;
      color: #A0AEC0;
    }
  }

  &__pager {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 16rpx;
    margin-top: 8rpx;
    border-top: 1rpx solid #F0F0F0;
  }

  &__pager-btn {
    font-size: 22rpx;
    color: #2B6FF2;
    padding: 6rpx 12rpx;

    &--disabled {
      color: #C0C0C0;
    }
  }

  &__pager-info {
    font-size: 22rpx;
    color: #718096;
  }
}

// ──────── 空状态 ────────

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 80rpx 0;
  gap: 12rpx;

  &__text {
    font-size: 28rpx;
    color: #A0AEC0;
  }

  &__desc {
    font-size: 22rpx;
    color: #C0C0C0;
  }
}

.bottom-spacer {
  height: 48rpx;
}

// ──────── 悬浮按钮 ────────

.float-btn {
  position: fixed;
  bottom: 56rpx;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  height: 84rpx;
  padding: 0 44rpx;
  background: linear-gradient(135deg, #2B6FF2, #4A8EFF);
  border-radius: 42rpx;
  box-shadow: 0 8rpx 28rpx rgba(43, 111, 242, 0.35);
  z-index: 100;

  &__text {
    font-size: 28rpx;
    color: #FFFFFF;
    font-weight: 600;
  }
}

// ──────── 弹窗 ────────

.modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-card {
  width: 600rpx;
  max-width: 90vw;
  background: #FFFFFF;
  border-radius: 24rpx;
  padding: 36rpx 32rpx;
  margin: 0 24rpx;

  &__title {
    font-size: 32rpx;
    font-weight: 700;
    color: #1A1A2E;
    display: block;
    text-align: center;
    margin-bottom: 28rpx;
  }

  &__tabs {
    display: flex;
    gap: 16rpx;
    margin-bottom: 28rpx;
  }

  &__tab {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 72rpx;
    background: #F7FAFC;
    border-radius: 16rpx;
    border: 2rpx solid #EDF2F7;
    font-size: 26rpx;
    color: #718096;
    font-weight: 500;

    &--active {
      background: #EBF2FF;
      border-color: #2B6FF2;
      color: #2B6FF2;
      font-weight: 600;
    }
  }

  &__actions {
    display: flex;
    gap: 20rpx;
    margin-top: 32rpx;
  }

  &__cancel {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 80rpx;
    background: #F7FAFC;
    border-radius: 16rpx;
    font-size: 28rpx;
    color: #718096;
    font-weight: 500;
  }

  &__confirm {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 80rpx;
    background: #2B6FF2;
    border-radius: 16rpx;
    font-size: 28rpx;
    color: #FFFFFF;
    font-weight: 600;

    &--disabled {
      background: #A0C4FF;
      pointer-events: none;
    }
  }
}

// ──────── 表单 ────────

.form-group {
  margin-bottom: 24rpx;

  &__label {
    font-size: 26rpx;
    font-weight: 500;
    color: #2D3748;
    display: block;
    margin-bottom: 10rpx;
  }

  &__required {
    color: #E53E3E;
  }

  &__input-wrap {
    display: flex;
    align-items: center;
    background: #F7FAFC;
    border-radius: 16rpx;
    padding: 0 24rpx;
    height: 80rpx;
    border: 2rpx solid #EDF2F7;
  }

  &__prefix {
    font-size: 28rpx;
    color: #718096;
    margin-right: 12rpx;
    font-weight: 500;
  }

  &__input {
    flex: 1;
    font-size: 28rpx;
    color: #1A1A2E;
    height: 80rpx;
    line-height: 80rpx;

    &--picker {
      color: #1A1A2E;
    }
  }

  &__select-wrap {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: #F7FAFC;
    border-radius: 16rpx;
    padding: 0 24rpx;
    height: 80rpx;
    border: 2rpx solid #EDF2F7;
  }

  &__select-text {
    font-size: 28rpx;
    color: #1A1A2E;
  }

  &__select-arrow {
    font-size: 22rpx;
    color: #A0AEC0;
    margin-left: 12rpx;
  }

  &__picker-wrap {
    display: flex;
    align-items: center;
    background: #F7FAFC;
    border-radius: 16rpx;
    padding: 0 24rpx;
    height: 80rpx;
    border: 2rpx solid #EDF2F7;
  }

  &__picker-text {
    font-size: 28rpx;
    color: #1A1A2E;
  }
}

// ──────── 基金选择下拉 ────────

.fund-selector-dropdown {
  margin-top: 8rpx;
  background: #FFFFFF;
  border-radius: 16rpx;
  border: 2rpx solid #EDF2F7;
  overflow: hidden;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.08);

  &__item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 20rpx 24rpx;
    border-bottom: 1rpx solid #F0F0F0;

    &:last-child {
      border-bottom: none;
    }

    &--active {
      background: #EBF2FF;
    }
  }

  &__name {
    font-size: 28rpx;
    color: #1A1A2E;
  }

  &__check {
    font-size: 24rpx;
    color: #2B6FF2;
    font-weight: 600;
  }
}
</style>
