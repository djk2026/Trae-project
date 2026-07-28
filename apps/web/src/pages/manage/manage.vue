<script setup lang="ts">
import { ref, onMounted } from "vue";
import { usePortfolioStore } from "../../stores/portfolio";
import { HoldingMode } from "@fund-explainer/shared";
import ConfirmDialog from "../../components/ConfirmDialog.vue";
import EmptyState from "../../components/EmptyState.vue";

const store = usePortfolioStore();

// 删除确认
const deleteTarget = ref<string | null>(null);

function showDeleteConfirm(fundCode: string) {
  deleteTarget.value = fundCode;
}

function confirmDelete() {
  if (deleteTarget.value) {
    store.removeHolding(deleteTarget.value);
    deleteTarget.value = null;
  }
}

function cancelDelete() {
  deleteTarget.value = null;
}

// 清空确认
const showClearConfirm = ref(false);

function confirmClear() {
  store.clearHoldings();
  showClearConfirm.value = false;
}

function cancelClear() {
  showClearConfirm.value = false;
}

// 排序
function moveUp(index: number) {
  if (index > 0) {
    store.moveHolding(index, index - 1);
  }
}

function moveDown(index: number) {
  if (index < store.holdings.length - 1) {
    store.moveHolding(index, index + 1);
  }
}

// 跳转添加基金
function goAddFund() {
  uni.navigateTo({ url: "/pages/search/search" });
}

// 跳转修改金额
function goAmount(fundCode: string) {
  uni.navigateTo({ url: `/pages/amount/amount?fundCode=${fundCode}` });
}

// 获取基金名称（从缓存或计算结果）
function getFundName(fundCode: string): string {
  const cached = store.fundNames[fundCode];
  if (cached) return cached;
  // 尝试从计算结果中获取
  if (store.portfolioResult) {
    const contrib = store.portfolioResult.contributions.find(
      (c) => c.fundCode === fundCode
    );
    if (contrib) return contrib.fundName;
  }
  return fundCode;
}

// 获取被删除基金名称
function getDeleteFundName(): string {
  if (!deleteTarget.value) return "";
  return getFundName(deleteTarget.value);
}

// 模式标签文案
function modeLabel(mode: HoldingMode): string {
  return mode === HoldingMode.REAL ? "真实" : "模拟";
}

// 加载时获取计算结果以填充 fundNames
onMounted(() => {
  store.fetchPortfolioCalculation();
});
</script>

<template>
  <view class="container">
    <!-- 顶部：持仓模式标签 -->
    <view class="mode-bar">
      <view
        class="mode-bar__tag"
        :class="{
          'mode-bar__tag--real': store.isReal,
          'mode-bar__tag--simulation': store.isSimulation,
        }"
      >
        <text>{{ store.isReal ? "真实持仓" : "模拟体验" }}</text>
      </view>
      <text class="mode-bar__count">共 {{ store.holdingCount }} 只基金</text>
    </view>

    <!-- 加载中 -->
    <view v-if="store.isLoading && store.holdingCount > 0" class="status">
      <text>加载中...</text>
    </view>

    <!-- 空状态 -->
    <view v-if="store.holdingCount === 0" class="empty-wrap">
      <EmptyState>
        <template #title>暂无持仓</template>
        <template #desc>添加基金，开始管理你的持仓组合</template>
        <template #action>
          <view class="add-btn" @click="goAddFund">
            <text>添加基金</text>
          </view>
        </template>
      </EmptyState>
    </view>

    <!-- 持仓列表 -->
    <view v-else-if="!store.isLoading" class="list">
      <view
        v-for="(holding, index) in store.holdings"
        :key="holding.fundCode"
        class="list__item"
        @click="goAmount(holding.fundCode)"
      >
        <!-- 排序按钮 -->
        <view class="list__sort">
          <view
            class="list__sort-btn"
            :class="{ 'list__sort-btn--disabled': index === 0 }"
            @click.stop="moveUp(index)"
          >
            <text>▲</text>
          </view>
          <view
            class="list__sort-btn"
            :class="{ 'list__sort-btn--disabled': index === store.holdings.length - 1 }"
            @click.stop="moveDown(index)"
          >
            <text>▼</text>
          </view>
        </view>

        <!-- 基金信息 -->
        <view class="list__info">
          <text class="list__name">{{ getFundName(holding.fundCode) }}</text>
          <view class="list__detail">
            <text class="list__code">{{ holding.fundCode }}</text>
            <text class="list__amount">¥{{ holding.amount.toLocaleString() }}</text>
            <view
              class="list__mode-tag"
              :class="{
                'list__mode-tag--real': holding.mode === HoldingMode.REAL,
                'list__mode-tag--simulation': holding.mode === HoldingMode.SIMULATION,
              }"
            >
              <text>{{ modeLabel(holding.mode) }}</text>
            </view>
          </view>
        </view>

        <!-- 删除按钮 -->
        <view class="list__delete" @click.stop="showDeleteConfirm(holding.fundCode)">
          <text>删除</text>
        </view>
      </view>
    </view>

    <!-- 清空全部持仓 -->
    <view v-if="store.holdingCount > 0" class="clear-bar">
      <view class="clear-bar__btn" @click="showClearConfirm = true">
        <text>清空全部持仓</text>
      </view>
    </view>

    <!-- 删除确认弹窗 -->
    <ConfirmDialog
      :show="deleteTarget !== null"
      :message="`确认删除「${getDeleteFundName()}」吗？删除后无法恢复。`"
      @confirm="confirmDelete"
      @cancel="cancelDelete"
    />

    <!-- 清空确认弹窗 -->
    <ConfirmDialog
      :show="showClearConfirm"
      message="确认清空全部持仓吗？此操作不可恢复。"
      @confirm="confirmClear"
      @cancel="cancelClear"
    />
  </view>
</template>

<style lang="scss">
.container {
  min-height: 100vh;
  background-color: #f5f5f5;
  display: flex;
  flex-direction: column;
}

.mode-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 32rpx;
  background: #ffffff;

  &__tag {
    padding: 8rpx 24rpx;
    border-radius: 8rpx;

    &--real {
      background: #e6f7ed;
      text {
        font-size: 24rpx;
        color: #07c160;
        font-weight: 500;
      }
    }

    &--simulation {
      background: #ebf2ff;
      text {
        font-size: 24rpx;
        color: #2b6ff2;
        font-weight: 500;
      }
    }
  }

  &__count {
    font-size: 24rpx;
    color: #a0aec0;
  }
}

.status {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;

  text {
    font-size: 26rpx;
    color: #718096;
  }
}

.empty-wrap {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.add-btn {
  padding: 20rpx 48rpx;
  background: #2b6ff2;
  border-radius: 16rpx;

  text {
    font-size: 28rpx;
    color: #ffffff;
  }
}

.list {
  flex: 1;
  padding: 24rpx 32rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.list__item {
  display: flex;
  align-items: center;
  gap: 16rpx;
  background: #ffffff;
  border-radius: 16rpx;
  padding: 24rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.03);
}

.list__sort {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  flex-shrink: 0;
}

.list__sort-btn {
  width: 44rpx;
  height: 36rpx;
  display: flex;
  align-items: center;
  justify-content: center;

  text {
    font-size: 20rpx;
    color: #2b6ff2;
  }

  &--disabled {
    text {
      color: #cbd5e0;
    }
  }
}

.list__info {
  flex: 1;
  min-width: 0;
}

.list__name {
  font-size: 30rpx;
  font-weight: 600;
  color: #1a1a2e;
  display: block;
  margin-bottom: 8rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.list__detail {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.list__code {
  font-size: 24rpx;
  color: #a0aec0;
}

.list__amount {
  font-size: 24rpx;
  color: #4a5568;
  font-weight: 500;
}

.list__mode-tag {
  padding: 2rpx 12rpx;
  border-radius: 6rpx;

  &--real {
    background: #e6f7ed;
    text {
      font-size: 20rpx;
      color: #07c160;
    }
  }

  &--simulation {
    background: #ebf2ff;
    text {
      font-size: 20rpx;
      color: #2b6ff2;
    }
  }
}

.list__delete {
  flex-shrink: 0;
  padding: 8rpx 20rpx;
  border-radius: 12rpx;
  background: #fff5f5;

  text {
    font-size: 24rpx;
    color: #e53e3e;
  }
}

.clear-bar {
  padding: 24rpx 32rpx;
  padding-bottom: 48rpx;
}

.clear-bar__btn {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24rpx;
  border-radius: 16rpx;
  border: 2rpx solid #e53e3e;

  text {
    font-size: 28rpx;
    color: #e53e3e;
    font-weight: 500;
  }
}
</style>
