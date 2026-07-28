<script setup lang="ts">
defineProps<{
  amount: number;
  isDemo: boolean;
}>();
</script>

<template>
  <view class="summary">
    <view class="summary__header">
      <view class="summary__label-row">
        <text class="summary__label">今日预计收益</text>
        <view v-if="isDemo" class="summary__demo-tag">
          <text>演示模式</text>
        </view>
      </view>
    </view>

    <view class="summary__amount">
      <text class="summary__value">
        <slot name="pnl" />
      </text>
      <view class="summary__return">
        <slot name="return" />
      </view>
    </view>

    <view class="summary__meta">
      <slot name="meta" />
    </view>

    <view class="summary__footer">
      <text class="summary__disclaimer">盘中估算，仅供参考</text>
      <slot name="actions" />
    </view>
  </view>
</template>

<style lang="scss" scoped>
.summary {
  background: linear-gradient(135deg, #1A1A2E, #2D3748);
  border-radius: 24rpx;
  padding: 36rpx;
  text-align: center;

  &__header {
    margin-bottom: 24rpx;
  }

  &__label-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12rpx;
  }

  &__label {
    font-size: 26rpx;
    color: rgba(255, 255, 255, 0.7);
  }

  &__demo-tag {
    padding: 4rpx 12rpx;
    background: rgba(255, 255, 255, 0.15);
    border-radius: 8rpx;

    text {
      font-size: 20rpx;
      color: rgba(255, 255, 255, 0.7);
    }
  }

  &__amount {
    margin-bottom: 20rpx;
  }

  &__value {
    font-size: 60rpx;
    font-weight: 700;
    color: #FFFFFF;
    display: block;
    margin-bottom: 8rpx;
    letter-spacing: 2rpx;
  }

  &__return {
    display: flex;
    justify-content: center;
  }

  &__meta {
    display: flex;
    justify-content: center;
    gap: 24rpx;
    margin-bottom: 20rpx;

    text {
      font-size: 22rpx;
      color: rgba(255, 255, 255, 0.5);
    }
  }

  &__footer {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 16rpx;
  }

  &__disclaimer {
    font-size: 22rpx;
    color: rgba(255, 255, 255, 0.4);
  }
}
</style>
