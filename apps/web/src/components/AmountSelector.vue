<script setup lang="ts">
import { ref } from "vue";

const emit = defineEmits<{
  select: [amount: number];
}>();

const customAmount = ref("");
const presets = [1000, 5000, 10000];

function selectPreset(amount: number) {
  customAmount.value = "";
  emit("select", amount);
}

function submitCustom() {
  const val = parseFloat(customAmount.value);
  if (!isNaN(val) && val > 0 && val <= 100000000) {
    emit("select", val);
  } else if (val > 100000000) {
    uni.showToast({ title: "金额不能超过1亿元", icon: "none" });
  } else {
    uni.showToast({ title: "请输入有效的金额", icon: "none" });
  }
}
</script>

<template>
  <view class="selector">
    <view class="selector__presets">
      <view
        v-for="preset in presets"
        :key="preset"
        class="selector__preset"
        @click="selectPreset(preset)"
      >
        <text class="selector__preset-amount">¥{{ preset.toLocaleString() }}</text>
      </view>
    </view>

    <view class="selector__custom">
      <view class="selector__input-wrap">
        <text class="selector__prefix">¥</text>
        <input
          v-model="customAmount"
          class="selector__input"
          type="digit"
          placeholder="自定义金额"
          placeholder-style="color: #A0AEC0"
          @confirm="submitCustom"
        />
      </view>
      <view class="selector__confirm" @click="submitCustom">
        <text class="selector__confirm-text">确认</text>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.selector {
  &__presets {
    display: flex;
    gap: 16rpx;
    margin-bottom: 24rpx;
  }

  &__preset {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24rpx;
    background: #F5F5F7;
    border-radius: 16rpx;
    border: 2rpx solid transparent;

    &-amount {
      font-size: 28rpx;
      font-weight: 600;
      color: #2D3748;
    }
  }

  &__custom {
    display: flex;
    gap: 16rpx;
    align-items: center;
  }

  &__input-wrap {
    flex: 1;
    display: flex;
    align-items: center;
    background: #F5F5F7;
    border-radius: 16rpx;
    padding: 0 24rpx;
  }

  &__prefix {
    font-size: 32rpx;
    font-weight: 600;
    color: #2D3748;
    margin-right: 12rpx;
  }

  &__input {
    flex: 1;
    height: 88rpx;
    font-size: 32rpx;
    color: #1A1A2E;
  }

  &__confirm {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 140rpx;
    height: 88rpx;
    background: #2B6FF2;
    border-radius: 16rpx;

    &-text {
      font-size: 28rpx;
      color: #FFFFFF;
      font-weight: 600;
    }
  }
}
</style>
