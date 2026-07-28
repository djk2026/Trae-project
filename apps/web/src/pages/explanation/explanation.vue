<script setup lang="ts">
import { ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import type { FundDetail, FundEstimate } from "@fund-explainer/shared";
import { EstimateConfidence } from "@fund-explainer/shared";
import ConfidenceBadge from "../../components/ConfidenceBadge.vue";
import { apiClient } from "../../api/client";
import { formatBeijingTime } from "../../utils/format";

const fund = ref<FundDetail | null>(null);
const estimate = ref<FundEstimate | null>(null);
const error = ref(false);
const isLoading = ref(false);
const estimateLoading = ref(false);
const errorMsg = ref("");
const showDetail = ref(false);

function formatPercent(value: number | null): string {
  if (value == null) return "--";
  const sign = value >= 0 ? "+" : "-";
  return sign + (Math.abs(value) * 100).toFixed(2) + "%";
}

async function loadFund(code: string) {
  isLoading.value = true;
  try {
    const [fundRes, estimateRes] = await Promise.all([
      apiClient.getFundDetail(code),
      apiClient.getFundEstimate(code),
    ]);
    if (fundRes.success) {
      fund.value = fundRes.data;
    } else {
      error.value = true;
      errorMsg.value = fundRes.message || "获取基金详情失败";
      return;
    }
    if (estimateRes.success) {
      estimate.value = estimateRes.data;
    }
  } catch (err) {
    error.value = true;
    const msg = err instanceof Error ? err.message : "网络请求失败";
    if (msg.includes("request:fail") || msg.includes("Network")) {
      errorMsg.value = "无法连接后端服务，请检查后端是否已启动。";
    } else {
      errorMsg.value = msg;
    }
  } finally {
    isLoading.value = false;
  }
}

onLoad((options: Record<string, string> | undefined) => {
  const fundCode = options?.fundCode;
  if (!fundCode) {
    error.value = true;
    errorMsg.value = "缺少基金代码参数";
    return;
  }
  loadFund(fundCode);
});

function goBack() {
  uni.navigateBack();
}
</script>

<template>
  <view class="container">
    <!-- 头部 -->
    <view class="header">
      <view class="header__back" @click="goBack">
        <text class="header__back-icon">←</text>
        <text class="header__back-text">返回</text>
      </view>
      <text v-if="fund" class="header__title">{{ fund.name }}</text>
      <text v-else class="header__title">基金详情</text>
    </view>

    <!-- 加载中 -->
    <view v-if="isLoading" class="loading-state">
      <text>加载中...</text>
    </view>

    <!-- 错误状态 -->
    <view v-if="error && !isLoading" class="error-state">
      <view class="error-state__icon">⚠️</view>
      <text class="error-state__title">加载失败</text>
      <text class="error-state__desc">{{ errorMsg }}</text>
      <view class="error-state__action" @click="goBack">
        <text>返回上一页</text>
      </view>
    </view>

    <!-- 正常内容 -->
    <view v-else-if="fund" class="content">
      <!-- 盘中估算卡片 -->
      <view v-if="estimate" class="card card--estimate">
        <view class="card__title">
          <text>今日盘中估算</text>
          <ConfidenceBadge :estimate="estimate.estimateConfidence" small />
        </view>
        <view class="estimate-row">
          <view class="estimate-row__item">
            <text class="estimate-row__label">预计涨跌</text>
            <text
              class="estimate-row__value"
              :style="{ color: (estimate.estimatedChangePercent ?? 0) >= 0 ? '#E53E3E' : '#07C160' }"
            >
              {{ formatPercent(estimate.estimatedChangePercent) }}
            </text>
          </view>
          <view class="estimate-row__item" v-if="estimate.estimatedNav">
            <text class="estimate-row__label">估算净值</text>
            <text class="estimate-row__value">{{ estimate.estimatedNav.toFixed(4) }}</text>
          </view>
        </view>
        <view class="estimate-range" v-if="estimate.rangeMin != null || estimate.rangeMax != null">
          <text class="estimate-range__label">估算区间</text>
          <text class="estimate-range__value">
            {{ estimate.rangeMin != null ? formatPercent(estimate.rangeMin) : '--' }}
            ~
            {{ estimate.rangeMax != null ? formatPercent(estimate.rangeMax) : '--' }}
          </text>
        </view>
        <view v-if="estimate.degradationReason" class="estimate-warning">
          <text>{{ estimate.degradationReason }}</text>
        </view>
        <view class="estimate-meta">
          <text>数据：{{ estimate.sourceDescription }}</text>
          <text>时间：{{ formatBeijingTime(estimate.dataTimestamp) }}</text>
        </view>
      </view>

      <!-- 基金解读卡片 -->
      <view class="card">
        <view class="card__title">
          <text>基金解读</text>
          <ConfidenceBadge :explanation="fund.explanationConfidence" small />
        </view>

        <!-- 第一层：summary -->
        <view class="explanation__summary">
          <view class="explanation__icon">💡</view>
          <text class="explanation__text">{{ fund.oneLiner }}</text>
        </view>

        <!-- 第二层：evidence -->
        <view class="explanation__evidence">
          <text class="explanation__section-title">📊 数字依据</text>
          <view v-for="(item, i) in fund.evidence" :key="i" class="explanation__evidence-item">
            <text class="explanation__bullet">·</text>
            <text>{{ item }}</text>
          </view>
        </view>

        <!-- 第三层：专业说明 -->
        <view class="explanation__detail-toggle" @click="showDetail = !showDetail">
          <text>📖 专业说明</text>
          <text class="explanation__arrow">{{ showDetail ? '▾' : '▸' }}</text>
        </view>
        <view v-if="showDetail" class="explanation__detail">
          <text class="explanation__detail-text">{{ fund.professionalNote }}</text>
          <view class="explanation__meta">
            <text>数据来源：{{ fund.sourceDescription }}</text>
          </view>
        </view>
      </view>

      <!-- 低可信度警告 -->
      <view
        v-if="fund.estimateConfidence === EstimateConfidence.LOW"
        class="warning warning--low"
      >
        <text>该基金暂不适合进行高精度盘中估算，仅展示大致方向。</text>
      </view>

      <!-- 实验功能提示 -->
      <view v-if="fund.experimentFlag" class="warning warning--experimental">
        <text>实验功能：结果仅根据有限公开信息模拟生成。</text>
      </view>

      <!-- 局限提示 -->
      <view class="limitations">
        <text class="limitations__label">⚠️ 局限提示</text>
        <text class="limitations__text">{{ fund.limitations }}</text>
      </view>
    </view>

    <!-- 底部提示 -->
    <view class="footer">
      <text class="footer__text">不构成投资建议，最终净值以基金公司披露为准</text>
    </view>
  </view>
</template>

<style lang="scss">
.container {
  min-height: 100vh;
  background-color: #f5f5f5;
  display: flex;
  flex-direction: column;
}

.header {
  background: #ffffff;
  padding: 24rpx 32rpx;
  display: flex;
  align-items: center;
  gap: 16rpx;

  &__back {
    display: flex;
    align-items: center;
    gap: 4rpx;
    flex-shrink: 0;
  }

  &__back-icon {
    font-size: 36rpx;
    color: #2b6ff2;
  }

  &__back-text {
    font-size: 28rpx;
    color: #2b6ff2;
  }

  &__title {
    font-size: 34rpx;
    font-weight: 700;
    color: #1a1a2e;
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.loading-state {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28rpx;
  color: #718096;
}

.content {
  flex: 1;
  padding: 24rpx 32rpx;
}

.card {
  background: #ffffff;
  border-radius: 24rpx;
  padding: 32rpx;
  box-shadow: 0 2rpx 16rpx rgba(0, 0, 0, 0.04);
  margin-bottom: 24rpx;

  &__title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 28rpx;
    font-weight: 600;
    color: #1a1a2e;
    margin-bottom: 20rpx;
  }

  &--estimate {
    border: 2rpx solid #EBF2FF;
  }
}

// 估算样式
.estimate-row {
  display: flex;
  gap: 32rpx;
  margin-bottom: 16rpx;

  &__item {
    flex: 1;
  }

  &__label {
    font-size: 22rpx;
    color: #A0AEC0;
    display: block;
    margin-bottom: 4rpx;
  }

  &__value {
    font-size: 36rpx;
    font-weight: 700;
    color: #1a1a2e;
  }
}

.estimate-range {
  margin-bottom: 16rpx;

  &__label {
    font-size: 22rpx;
    color: #A0AEC0;
    display: block;
    margin-bottom: 4rpx;
  }

  &__value {
    font-size: 28rpx;
    color: #4A5568;
  }
}

.estimate-warning {
  padding: 12rpx 16rpx;
  background: #FFF5EB;
  border-radius: 8rpx;
  margin-bottom: 12rpx;

  text {
    font-size: 22rpx;
    color: #ED8936;
    line-height: 1.5;
  }
}

.estimate-meta {
  display: flex;
  flex-direction: column;
  gap: 4rpx;

  text {
    font-size: 20rpx;
    color: #C0C8D0;
  }
}

// 解读样式
.explanation__summary {
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
  padding: 24rpx;
  background: #EBF2FF;
  border-radius: 16rpx;
  margin-bottom: 24rpx;
}

.explanation__icon {
  font-size: 28rpx;
  flex-shrink: 0;
}

.explanation__text {
  font-size: 28rpx;
  color: #2D3748;
  line-height: 1.6;
}

.explanation__section-title {
  font-size: 28rpx;
  font-weight: 600;
  color: #1A1A2E;
  display: block;
  margin-bottom: 16rpx;
}

.explanation__evidence {
  margin-bottom: 24rpx;
}

.explanation__evidence-item {
  display: flex;
  gap: 8rpx;
  padding: 6rpx 0;
  font-size: 26rpx;
  color: #4A5568;
  line-height: 1.6;
}

.explanation__bullet {
  color: #A0AEC0;
}

.explanation__detail-toggle {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20rpx 0;
  font-size: 28rpx;
  font-weight: 600;
  color: #1A1A2E;
  border-top: 1rpx solid #EDF2F7;
}

.explanation__arrow {
  color: #A0AEC0;
}

.explanation__detail {
  padding-bottom: 24rpx;
}

.explanation__detail-text {
  font-size: 26rpx;
  color: #4A5568;
  line-height: 1.8;
  display: block;
  margin-bottom: 16rpx;
}

.explanation__meta {
  font-size: 22rpx;
  color: #A0AEC0;
  line-height: 1.6;
}

// 警告
.warning {
  margin-bottom: 24rpx;
  padding: 16rpx 20rpx;
  border-radius: 12rpx;

  text {
    font-size: 24rpx;
    line-height: 1.6;
  }

  &--low {
    background: #FFF5EB;
    text { color: #ED8936; }
  }

  &--experimental {
    background: #EBF2FF;
    text { color: #2B6FF2; }
  }
}

// 局限
.limitations {
  margin-bottom: 24rpx;

  &__label {
    font-size: 24rpx;
    color: #A0AEC0;
    display: block;
    margin-bottom: 8rpx;
  }

  &__text {
    font-size: 24rpx;
    color: #A0AEC0;
    line-height: 1.6;
  }
}

// 底部
.footer {
  text-align: center;
  padding: 32rpx;

  &__text {
    font-size: 22rpx;
    color: #cbd5e0;
    line-height: 2;
  }
}

.error-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80rpx 32rpx;

  &__icon {
    font-size: 80rpx;
    margin-bottom: 24rpx;
  }

  &__title {
    font-size: 34rpx;
    font-weight: 600;
    color: #1a1a2e;
    margin-bottom: 12rpx;
  }

  &__desc {
    font-size: 26rpx;
    color: #718096;
    text-align: center;
    line-height: 1.6;
    margin-bottom: 32rpx;
  }

  &__action {
    padding: 20rpx 48rpx;
    background: #2b6ff2;
    border-radius: 16rpx;

    text {
      font-size: 28rpx;
      color: #ffffff;
    }
  }
}
</style>
