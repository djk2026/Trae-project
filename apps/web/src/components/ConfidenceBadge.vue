<script setup lang="ts">
import { computed } from "vue";
import {
  EstimateConfidence,
  ExplanationConfidence,
} from "@fund-explainer/shared";

const props = defineProps<{
  estimate?: EstimateConfidence;
  explanation?: ExplanationConfidence;
  small?: boolean;
}>();

const estimateLabel = computed(() => {
  switch (props.estimate) {
    case EstimateConfidence.HIGH:
      return "高精度";
    case EstimateConfidence.MEDIUM:
      return "中等精度";
    case EstimateConfidence.LOW:
      return "低精度";
    case EstimateConfidence.UNSUPPORTED:
      return "不支持";
    default:
      return "";
  }
});

const estimateColor = computed(() => {
  switch (props.estimate) {
    case EstimateConfidence.HIGH:
      return "#07C160";
    case EstimateConfidence.MEDIUM:
      return "#ED8936";
    case EstimateConfidence.LOW:
      return "#E53E3E";
    default:
      return "#A0AEC0";
  }
});

const explanationLabel = computed(() => {
  switch (props.explanation) {
    case ExplanationConfidence.HIGH:
      return "可验证";
    case ExplanationConfidence.MEDIUM:
      return "部分可验证";
    case ExplanationConfidence.LOW:
      return "供参考";
    default:
      return "";
  }
});

const cls = computed(() => (props.small ? "confidence--small" : ""));
</script>

<template>
  <view class="confidence" :class="cls">
    <view v-if="estimate" class="confidence__item">
      <view
        class="confidence__dot"
        :style="{ backgroundColor: estimateColor }"
      />
      <text class="confidence__label">估算：{{ estimateLabel }}</text>
    </view>
    <view v-if="explanation" class="confidence__item">
      <view class="confidence__dot confidence__dot--explain" />
      <text class="confidence__label">解释：{{ explanationLabel }}</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.confidence {
  display: flex;
  gap: 16rpx;

  &--small {
    .confidence__label {
      font-size: 20rpx;
    }
  }

  &__item {
    display: flex;
    align-items: center;
    gap: 6rpx;
  }

  &__dot {
    width: 12rpx;
    height: 12rpx;
    border-radius: 50%;
    flex-shrink: 0;

    &--explain {
      background-color: #718096;
    }
  }

  &__label {
    font-size: 22rpx;
    color: #718096;
  }
}
</style>
