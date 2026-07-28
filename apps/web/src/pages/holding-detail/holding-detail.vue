<script setup lang="ts">
import { ref, computed } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import { usePortfolioStore, type ExtendedHoldingData } from "../../stores/portfolio";
import type { FundDetail, FundEstimate } from "@fund-explainer/shared";
import { EstimateConfidence, SupportLevel } from "@fund-explainer/shared";
import { apiClient } from "../../api/client";
import DataSourceStatus from "../../components/DataSourceStatus.vue";

const store = usePortfolioStore();

// ──────── 路由参数 ────────

const fundCode = ref("");
const amount = ref(0);
const mode = ref<string>("SIMULATION");

// ──────── 数据状态 ────────

const fund = ref<FundDetail | null>(null);
const estimate = ref<FundEstimate | null>(null);
const isLoading = ref(false);
const loadError = ref<string | null>(null);

// ──────── 可编辑字段 ────────

const confirmedAmount = ref("");
const shares = ref("");
const netInvestment = ref("");
const averageCost = ref("");
const firstBuyDate = ref("");
const note = ref("");
const groupName = ref("");

// ──────── 追加记录弹窗 ────────

const showRecordModal = ref(false);
const recordOperationType = ref<"buy" | "sell">("buy");
const recordAmount = ref("");
const recordDate = ref("");

function openRecordModal() {
  recordAmount.value = "";
  recordDate.value = new Date().toISOString().split("T")[0];
  recordOperationType.value = "buy";
  showRecordModal.value = true;
}

function closeRecordModal() {
  showRecordModal.value = false;
}

async function handleRecordSubmit() {
  const amt = parseFloat(recordAmount.value);
  if (isNaN(amt) || amt <= 0) {
    uni.showToast({ title: "请输入有效金额", icon: "none" });
    return;
  }
  if (!recordDate.value.trim()) {
    uni.showToast({ title: "请选择日期", icon: "none" });
    return;
  }

  const fundName = fund.value?.name || fundCode.value;
  try {
    await apiClient.recordHoldingOperation({
      fundCode: fundCode.value,
      fundName,
      amount: amt,
      operationType: recordOperationType.value,
      operationDate: recordDate.value.trim(),
    });
    // 刷新组合计算和页面数据
    await store.fetchPortfolioCalculation(true);
    await loadData(fundCode.value);
    uni.showToast({ title: "记录成功", icon: "success" });
    closeRecordModal();
  } catch {
    uni.showToast({ title: "记录失败，请重试", icon: "none" });
  }
}

// ──────── 计算属性 ────────

const expectedPnL = computed(() => {
  // 优先使用组合计算结果（基于累计净值的准确收益）
  const contrib = store.portfolioResult?.contributions.find(c => c.fundCode === fundCode.value);
  if (contrib) return contrib.estimatedPnL;
  // 兜底：本地估算
  const pct = estimate.value?.estimatedChangePercent;
  if (pct == null || amount.value <= 0) return null;
  return amount.value * pct;
});

const formattedExpectedPnL = computed(() => {
  if (expectedPnL.value == null) return "--";
  return formatAmount(expectedPnL.value);
});

const estimatedChangeText = computed(() => {
  const pct = estimate.value?.estimatedChangePercent;
  if (pct == null) return "--";
  const sign = pct > 0 ? "+" : "";
  return `${sign}${(pct * 100).toFixed(2)}%`;
});

const pnlColor = computed(() => {
  const val = expectedPnL.value;
  if (val == null) return "#718096";
  if (val > 0) return "#E53E3E";
  if (val < 0) return "#07C160";
  return "#718096";
});

const estimateColor = computed(() => {
  const pct = estimate.value?.estimatedChangePercent;
  if (pct == null) return "#718096";
  if (pct > 0) return "#E53E3E";
  if (pct < 0) return "#07C160";
  return "#718096";
});

// ──────── 工具函数 ────────

function formatAmount(val: number): string {
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: "CNY",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);
}

function typeLabel(type: string): string {
  const map: Record<string, string> = {
    STOCK: "股票型",
    MIXED: "混合型",
    BOND: "债券型",
    INDEX: "指数型",
    QDII: "QDII",
    MONEY: "货币型",
  };
  return map[type] || type;
}

function confidenceLabel(c?: EstimateConfidence): string {
  switch (c) {
    case EstimateConfidence.HIGH:
      return "高精度";
    case EstimateConfidence.MEDIUM:
      return "中等精度";
    case EstimateConfidence.LOW:
      return "低精度";
    case EstimateConfidence.UNSUPPORTED:
      return "不支持估算";
    default:
      return "--";
  }
}

function confidenceColor(c?: EstimateConfidence): string {
  switch (c) {
    case EstimateConfidence.HIGH:
      return "#07C160";
    case EstimateConfidence.MEDIUM:
      return "#ED8936";
    case EstimateConfidence.LOW:
      return "#E53E3E";
    default:
      return "#A0AEC0";
  }
}

function supportLevelLabel(level?: SupportLevel): string {
  switch (level) {
    case SupportLevel.SUPPORTED:
      return "支持";
    case SupportLevel.DIRECTION_ONLY:
      return "仅方向";
    case SupportLevel.EXPERIMENTAL:
      return "实验性";
    case SupportLevel.UNSUPPORTED:
      return "不支持";
    default:
      return "--";
  }
}

// Using formatBeijingTime from utils/format instead of local formatDate

// ──────── 生命周期 ────────

onLoad((options: Record<string, string> | undefined) => {
  if (options?.fundCode) {
    fundCode.value = options.fundCode;
    amount.value = parseFloat(options.amount || "0");
    mode.value = options.mode || "SIMULATION";
    loadData(options.fundCode);
  }
});

async function loadData(code: string) {
  isLoading.value = true;
  loadError.value = null;

  try {
    const [detailRes, estimateRes] = await Promise.all([
      apiClient.getFundDetail(code),
      apiClient.getFundEstimate(code),
    ]);

    if (detailRes.success) {
      fund.value = detailRes.data;
    } else {
      loadError.value = detailRes.message || "获取基金详情失败";
    }

    if (estimateRes.success) {
      estimate.value = estimateRes.data;
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "网络请求失败";
    if (msg.includes("request:fail") || msg.includes("Network")) {
      loadError.value = "无法连接后端服务，请检查后端是否已启动。";
    } else {
      loadError.value = msg;
    }
  } finally {
    isLoading.value = false;
  }

  // 加载已有扩展数据
  loadExtendedData(code);
}

function loadExtendedData(code: string) {
  const ext = store.getExtendedHolding(code);
  if (ext) {
    // URL 传入的 amount 是最新的（已通过合并汇总/金额页同步），优先使用
    confirmedAmount.value = amount.value > 0 ? String(amount.value) : String(ext.confirmedAmount);
    shares.value = ext.shares != null ? String(ext.shares) : "";
    netInvestment.value = ext.netInvestment != null ? String(ext.netInvestment) : "";
    averageCost.value = ext.averageCost != null ? String(ext.averageCost) : "";
    firstBuyDate.value = ext.firstBuyDate || "";
    note.value = ext.note || "";
    groupName.value = ext.groupName || "";
  } else {
    // 默认以传入 amount 作为确认持有金额
    if (amount.value > 0) {
      confirmedAmount.value = String(amount.value);
    }
  }
}

// ──────── 操作 ────────

function goBack() {
  uni.navigateBack();
}

async function handleSave() {
  // 校验
  const confirmed = parseFloat(confirmedAmount.value);
  if (isNaN(confirmed) || confirmed <= 0) {
    uni.showToast({ title: "请输入有效的持有金额", icon: "none" });
    return;
  }

  const data: ExtendedHoldingData = {
    confirmedAmount: confirmed,
  };

  const sharesVal = parseFloat(shares.value);
  if (!isNaN(sharesVal) && sharesVal > 0) data.shares = sharesVal;

  const netInvVal = parseFloat(netInvestment.value);
  if (!isNaN(netInvVal) && netInvVal > 0) data.netInvestment = netInvVal;

  const costVal = parseFloat(averageCost.value);
  if (!isNaN(costVal) && costVal > 0) data.averageCost = costVal;

  if (firstBuyDate.value.trim()) data.firstBuyDate = firstBuyDate.value.trim();
  if (note.value.trim()) data.note = note.value.trim();
  if (groupName.value.trim()) data.groupName = groupName.value.trim();

  store.updateExtendedHolding(fundCode.value, data);

  // 原子替换同代码的全部持仓为一条新持仓（避免 remove+add 之间的竞态）
  const fundName = fund.value?.name || fundCode.value;
  store.replaceHolding(fundCode.value, confirmed, fundName, mode.value as any);

  // 记录入场到后端，用于历史回顾
  const entryDate = firstBuyDate.value.trim() || new Date().toISOString().split("T")[0];
  apiClient.recordHoldingEntry({
    fundCode: fundCode.value,
    fundName,
    initialAmount: confirmed,
    entryDate,
  }).catch(() => {});

  uni.showToast({ title: "保存成功", icon: "success" });
  setTimeout(() => {
    uni.navigateBack();
  }, 500);
}

function handleDelete() {
  uni.showModal({
    title: "确认删除",
    content: `确认删除「${fund.value?.name || fundCode.value}」的持仓记录吗？删除后不可恢复。`,
    success: (res) => {
      if (res.confirm) {
        store.removeHolding(fundCode.value);
        uni.showToast({ title: "已删除", icon: "success" });
        setTimeout(() => {
          uni.navigateBack();
        }, 500);
      }
    },
  });
}
</script>

<template>
  <view class="page">
    <!-- 自定义导航 -->
    <view class="nav">
      <view class="nav__back" @click="goBack">
        <text class="nav__back-icon">←</text>
        <text class="nav__back-label">返回</text>
      </view>
      <text class="nav__title">持仓详情</text>
      <view class="nav__placeholder" />
    </view>

    <!-- 加载中 -->
    <view v-if="isLoading" class="loading-wrap">
      <text class="loading-text">加载中...</text>
    </view>

    <!-- 加载错误 -->
    <view v-if="loadError && !isLoading" class="error-wrap">
      <text class="error-icon">⚠️</text>
      <text class="error-title">加载失败</text>
      <text class="error-desc">{{ loadError }}</text>
      <view class="error-btn" @click="goBack">
        <text class="error-btn-text">返回</text>
      </view>
    </view>

    <!-- 正常内容 -->
    <scroll-view
      v-if="fund && !isLoading"
      class="content"
      scroll-y
      show-scrollbar="false"
    >
      <!-- ──── 基金基本信息卡片 ──── -->
      <view class="card">
        <text class="card__title">{{ fund.name }}</text>
        <view class="card__meta-row">
          <text class="card__code">{{ fund.code }}</text>
          <text class="card__tag">{{ typeLabel(fund.type) }}</text>
        </view>

        <view class="info-grid">
          <view v-if="fund.trackingIndexName" class="info-item">
            <text class="info-item__label">跟踪指数</text>
            <text class="info-item__value">
              {{ fund.trackingIndexName }}
              <text v-if="fund.trackingIndexCode" class="info-item__sub">({{ fund.trackingIndexCode }})</text>
            </text>
          </view>
          <view v-if="fund.targetEtfName" class="info-item">
            <text class="info-item__label">目标ETF</text>
            <text class="info-item__value">
              {{ fund.targetEtfName }}
              <text v-if="fund.targetEtfCode" class="info-item__sub">({{ fund.targetEtfCode }})</text>
            </text>
          </view>
          <view v-if="fund.trackingCoefficient != null" class="info-item">
            <text class="info-item__label">跟踪系数</text>
            <text class="info-item__value">{{ fund.trackingCoefficient }}</text>
          </view>
          <view class="info-item">
            <text class="info-item__label">支持状态</text>
            <text class="info-item__value">{{ supportLevelLabel(fund.supportLevel) }}</text>
          </view>
        </view>
      </view>

      <!-- ──── 估算信息卡片 ──── -->
      <view class="card">
        <text class="card__section-title">今日估算</text>

        <view class="estimate-row">
          <view class="estimate-item">
            <text class="estimate-item__label">估算涨跌幅</text>
            <text class="estimate-item__value" :style="{ color: estimateColor }">
              {{ estimatedChangeText }}
            </text>
          </view>
          <view class="estimate-item">
            <text class="estimate-item__label">预计收益</text>
            <text class="estimate-item__value" :style="{ color: pnlColor }">
              {{ formattedExpectedPnL }}
            </text>
          </view>
        </view>

        <!-- 估算可信度 -->
        <view class="confidence-row">
          <text class="confidence-row__label">估算可信度</text>
          <view
            class="confidence-dot"
            :style="{ backgroundColor: confidenceColor(estimate?.estimateConfidence) }"
          />
          <text class="confidence-row__value">
            {{ confidenceLabel(estimate?.estimateConfidence) }}
          </text>
        </view>

        <!-- 数据来源与行情时间 -->
        <DataSourceStatus :status="store.dataStatus" compact />
      </view>

      <!-- ──── 涨跌解读卡片 ──── -->
      <view v-if="fund" class="card">
        <text class="card__section-title">📊 涨跌解读</text>

        <!-- 一句话 -->
        <view class="explain-block explain-block--summary">
          <text class="explain-block__text">{{ fund.oneLiner }}</text>
        </view>

        <!-- 数字依据 -->
        <view v-if="fund.evidence && fund.evidence.length > 0" class="explain-block">
          <text class="explain-block__title">数字依据</text>
          <view
            v-for="(item, i) in fund.evidence"
            :key="i"
            class="explain-block__item"
          >
            <text class="explain-block__bullet">·</text>
            <text class="explain-block__item-text">{{ item }}</text>
          </view>
        </view>

        <!-- 专业说明 -->
        <view v-if="fund.professionalNote" class="explain-block">
          <text class="explain-block__title">专业说明</text>
          <text class="explain-block__desc">{{ fund.professionalNote }}</text>
        </view>
      </view>

      <!-- ──── 编辑卡片 ──── -->
      <view class="card">
        <text class="card__section-title">编辑持仓信息</text>

        <!-- 持有金额（必填） -->
        <view class="form-group">
          <text class="form-group__label">持有金额 <text class="form-group__required">*</text></text>
          <view class="form-group__input-wrap">
            <text class="form-group__prefix">¥</text>
            <input
              v-model="confirmedAmount"
              class="form-group__input"
              type="digit"
              placeholder="请输入持有金额"
              placeholder-style="color: #A0AEC0"
            />
          </view>
        </view>

        <!-- 持有份额 -->
        <view class="form-group">
          <text class="form-group__label">持有份额</text>
          <view class="form-group__input-wrap">
            <input
              v-model="shares"
              class="form-group__input"
              type="digit"
              placeholder="可选，填写持有份额"
              placeholder-style="color: #A0AEC0"
            />
          </view>
        </view>

        <!-- 累计净投入 -->
        <view class="form-group">
          <text class="form-group__label">累计净投入</text>
          <view class="form-group__input-wrap">
            <text class="form-group__prefix">¥</text>
            <input
              v-model="netInvestment"
              class="form-group__input"
              type="digit"
              placeholder="可选，累计投入金额"
              placeholder-style="color: #A0AEC0"
            />
          </view>
        </view>

        <!-- 平均持仓成本 -->
        <view class="form-group">
          <text class="form-group__label">平均持仓成本</text>
          <view class="form-group__input-wrap">
            <text class="form-group__prefix">¥</text>
            <input
              v-model="averageCost"
              class="form-group__input"
              type="digit"
              placeholder="可选，每份平均成本"
              placeholder-style="color: #A0AEC0"
            />
          </view>
        </view>

        <!-- 首次买入日期 -->
        <view class="form-group">
          <text class="form-group__label">首次买入日期</text>
          <view class="form-group__input-wrap">
            <input
              v-model="firstBuyDate"
              class="form-group__input"
              type="text"
              placeholder="可选，如 2024-01-15"
              placeholder-style="color: #A0AEC0"
            />
          </view>
        </view>

        <!-- 备注 -->
        <view class="form-group">
          <text class="form-group__label">备注</text>
          <view class="form-group__input-wrap">
            <input
              v-model="note"
              class="form-group__input"
              type="text"
              placeholder="可选，添加备注信息"
              placeholder-style="color: #A0AEC0"
            />
          </view>
        </view>

        <!-- 持仓分组 -->
        <view class="form-group">
          <text class="form-group__label">持仓分组</text>
          <view class="form-group__input-wrap">
            <input
              v-model="groupName"
              class="form-group__input"
              type="text"
              placeholder="可选，如 科技、消费"
              placeholder-style="color: #A0AEC0"
            />
          </view>
        </view>
      </view>

      <!-- ──── 操作按钮 ──── -->
      <view class="actions">
        <view class="actions__save" @click="handleSave">
          <text class="actions__save-text">保存</text>
        </view>
        <view class="actions__record" @click="openRecordModal">
          <text class="actions__record-text">＋ 记录加仓/赎回</text>
        </view>
        <view class="actions__delete" @click="handleDelete">
          <text class="actions__delete-text">删除此持仓</text>
        </view>
      </view>

      <!-- 底部占位 -->
      <view class="bottom-spacer" />
    </scroll-view>

    <!-- 追加记录弹窗 -->
    <view v-if="showRecordModal" class="modal-mask" @click="closeRecordModal">
      <view class="modal-card" @click.stop>
        <text class="modal-card__title">记录加仓/赎回</text>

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
          <view class="form-group__input-wrap">
            <input
              v-model="recordDate"
              class="form-group__input"
              type="text"
              placeholder="如 2025-03-15"
              placeholder-style="color: #A0AEC0"
            />
          </view>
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
          <view class="modal-card__confirm" @click="handleRecordSubmit">
            <text>确认记录</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background-color: #F7FAFC;
  display: flex;
  flex-direction: column;
}

// ──────── 自定义导航 ────────

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 88rpx;
  padding: 0 24rpx;
  background: #FFFFFF;
  border-bottom: 1rpx solid #EDF2F7;
  flex-shrink: 0;

  &__back {
    display: flex;
    align-items: center;
    gap: 6rpx;
    min-width: 100rpx;
  }

  &__back-icon {
    font-size: 32rpx;
    color: #2B6FF2;
  }

  &__back-label {
    font-size: 28rpx;
    color: #2B6FF2;
  }

  &__title {
    font-size: 32rpx;
    font-weight: 600;
    color: #1A1A2E;
  }

  &__placeholder {
    min-width: 100rpx;
  }
}

// ──────── 加载与错误状态 ────────

.loading-wrap {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.loading-text {
  font-size: 26rpx;
  color: #718096;
}

.error-wrap {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0 48rpx;
}

.error-icon {
  font-size: 64rpx;
  margin-bottom: 24rpx;
}

.error-title {
  font-size: 32rpx;
  font-weight: 600;
  color: #1A1A2E;
  margin-bottom: 12rpx;
}

.error-desc {
  font-size: 26rpx;
  color: #718096;
  text-align: center;
  line-height: 1.6;
  margin-bottom: 40rpx;
}

.error-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 240rpx;
  height: 80rpx;
  background: #2B6FF2;
  border-radius: 16rpx;
}

.error-btn-text {
  font-size: 28rpx;
  color: #FFFFFF;
  font-weight: 600;
}

// ──────── 内容区域 ────────

.content {
  flex: 1;
  padding: 24rpx;
  box-sizing: border-box;
  // 桌面端居中
  max-width: 430px;
  width: 100%;
  margin: 0 auto;
}

// ──────── 通用卡片 ────────

.card {
  background: #FFFFFF;
  border-radius: 20rpx;
  padding: 28rpx 24rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.03);

  &__title {
    font-size: 34rpx;
    font-weight: 700;
    color: #1A1A2E;
    display: block;
    margin-bottom: 8rpx;
  }

  &__meta-row {
    display: flex;
    align-items: center;
    gap: 16rpx;
    margin-bottom: 20rpx;
  }

  &__code {
    font-size: 24rpx;
    color: #A0AEC0;
  }

  &__tag {
    font-size: 22rpx;
    color: #2B6FF2;
    background: #EBF2FF;
    padding: 4rpx 14rpx;
    border-radius: 6rpx;
  }

  &__section-title {
    font-size: 28rpx;
    font-weight: 600;
    color: #1A1A2E;
    display: block;
    margin-bottom: 20rpx;
  }
}

// ──────── 基本信息网格 ────────

.info-grid {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.info-item {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;

  &__label {
    font-size: 24rpx;
    color: #718096;
    flex-shrink: 0;
    min-width: 100rpx;
  }

  &__value {
    font-size: 24rpx;
    color: #2D3748;
    font-weight: 500;
  }

  &__sub {
    font-size: 22rpx;
    color: #A0AEC0;
  }
}

// ──────── 估算信息 ────────

.estimate-row {
  display: flex;
  gap: 24rpx;
  margin-bottom: 20rpx;
}

.estimate-item {
  flex: 1;
  background: #F7FAFC;
  border-radius: 16rpx;
  padding: 20rpx;
  text-align: center;

  &__label {
    font-size: 22rpx;
    color: #718096;
    display: block;
    margin-bottom: 8rpx;
  }

  &__value {
    font-size: 36rpx;
    font-weight: 700;
  }
}

.confidence-row {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-bottom: 16rpx;

  &__label {
    font-size: 24rpx;
    color: #718096;
  }

  &__value {
    font-size: 24rpx;
    color: #2D3748;
    font-weight: 500;
  }
}

.confidence-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  flex-shrink: 0;
}

// ──────── 涨跌解读 ────────

.explain-block {
  margin-bottom: 20rpx;

  &--summary {
    background: #EBF2FF;
    border-radius: 16rpx;
    padding: 20rpx;
    margin-bottom: 20rpx;
  }

  &__text {
    font-size: 28rpx;
    color: #2D3748;
    line-height: 1.6;
  }

  &__title {
    font-size: 26rpx;
    font-weight: 600;
    color: #1A1A2E;
    display: block;
    margin-bottom: 12rpx;
  }

  &__item {
    display: flex;
    gap: 8rpx;
    padding: 4rpx 0;
    line-height: 1.6;
  }

  &__bullet {
    font-size: 26rpx;
    color: #A0AEC0;
    flex-shrink: 0;
  }

  &__item-text {
    font-size: 26rpx;
    color: #4A5568;
    line-height: 1.6;
  }

  &__desc {
    font-size: 26rpx;
    color: #4A5568;
    line-height: 1.8;
    display: block;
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
    height: 88rpx;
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
    height: 88rpx;
  }
}

// ──────── 操作按钮 ────────

.actions {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  margin-top: 8rpx;

  &__save {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 96rpx;
    background: #2B6FF2;
    border-radius: 20rpx;
  }

  &__save-text {
    font-size: 32rpx;
    color: #FFFFFF;
    font-weight: 600;
  }

  &__record {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 80rpx;
    background: #EDF2FF;
    border-radius: 20rpx;
    border: 2rpx solid #2B6FF2;
  }

  &__record-text {
    font-size: 28rpx;
    color: #2B6FF2;
    font-weight: 500;
  }

  &__delete {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 80rpx;
    border-radius: 20rpx;
    border: 2rpx solid #E53E3E;
  }

  &__delete-text {
    font-size: 28rpx;
    color: #E53E3E;
    font-weight: 500;
  }
}

// ──────── 底部占位 ────────

.bottom-spacer {
  height: 48rpx;
}

// ──────── 追加记录弹窗 ────────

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
  background: #FFFFFF;
  border-radius: 24rpx;
  padding: 36rpx 32rpx;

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
  }
}
</style>
