<script setup lang="ts">
import type { FundSearchResult } from "@fund-explainer/shared";
import { SupportLevel } from "@fund-explainer/shared";
import SupportLevelBadge from "./SupportLevelBadge.vue";

defineProps<{
  fund: FundSearchResult;
}>();

function typeLabel(type: string): string {
  const map: Record<string, string> = {
    INDEX: "指数型",
    STOCK: "股票型",
    MIXED: "混合型",
    BOND: "债券型",
    QDII: "QDII",
    MONEY: "货币型",
  };
  return map[type] || type;
}
</script>

<template>
  <view class="item">
    <view class="item__main">
      <text class="item__name">{{ fund.name }}</text>
      <text class="item__code">{{ fund.code }}</text>
      <view class="item__meta">
        <text class="item__type">{{ typeLabel(fund.type) }}</text>
        <text v-if="fund.trackingIndexName" class="item__index">
          · 跟踪 {{ fund.trackingIndexName }}
        </text>
      </view>
    </view>
    <SupportLevelBadge :level="fund.supportLevel" />
  </view>
</template>

<style lang="scss" scoped>
.item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx;
  background: #FFFFFF;
  border-radius: 16rpx;
  margin-bottom: 12rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.03);

  &__main {
    flex: 1;
  }

  &__name {
    font-size: 28rpx;
    font-weight: 500;
    color: #1A1A2E;
    display: block;
    margin-bottom: 6rpx;
  }

  &__code {
    font-size: 22rpx;
    color: #A0AEC0;
    margin-bottom: 4rpx;
  }

  &__meta {
    display: flex;
    align-items: center;
  }

  &__type {
    font-size: 22rpx;
    color: #718096;
  }

  &__index {
    font-size: 22rpx;
    color: #A0AEC0;
  }
}
</style>
