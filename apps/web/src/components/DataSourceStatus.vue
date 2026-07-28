<script setup lang="ts">
import type { DataStatus } from "@fund-explainer/shared";
import { DataMode } from "@fund-explainer/shared";

const props = defineProps<{
  status: DataStatus | null;
  compact?: boolean;
}>();

function modeLabel(mode?: DataMode): string {
  switch (mode) {
    case DataMode.PUBLIC_NETWORK: return "公开网络数据";
    case DataMode.DEMO_FALLBACK: return "演示数据（回退）";
    case DataMode.DEMO:
    default: return "演示模式";
  }
}
</script>

<template>
  <view v-if="status" class="ds" :class="{ 'ds--compact': compact }">
    <view class="ds__row">
      <view class="ds__tag" :class="`ds__tag--${status.effectiveMode?.toLowerCase() ?? 'demo'}`">
        <text>{{ modeLabel(status.effectiveMode) }}</text>
      </view>
      <view v-if="status.isDelayed" class="ds__tag ds__tag--delay">
        <text>有延迟</text>
      </view>
    </view>
    <text v-if="status.fallbackReason" class="ds__fallback">回退原因：{{ status.fallbackReason }}</text>
  </view>
  <view v-else class="ds ds--compact">
    <text class="ds__source">数据状态加载中...</text>
  </view>
</template>

<style lang="scss" scoped>
.ds {
  padding: 16rpx 24rpx;
  background: #F7FAFC;
  border-radius: 12rpx;
  margin-bottom: 16rpx;

  &--compact {
    padding: 12rpx 16rpx;
  }

  &__row {
    display: flex;
    gap: 12rpx;
    margin-bottom: 8rpx;
    flex-wrap: wrap;
  }

  &__tag {
    padding: 2rpx 12rpx;
    border-radius: 6rpx;

    text {
      font-size: 20rpx;
      font-weight: 500;
    }

    &--public_network {
      background: #E6FFFA;
      text { color: #319795; }
    }

    &--demo_fallback {
      background: #FFF5EB;
      text { color: #ED8936; }
    }

    &--demo {
      background: #EDF2F7;
      text { color: #718096; }
    }

    &--delay {
      background: #FFF5EB;
      text { color: #ED8936; }
    }
  }

  &__source {
    font-size: 20rpx;
    color: #A0AEC0;
    display: block;
    line-height: 1.5;
  }

  &__time {
    font-size: 20rpx;
    color: #C0C8D0;
    display: block;
    margin-top: 4rpx;
  }

  &__fallback {
    font-size: 20rpx;
    color: #ED8936;
    display: block;
    margin-top: 4rpx;
  }
}
</style>
