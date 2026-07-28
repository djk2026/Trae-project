<script setup lang="ts">
</script>

<template>
  <view class="notice">
    <view class="notice__icon">⚠️</view>
    <view class="notice__content">
      <text class="notice__text">
        <slot />
      </text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.notice {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
  padding: 24rpx;
  background: #FFF5EB;
  border-radius: 12rpx;
  border: 1rpx solid #FBD38D;
  margin-bottom: 24rpx;

  &__icon {
    font-size: 28rpx;
    flex-shrink: 0;
  }

  &__content {
    flex: 1;
  }

  &__text {
    font-size: 24rpx;
    color: #ED8936;
    line-height: 1.6;
  }
}
</style>
