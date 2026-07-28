<script setup lang="ts">
import { ref } from "vue";
import type { FundDetail } from "@fund-explainer/shared";
import { EstimateConfidence } from "@fund-explainer/shared";
import ConfidenceBadge from "./ConfidenceBadge.vue";

defineProps<{
  fund: FundDetail;
}>();

const showDetail = ref(false);

function toggleDetail() {
  showDetail.value = !showDetail.value;
}
</script>

<template>
  <view class="explanation">
    <!-- 第一层：一句话结论 -->
    <view class="explanation__summary">
      <view class="explanation__icon">💡</view>
      <text class="explanation__text">{{ fund.oneLiner }}</text>
    </view>

    <!-- 第二层：数字依据 -->
    <view class="explanation__evidence">
      <text class="explanation__section-title">📊 数字依据</text>
      <view v-for="(item, i) in fund.evidence" :key="i" class="explanation__evidence-item">
        <text class="explanation__bullet">·</text>
        <text>{{ item }}</text>
      </view>
    </view>

    <!-- 第三层：专业说明（可折叠） -->
    <view class="explanation__detail-toggle" @click="toggleDetail">
      <text>📖 专业说明</text>
      <text class="explanation__arrow">{{ showDetail ? '▾' : '▸' }}</text>
    </view>
    <view v-if="showDetail" class="explanation__detail">
      <text class="explanation__detail-text">{{ fund.professionalNote }}</text>
      <view class="explanation__meta">
        <text>数据来源：{{ fund.sourceDescription }}</text>
      </view>
    </view>

    <!-- 可信度 -->
    <view class="explanation__confidence">
      <ConfidenceBadge
        :estimate="fund.estimateConfidence"
        :explanation="fund.explanationConfidence"
      />
    </view>

    <!-- 低可信度警告 -->
    <view
      v-if="
        fund.estimateConfidence === EstimateConfidence.LOW ||
        fund.estimateConfidence === EstimateConfidence.UNSUPPORTED
      "
      class="explanation__warning"
    >
      <text>该基金暂不适合进行高精度盘中估算，仅展示大致方向。</text>
    </view>

    <!-- 实验功能提示 -->
    <view v-if="fund.experimentFlag" class="explanation__experimental">
      <text>实验功能：结果仅根据有限公开信息模拟生成。</text>
    </view>

    <!-- 局限提示 -->
    <view class="explanation__limitations">
      <text class="explanation__limitations-label">⚠️ 局限提示</text>
      <text class="explanation__limitations-text">{{ fund.limitations }}</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.explanation {
  padding: 24rpx 0;

  &__summary {
    display: flex;
    align-items: flex-start;
    gap: 12rpx;
    padding: 24rpx;
    background: #EBF2FF;
    border-radius: 16rpx;
    margin-bottom: 24rpx;
  }

  &__icon {
    font-size: 28rpx;
    flex-shrink: 0;
  }

  &__text {
    font-size: 28rpx;
    color: #2D3748;
    line-height: 1.6;
  }

  &__section-title {
    font-size: 28rpx;
    font-weight: 600;
    color: #1A1A2E;
    display: block;
    margin-bottom: 16rpx;
  }

  &__evidence {
    margin-bottom: 24rpx;
  }

  &__evidence-item {
    display: flex;
    gap: 8rpx;
    padding: 6rpx 0;
    font-size: 26rpx;
    color: #4A5568;
    line-height: 1.6;
  }

  &__bullet {
    color: #A0AEC0;
  }

  &__detail-toggle {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 20rpx 0;
    font-size: 28rpx;
    font-weight: 600;
    color: #1A1A2E;
    border-top: 1rpx solid #EDF2F7;
  }

  &__arrow {
    color: #A0AEC0;
  }

  &__detail {
    padding-bottom: 24rpx;
  }

  &__detail-text {
    font-size: 26rpx;
    color: #4A5568;
    line-height: 1.8;
    display: block;
    margin-bottom: 16rpx;
  }

  &__meta {
    font-size: 22rpx;
    color: #A0AEC0;
    line-height: 1.6;
  }

  &__confidence {
    padding: 16rpx 0;
    border-top: 1rpx solid #EDF2F7;
  }

  &__warning {
    margin-top: 16rpx;
    padding: 16rpx 20rpx;
    background: #FFF5EB;
    border-radius: 12rpx;

    text {
      font-size: 24rpx;
      color: #ED8936;
      line-height: 1.6;
    }
  }

  &__experimental {
    margin-top: 12rpx;
    padding: 16rpx 20rpx;
    background: #EBF2FF;
    border-radius: 12rpx;

    text {
      font-size: 24rpx;
      color: #2B6FF2;
      line-height: 1.6;
    }
  }

  &__limitations {
    margin-top: 20rpx;

    &-label {
      font-size: 24rpx;
      color: #A0AEC0;
      display: block;
      margin-bottom: 8rpx;
    }

    &-text {
      font-size: 24rpx;
      color: #A0AEC0;
      line-height: 1.6;
    }
  }
}
</style>
