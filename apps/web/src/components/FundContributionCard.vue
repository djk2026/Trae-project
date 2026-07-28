<script setup lang="ts">
import type { PortfolioFundContribution } from "@fund-explainer/shared";
import { EstimateConfidence, SupportLevel, EstimateDirection } from "@fund-explainer/shared";
import ConfidenceBadge from "./ConfidenceBadge.vue";
import { getDirectionText } from "../services/calculator";

const props = defineProps<{
  contribution: PortfolioFundContribution;
}>();

const emit = defineEmits<{
  tap: [];
}>();

function isUnsupported(): boolean {
  return props.contribution.supportLevel === SupportLevel.UNSUPPORTED;
}

function isDirectionOnly(): boolean {
  return props.contribution.supportLevel === SupportLevel.DIRECTION_ONLY;
}

function isLowConfidence(): boolean {
  return props.contribution.estimateConfidence === EstimateConfidence.LOW
    || isDirectionOnly();
}

function formatPnL(value: number): string {
  if (isUnsupported()) return "--";
  const sign = value >= 0 ? "+" : "-";
  return `${sign}¥${Math.abs(value).toFixed(2)}`;
}

function formatPercent(value: number): string {
  const sign = value >= 0 ? "+" : "-";
  return `${sign}${(Math.abs(value) * 100).toFixed(2)}%`;
}

function formatReturn(value: number | null): string {
  if (isUnsupported()) return "暂不支持";
  if (value == null) return getDirectionText(EstimateDirection.FLAT);
  if (isDirectionOnly() || props.contribution.isApproximate) {
    return getDirectionText(props.contribution.direction);
  }
  if (isLowConfidence()) {
    // 低可信度：优先展示方向
    return getDirectionText(props.contribution.direction);
  }
  return formatPercent(value);
}

function isPositive(): boolean {
  if (isUnsupported()) return false;
  return props.contribution.estimatedPnL >= 0;
}
</script>

<template>
  <view class="card" @tap="emit('tap')">
    <view class="card__header">
      <view class="card__name-row">
        <text class="card__name">{{ contribution.fundName }}</text>
        <view class="card__amount">
          <text class="card__amount-label">持有</text>
          <text class="card__amount-value">¥{{ contribution.amount.toLocaleString() }}</text>
        </view>
      </view>
    </view>

    <view class="card__body">
      <view class="card__change" :class="isPositive() ? 'positive' : 'negative'">
        <text class="card__change-sign">{{ isPositive() ? '▲' : '▼' }}</text>
        <text class="card__change-value">{{ formatReturn(contribution.estimatedReturn) }}</text>
      </view>
      <view class="card__pnl">
        <text class="card__pnl-label">预计收益</text>
        <text
          class="card__pnl-value"
          :class="isPositive() ? 'positive' : 'negative'"
        >
          {{ formatPnL(contribution.estimatedPnL) }}
        </text>
      </view>
    </view>

    <view class="card__footer">
      <view class="card__contribution">
        <text class="card__contribution-label">贡献</text>
        <text class="card__contribution-value">
          {{ (contribution.contributionRate * 100).toFixed(0) }}%
        </text>
      </view>
      <ConfidenceBadge
        :estimate="contribution.estimateConfidence"
        small
      />
      <view v-if="isLowConfidence()" class="card__low-notice">
        <text>(区间中值)</text>
      </view>
    </view>

    <!-- 低可信度提示 -->
    <view v-if="isLowConfidence() && !isUnsupported()" class="card__warning">
      <text>{{ contribution.degradationReason ?? '该基金暂不适合高精度盘中估算，仅展示大致方向。' }}</text>
    </view>

    <!-- 不支持提示 -->
    <view v-if="isUnsupported()" class="card__unsupported">
      <text>{{ contribution.degradationReason ?? '当前暂不支持该基金的盘中估算' }}</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.card {
  background: #FFFFFF;
  border-radius: 20rpx;
  padding: 28rpx;
  box-shadow: 0 2rpx 16rpx rgba(0, 0, 0, 0.04);
  margin-bottom: 16rpx;

  &__header {
    margin-bottom: 16rpx;
  }

  &__name-row {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
  }

  &__name {
    font-size: 28rpx;
    font-weight: 600;
    color: #1A1A2E;
    flex: 1;
  }

  &__amount {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
  }

  &__amount-label {
    font-size: 20rpx;
    color: #A0AEC0;
  }

  &__amount-value {
    font-size: 24rpx;
    color: #4A5568;
  }

  &__body {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16rpx 0;
    border-top: 1rpx solid #F7FAFC;
    border-bottom: 1rpx solid #F7FAFC;
  }

  &__change {
    display: flex;
    align-items: center;
    gap: 6rpx;

    &.positive { .card__change-sign, .card__change-value { color: #E53E3E; } }
    &.negative { .card__change-sign, .card__change-value { color: #07C160; } }
  }

  &__change-sign {
    font-size: 32rpx;
    font-weight: 700;
  }

  &__change-value {
    font-size: 32rpx;
    font-weight: 700;
  }

  &__pnl {
    text-align: right;

    &-label {
      font-size: 20rpx;
      color: #A0AEC0;
      display: block;
    }

    &-value {
      font-size: 28rpx;
      font-weight: 600;

      &.positive { color: #E53E3E; }
      &.negative { color: #07C160; }
    }
  }

  &__footer {
    display: flex;
    align-items: center;
    gap: 16rpx;
    margin-top: 16rpx;
  }

  &__contribution {
    display: flex;
    align-items: center;
    gap: 6rpx;

    &-label { font-size: 22rpx; color: #A0AEC0; }
    &-value { font-size: 22rpx; color: #4A5568; font-weight: 600; }
  }

  &__low-notice text {
    font-size: 20rpx;
    color: #A0AEC0;
  }

  &__warning {
    margin-top: 12rpx;
    padding: 12rpx 16rpx;
    background: #FFF5EB;
    border-radius: 8rpx;

    text {
      font-size: 22rpx;
      color: #ED8936;
      line-height: 1.5;
    }
  }

  &__unsupported {
    margin-top: 12rpx;
    padding: 12rpx 16rpx;
    background: #F7FAFC;
    border-radius: 8rpx;

    text {
      font-size: 22rpx;
      color: #718096;
      line-height: 1.5;
    }
  }
}
</style>
