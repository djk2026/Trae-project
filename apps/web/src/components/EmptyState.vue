<script setup lang="ts">
</script>

<template>
  <view class="empty-state">
    <view class="empty-state__icon">📋</view>
    <text class="empty-state__title">
      <slot name="title">暂无数据</slot>
    </text>
    <text class="empty-state__desc">
      <slot name="desc" />
    </text>
    <view v-if="$slots.action" class="empty-state__action">
      <slot name="action" />
    </view>
  </view>
</template>

<style lang="scss" scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 80rpx 32rpx;

  &__icon {
    font-size: 64rpx;
    margin-bottom: 24rpx;
    opacity: 0.6;
  }

  &__title {
    font-size: 32rpx;
    font-weight: 600;
    color: #1A1A2E;
    margin-bottom: 12rpx;
  }

  &__desc {
    font-size: 26rpx;
    color: #718096;
    text-align: center;
    line-height: 1.6;
  }

  &__action {
    margin-top: 32rpx;
  }
}
</style>
