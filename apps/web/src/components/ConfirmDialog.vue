<script setup lang="ts">
defineProps<{
  show: boolean;
  message: string;
}>();

defineEmits<{
  confirm: [];
  cancel: [];
}>();
</script>

<template>
  <view v-if="show" class="overlay" @click.stop.prevent>
    <view class="dialog">
      <text class="dialog__message">{{ message }}</text>
      <view class="dialog__actions">
        <view class="dialog__btn dialog__btn--cancel" @click.stop="$emit('cancel')">
          <text>取消</text>
        </view>
        <view class="dialog__btn dialog__btn--confirm" @click.stop="$emit('confirm')">
          <text>确认</text>
        </view>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.dialog {
  width: 560rpx;
  background: #FFFFFF;
  border-radius: 24rpx;
  padding: 40rpx;

  &__message {
    font-size: 30rpx;
    color: #1A1A2E;
    line-height: 1.6;
    display: block;
    text-align: center;
    margin-bottom: 32rpx;
  }

  &__actions {
    display: flex;
    gap: 20rpx;
  }

  &__btn {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20rpx;
    border-radius: 16rpx;
    font-size: 28rpx;
    font-weight: 500;

    &--cancel {
      background: #F5F5F7;
      color: #718096;
    }

    &--confirm {
      background: #E53E3E;
      color: #FFFFFF;
    }
  }
}
</style>
