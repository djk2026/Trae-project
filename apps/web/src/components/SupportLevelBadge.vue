<script setup lang="ts">
import { computed } from "vue";
import { SupportLevel } from "@fund-explainer/shared";

const props = defineProps<{
  level: SupportLevel;
}>();

const label = computed(() => {
  switch (props.level) {
    case SupportLevel.SUPPORTED:
      return "估算依据较充分";
    case SupportLevel.DIRECTION_ONLY:
      return "仅提供方向参考";
    case SupportLevel.EXPERIMENTAL:
      return "实验功能";
    case SupportLevel.UNSUPPORTED:
      return "暂不支持";
    default:
      return "";
  }
});

const colorClass = computed(() => {
  switch (props.level) {
    case SupportLevel.SUPPORTED:
      return "badge--success";
    case SupportLevel.DIRECTION_ONLY:
      return "badge--warning";
    case SupportLevel.EXPERIMENTAL:
      return "badge--info";
    case SupportLevel.UNSUPPORTED:
      return "badge--danger";
    default:
      return "";
  }
});
</script>

<template>
  <view class="badge" :class="colorClass">
    <text class="badge__text">{{ label }}</text>
  </view>
</template>

<style lang="scss" scoped>
.badge {
  display: inline-flex;
  align-items: center;
  padding: 2rpx 10rpx;
  border-radius: 6rpx;

  &__text {
    font-size: 20rpx;
  }

  &--success {
    background: #E8F8EF;
    .badge__text { color: #07C160; }
  }
  &--warning {
    background: #FFF5EB;
    .badge__text { color: #ED8936; }
  }
  &--info {
    background: #EBF2FF;
    .badge__text { color: #2B6FF2; }
  }
  &--danger {
    background: #FFF0F0;
    .badge__text { color: #E53E3E; }
  }
}
</style>
