<script setup lang="ts">
import type { MarketTemperature } from "@fund-explainer/shared";
import { computed } from "vue";

const props = defineProps<{
  temperature: MarketTemperature | null;
  loading: boolean;
  error: string | null;
}>();

const emit = defineEmits<{
  retry: [];
  goToHoldings: [];
  goToMyHoldings: [];
  goToBreadth: [category: "up" | "down" | "flat"];
}>();

// 温度配色
const levelStyle = computed(() => {
  if (!props.temperature) return {};
  switch (props.temperature.level) {
    case "hot":
      return {
        bg: "rgba(239, 68, 68, 0.08)",
        color: "#ef4444",
        icon: "🔥",
      };
    case "cold":
      return {
        bg: "rgba(59, 130, 246, 0.08)",
        color: "#3b82f6",
        icon: "❄️",
      };
    default:
      return {
        bg: "rgba(34, 197, 94, 0.08)",
        color: "#22c55e",
        icon: "☀️",
      };
  }
});

// 持仓收益颜色
const pnlColor = computed(() => {
  if (!props.temperature) return "#718096";
  return props.temperature.portfolioPnL >= 0 ? "#ef4444" : "#22c55e";
});

const pnlPrefix = computed(() => {
  if (!props.temperature) return "";
  return props.temperature.portfolioPnL >= 0 ? "+" : "";
});

// 涨跌比描述
const ratioDesc = computed(() => {
  if (!props.temperature || props.temperature.breadthRatio === null) return "暂无数据";
  const r = props.temperature.breadthRatio;
  if (r > 2.0) return "涨多跌少，市场活跃";
  if (r < 0.5) return "跌多涨少，市场低迷";
  return "涨跌平衡，市场平稳";
});
</script>

<template>
  <view class="card">
    <view class="card__title">今日市场温度</view>

    <!-- 加载态 -->
    <view v-if="loading" class="loading-row">
      <text class="loading-row__text">加载市场数据中...</text>
    </view>

    <!-- 错误态 -->
    <view v-else-if="error" class="error-row">
      <text class="error-row__text">{{ error }}</text>
      <view class="error-row__retry" @click="emit('retry')">
        <text>重试</text>
      </view>
    </view>

    <!-- 正常态 -->
    <template v-else-if="temperature">
      <!-- 温度等级 -->
      <view class="temp-level" :style="{ backgroundColor: levelStyle.bg }">
        <text class="temp-level__icon">{{ levelStyle.icon }}</text>
        <text class="temp-level__label" :style="{ color: levelStyle.color }">
          {{ temperature.label }}
        </text>
        <text class="temp-level__desc">{{ ratioDesc }}</text>
      </view>

      <!-- 涨跌家数 -->
      <view class="breadth-row">
        <view class="breadth-item" hover-class="breadth-item--hover" @click="emit('goToBreadth', 'up')">
          <text class="breadth-item__num" style="color: #ef4444">{{ temperature.upCount }}</text>
          <text class="breadth-item__label">上涨</text>
        </view>
        <view class="breadth-item" hover-class="breadth-item--hover" @click="emit('goToBreadth', 'flat')">
          <text class="breadth-item__num" style="color: #a0aec0">{{ temperature.flatCount }}</text>
          <text class="breadth-item__label">平盘</text>
        </view>
        <view class="breadth-item" hover-class="breadth-item--hover" @click="emit('goToBreadth', 'down')">
          <text class="breadth-item__num" style="color: #22c55e">{{ temperature.downCount }}</text>
          <text class="breadth-item__label">下跌</text>
        </view>
      </view>

      <!-- 涨跌比 -->
      <view class="ratio-row">
        <text class="ratio-row__label">涨跌比</text>
        <text class="ratio-row__value">
          {{ temperature.breadthRatio !== null ? temperature.breadthRatio.toFixed(2) : '--' }}
        </text>
        <text class="ratio-row__hint">（涨 / 跌）</text>
      </view>

      <!-- 分隔线 -->
      <view class="divider" />

      <!-- 持仓收益 -->
      <template v-if="temperature.hasHoldings">
        <view class="pnl-section" hover-class="pnl-section--hover" @click="emit('goToMyHoldings')">
          <text class="pnl-section__label">今日持仓收益</text>
          <text class="pnl-section__amount" :style="{ color: pnlColor }">
            {{ pnlPrefix }}¥{{ Math.abs(temperature.portfolioPnL).toFixed(2) }}
          </text>
          <text
            v-if="temperature.portfolioReturn !== null"
            class="pnl-section__rate"
            :style="{ color: pnlColor }"
          >
            {{ temperature.portfolioReturn >= 0 ? '+' : '' }}{{ (temperature.portfolioReturn * 100).toFixed(2) }}%
          </text>
        </view>
      </template>

      <!-- 无持仓 -->
      <template v-else>
        <view class="no-holdings">
          <text class="no-holdings__text">添加持仓后查看今日收益</text>
          <view class="no-holdings__action" @click="emit('goToHoldings')">
            <text>去添加持仓</text>
          </view>
        </view>
      </template>

      <!-- 数据来源 -->
      <view class="source">
        <text>{{ temperature.sourceDescription }}</text>
      </view>
    </template>
  </view>
</template>

<style lang="scss" scoped>
.card {
  background: #ffffff;
  border-radius: 24rpx;
  padding: 40rpx;
  box-shadow: 0 2rpx 16rpx rgba(0, 0, 0, 0.04);
  margin-bottom: 24rpx;

  &__title {
    font-size: 32rpx;
    font-weight: 600;
    color: #2d3748;
    margin-bottom: 28rpx;
    padding-bottom: 20rpx;
    border-bottom: 2rpx solid #edf2f7;
  }
}

.loading-row {
  padding: 40rpx 0;
  text-align: center;

  &__text {
    font-size: 26rpx;
    color: #a0aec0;
  }
}

.error-row {
  padding: 24rpx;
  background: #fff5f5;
  border-radius: 12rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;

  &__text {
    font-size: 26rpx;
    color: #e53e3e;
    flex: 1;
  }

  &__retry {
    padding: 8rpx 20rpx;
    background: #e53e3e;
    border-radius: 8rpx;

    text {
      font-size: 24rpx;
      color: #ffffff;
    }
  }
}

// ── 温度等级 ──
.temp-level {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 24rpx;
  border-radius: 16rpx;
  margin-bottom: 24rpx;

  &__icon {
    font-size: 40rpx;
  }

  &__label {
    font-size: 32rpx;
    font-weight: 700;
  }

  &__desc {
    font-size: 24rpx;
    color: #718096;
    margin-left: auto;
  }
}

// ── 涨跌家数 ──
.breadth-row {
  display: flex;
  justify-content: space-around;
  padding: 16rpx 0;
}

.breadth-item {
  text-align: center;
  border-radius: 12rpx;
  padding: 12rpx 24rpx;
  transition: background 0.15s;

  &--hover {
    background: rgba(0, 0, 0, 0.04);
  }

  &__num {
    display: block;
    font-size: 36rpx;
    font-weight: 700;
  }

  &__label {
    display: block;
    font-size: 24rpx;
    color: #a0aec0;
    margin-top: 4rpx;
  }
}

// ── 涨跌比 ──
.ratio-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  padding: 20rpx 0;

  &__label {
    font-size: 26rpx;
    color: #718096;
  }

  &__value {
    font-size: 32rpx;
    font-weight: 700;
    color: #2d3748;
  }

  &__hint {
    font-size: 22rpx;
    color: #cbd5e0;
  }
}

.divider {
  height: 1rpx;
  background: #edf2f7;
  margin: 8rpx 0;
}

// ── 持仓收益 ──
.pnl-section {
  text-align: center;
  padding: 24rpx 0 12rpx;
  border-radius: 12rpx;
  transition: background 0.15s;

  &--hover {
    background: rgba(0, 0, 0, 0.04);
  }

  &__label {
    display: block;
    font-size: 26rpx;
    color: #718096;
    margin-bottom: 12rpx;
  }

  &__amount {
    display: block;
    font-size: 48rpx;
    font-weight: 700;
    letter-spacing: 1rpx;
    margin-bottom: 8rpx;
  }

  &__rate {
    display: block;
    font-size: 30rpx;
    font-weight: 600;
  }
}

// ── 无持仓 ──
.no-holdings {
  text-align: center;
  padding: 32rpx 0 16rpx;

  &__text {
    display: block;
    font-size: 26rpx;
    color: #a0aec0;
    margin-bottom: 16rpx;
  }

  &__action {
    display: inline-block;
    padding: 12rpx 32rpx;
    background: linear-gradient(135deg, #1A1A2E, #2D3748);
    border-radius: 12rpx;

    text {
      font-size: 26rpx;
      color: #ffffff;
    }
  }
}

// ── 数据来源 ──
.source {
  text-align: center;
  padding-top: 16rpx;

  text {
    font-size: 20rpx;
    color: #cbd5e0;
  }
}
</style>
