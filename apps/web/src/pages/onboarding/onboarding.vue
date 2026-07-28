<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { usePortfolioStore } from "../../stores/portfolio";
import { HoldingMode } from "@fund-explainer/shared";
import type { MarketTemperature } from "@fund-explainer/shared";
import { apiClient } from "../../api/client";
import MarketTemperatureCard from "../../components/MarketTemperatureCard.vue";

const store = usePortfolioStore();

// 市场温度状态（仅涨跌家数等行情数据，不含持仓收益）
const temperatureRaw = ref<MarketTemperature | null>(null);
const tempLoading = ref(false);
const tempError = ref<string | null>(null);

// 合并：行情数据来自 API，持仓收益来自 portfolioStore（与"今日动态"同源）
const temperature = computed<MarketTemperature | null>(() => {
  if (!temperatureRaw.value) return null;
  const t = { ...temperatureRaw.value };
  const result = store.portfolioResult;
  if (result && store.holdings.length > 0) {
    t.portfolioPnL = result.estimatedReturnAmount;
    t.portfolioReturn = result.estimatedChangePercent;
    t.hasHoldings = true;
  }
  return t;
});

function goAddHolding() {
  store.setMode(HoldingMode.REAL);
  uni.navigateTo({ url: "/pages/search/search" });
}

function goGuide() {
  uni.navigateTo({ url: "/pages/guide/guide" });
}

function goPrivacy() {
  uni.navigateTo({ url: "/pages/privacy/privacy" });
}

function goMyHoldings() {
  uni.reLaunch({ url: "/pages/my-holdings/my-holdings" });
}

function goAiSettings() {
  uni.navigateTo({ url: "/pages/ai-settings/ai-settings" });
}

function goToBreadth(category: "up" | "down" | "flat") {
  uni.navigateTo({ url: `/pages/market-breadth/market-breadth?category=${category}` });
}

// 获取市场温度（仅行情涨跌数据，不传持仓以避免重复计算）
async function fetchMarketTemperature(): Promise<void> {
  tempError.value = null;
  try {
    const res = await apiClient.getMarketTemperature(undefined);
    if (res.success) {
      temperatureRaw.value = res.data;
    } else {
      tempError.value = res.message || "获取市场温度失败";
    }
  } catch (err) {
    tempError.value = err instanceof Error ? err.message : "获取市场温度失败";
  }
}

// 统一刷新（retry 按钮点击时，同时重刷行情和持仓计算）
async function refreshAll(): Promise<void> {
  tempLoading.value = true;
  await Promise.all([
    fetchMarketTemperature(),
    store.holdings.length > 0 ? store.fetchPortfolioCalculation() : Promise.resolve(),
  ]);
  tempLoading.value = false;
}

onMounted(() => {
  refreshAll();
});
</script>

<template>
  <view class="onboarding">
    <view class="onboarding__hero">
      <text class="onboarding__title">10秒看懂今天的基金收益</text>
      <text class="onboarding__subtitle">
        添加你持有的基金，快速查看今天大概赚亏多少，以及为什么涨跌。
      </text>
    </view>

    <!-- 今日市场温度 -->
    <view class="onboarding__temperature">
      <MarketTemperatureCard
        :temperature="temperature"
        :loading="tempLoading"
        :error="tempError"
        @retry="refreshAll"
        @go-to-holdings="goAddHolding"
        @go-to-my-holdings="goMyHoldings"
        @go-to-breadth="goToBreadth"
      />
    </view>

    <view class="onboarding__actions">
      <view class="onboarding__btn onboarding__btn--primary" @tap="goAddHolding">
        <text class="onboarding__btn-text">添加持仓</text>
      </view>
      <view class="onboarding__btn onboarding__btn--secondary" @tap="goMyHoldings">
        <text class="onboarding__btn-text">我的持仓</text>
      </view>
      <view class="onboarding__btn onboarding__btn--ai" @tap="goAiSettings">
        <text class="onboarding__btn-text">AI 设置</text>
      </view>
    </view>

    <view class="onboarding__links">
      <text class="onboarding__link" @tap="goGuide">数据与可信度说明</text>
      <text class="onboarding__divider">|</text>
      <text class="onboarding__link" @tap="goPrivacy">隐私与免责声明</text>
    </view>

  </view>
</template>

<style lang="scss" scoped>
.onboarding {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 80rpx 40rpx 60rpx;
  box-sizing: border-box;

  &__hero {
    text-align: center;
    margin-bottom: 40rpx;
  }

  &__title {
    display: block;
    font-size: 40rpx;
    font-weight: 700;
    color: #1A1A2E;
    line-height: 1.3;
    margin-bottom: 24rpx;
  }

  &__subtitle {
    display: block;
    font-size: 28rpx;
    color: #718096;
    line-height: 1.6;
    max-width: 500rpx;
  }

  &__temperature {
    width: 100%;
    margin-bottom: 40rpx;
  }

  &__actions {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 24rpx;
    margin-bottom: 60rpx;
  }

  &__btn {
    width: 100%;
    padding: 28rpx 0;
    border-radius: 16rpx;
    text-align: center;

    &--primary {
      background: linear-gradient(135deg, #1A1A2E, #2D3748);
    }

    &--secondary {
      background: #FFFFFF;
      border: 2rpx solid #E2E8F0;
    }

    &--ai {
      background: #FFFFFF;
      border: 2rpx solid #E2E8F0;
    }
  }

  &__btn-text {
    font-size: 32rpx;
    font-weight: 600;

    .onboarding__btn--primary & {
      color: #FFFFFF;
    }

    .onboarding__btn--secondary & {
      color: #1A1A2E;
    }

    .onboarding__btn--ai & {
      color: #1A1A2E;
    }
  }

  &__links {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 16rpx;
  }

  &__link {
    font-size: 24rpx;
    color: #A0AEC0;
  }

  &__divider {
    font-size: 24rpx;
    color: #E2E8F0;
  }

}

/* 桌面端居中 */
@media (min-width: 430px) {
  .onboarding {
    max-width: 430px;
    margin: 0 auto;
  }
}
</style>
