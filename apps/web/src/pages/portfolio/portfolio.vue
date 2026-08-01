<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import { usePortfolioStore } from "../../stores/portfolio";
import { DataMode } from "@fund-explainer/shared";
import PortfolioSummaryCard from "../../components/PortfolioSummaryCard.vue";
import FundContributionCard from "../../components/FundContributionCard.vue";
import EmptyState from "../../components/EmptyState.vue";
import { formatBeijingTime } from "../../utils/format";

const store = usePortfolioStore();

const showDetail = ref(false);

function formatPnL(value: number): string {
  const sign = value >= 0 ? "+" : "-";
  return sign + "¥" + Math.abs(value).toFixed(2);
}

function formatPercent(value: number | null): string {
  if (value == null) return "--";
  const sign = value >= 0 ? "+" : "-";
  return sign + (Math.abs(value) * 100).toFixed(2) + "%";
}

const isEmpty = computed(() => store.holdingCount === 0);

// 排序后的贡献列表
const sortedContributions = computed(() => {
  if (!store.portfolioResult) return [];
  return [...store.portfolioResult.contributions].sort(
    (a, b) => Math.abs(b.estimatedPnL) - Math.abs(a.estimatedPnL)
  );
});

function pnlColor(value: number | null): string {
  if (value == null) return "#A0AEC0";
  return value >= 0 ? "#E53E3E" : "#07C160";
}

function goAddFund() {
  uni.navigateTo({ url: "/pages/search/search" });
}

function goDetail(fundCode: string) {
  uni.navigateTo({
    url: `/pages/explanation/explanation?fundCode=${fundCode}`,
  });
}

function goManagement() {
  uni.navigateTo({ url: "/pages/manage/manage" });
}

function goHistory() {
  uni.navigateTo({ url: "/pages/history/history" });
}

async function handleRefresh() {
  try {
    // 先尝试刷新公开市场数据（如果是PUBLIC_NETWORK模式）
    await store.refreshPublicData();
    await store.fetchPortfolioCalculation();
    await store.fetchDataStatus();
    uni.showToast({ title: "数据已更新", icon: "none", duration: 1500 });
  } catch {
    uni.showToast({ title: "刷新失败", icon: "none", duration: 1500 });
  }
}

async function handleRestoreDemo() {
  await store.restoreDemoScenario();
  uni.showToast({ title: "已恢复演示组合", icon: "none", duration: 1500 });
}

// 返回首页
function goHome() {
  uni.reLaunch({ url: "/pages/onboarding/onboarding" });
}

// 页面加载时获取计算和数据状态
let autoRefreshed = false;
onMounted(() => {
  store.fetchDataStatus().then(() => {
    // 公开网络模式下自动刷新一次市场数据
    if (!autoRefreshed && store.dataStatus?.effectiveMode === DataMode.PUBLIC_NETWORK) {
      autoRefreshed = true;
      store.refreshPublicData();
    }
  });
  store.fetchPortfolioCalculation();
});

// 监听持仓变化后重新计算（延迟防抖，避免排序触发）
let calcTimer: ReturnType<typeof setTimeout> | null = null;
watch(
  () => store.holdings,
  () => {
    if (calcTimer) clearTimeout(calcTimer);
    calcTimer = setTimeout(() => {
      store.fetchPortfolioCalculation();
    }, 100);
  },
  { deep: true }
);
</script>

<template>
  <view class="portfolio">
    <!-- 导航栏 -->
    <view class="portfolio__navbar">
      <text class="portfolio__navbar-home" @tap="goHome">← 首页</text>
      <text class="portfolio__navbar-title">我的持仓</text>
      <view v-if="!isEmpty" class="portfolio__navbar-actions">
        <text class="portfolio__navbar-action" @tap="goHistory">📊 回顾</text>
        <text class="portfolio__navbar-action" @tap="goManagement">管理</text>
      </view>
    </view>

    <!-- 空状态 -->
    <view v-if="isEmpty" class="portfolio__empty">
      <EmptyState>
        <template #title>暂未添加基金</template>
        <template #desc>添加你持有的基金，查看今日预计收益</template>
        <template #action>
          <view class="portfolio__empty-actions">
            <view class="portfolio__add-btn portfolio__add-btn--empty" @tap="goAddFund">
              <text>添加基金</text>
            </view>
            <view class="portfolio__restore-btn" @tap="handleRestoreDemo">
              <text>恢复默认演示组合</text>
            </view>
          </view>
        </template>
      </EmptyState>
    </view>

    <!-- 加载中 -->
    <view v-if="!isEmpty && store.isLoading" class="portfolio__status">
      <text class="portfolio__status-text">正在计算...</text>
    </view>

    <!-- 加载错误 -->
    <view v-if="!isEmpty && !store.isLoading && store.loadError" class="portfolio__error">
      <text class="portfolio__error-text">{{ store.loadError }}</text>
      <view class="portfolio__retry-btn" @tap="handleRefresh">
        <text>重试</text>
      </view>
    </view>

    <!-- 持仓内容 -->
    <template v-if="!isEmpty && !store.isLoading && store.portfolioResult">
      <!-- 今日预计收益卡片 -->
      <PortfolioSummaryCard
        :amount="store.portfolioResult.estimatedReturnAmount"
        :is-demo="store.isSimulation"
      >
        <template #pnl>
          <text :style="{ color: pnlColor(store.portfolioResult.estimatedReturnAmount) }">
            {{ formatPnL(store.portfolioResult.estimatedReturnAmount) }}
          </text>
        </template>
        <template #return>
          <text
            :style="{
              color: pnlColor(store.portfolioResult.estimatedChangePercent),
              fontSize: '32rpx',
              fontWeight: 700,
            }"
          >
            {{ formatPercent(store.portfolioResult.estimatedChangePercent) }}
          </text>
        </template>
        <template #meta>
          <text>总额 ¥{{ store.portfolioResult.totalAmount.toLocaleString() }}</text>
          <text>{{ store.portfolioResult.contributions.length }} 只基金</text>
          <text v-if="store.portfolioResult.calculationCoverage < 1">
            估算覆盖 {{ (store.portfolioResult.calculationCoverage * 100).toFixed(0) }}%
          </text>
          <text class="portfolio__data-mode">{{ store.dataModeLabel }}</text>
        </template>
        <template #actions>
          <view class="portfolio__refresh-btn" @tap="handleRefresh">
            <text>刷新</text>
          </view>
        </template>
      </PortfolioSummaryCard>

      <!-- 基金收益贡献列表 -->
      <view class="portfolio__section">
        <view class="portfolio__section-header">
          <text class="portfolio__section-title">收益贡献</text>
        </view>
        <view class="portfolio__list">
          <FundContributionCard
            v-for="c in sortedContributions"
            :key="c.fundCode"
            :contribution="c"
            @tap="goDetail(c.fundCode)"
          />
        </view>
      </view>

      <!-- 持仓解读 -->
      <view class="portfolio__section">
        <view class="portfolio__section-header">
          <text class="portfolio__section-title">持仓解读</text>
          <view class="portfolio__interpretation-tag">
            <template v-if="store.analysisResult?.generatedBy === 'AI'">
              <text>AI生成·{{ store.dataModeLabel }}</text>
            </template>
            <template v-else>
              <text>规则解读·{{ store.dataModeLabel }}</text>
            </template>
          </view>
        </view>
        <!-- 加载中 -->
        <view v-if="store.isAnalysisLoading" class="portfolio__interpretation">
          <text class="portfolio__status-text">正在生成持仓解读...</text>
        </view>
        <!-- 三层解读 -->
        <view v-else-if="store.analysisResult" class="portfolio__interpretation">
          <!-- 第一层：summary -->
          <text class="portfolio__interpretation-text" style="font-weight:600;margin-bottom:16rpx;">
            {{ store.analysisResult.summary }}
          </text>
          <!-- 第二层：evidence -->
          <view class="portfolio__analysis-layer" style="margin-top: 16rpx;">
            <text class="portfolio__analysis-label">数字依据</text>
            <view v-for="(e, i) in store.analysisResult.evidence" :key="i" class="portfolio__analysis-item">
              <text class="portfolio__analysis-dot">•</text>
              <text class="portfolio__analysis-item-text">{{ e }}</text>
            </view>
          </view>
          <!-- 第三层折叠 -->
          <view class="portfolio__analysis-more" @tap="showDetail = !showDetail">
            <text>{{ showDetail ? '收起详细说明' : '查看详细说明' }}</text>
            <text class="portfolio__analysis-arrow">{{ showDetail ? '▲' : '▼' }}</text>
          </view>
          <view v-if="showDetail" class="portfolio__analysis-detail">
            <text class="portfolio__analysis-text">{{ store.analysisResult.professionalExplanation }}</text>
            <view v-if="store.analysisResult.limitations.length > 0" style="margin-top:16rpx;">
              <text class="portfolio__analysis-label">局限提示</text>
              <view v-for="(l, i) in store.analysisResult.limitations" :key="i" class="portfolio__analysis-item">
                <text class="portfolio__analysis-dot">•</text>
                <text class="portfolio__analysis-item-text">{{ l }}</text>
              </view>
            </view>
            <view style="margin-top:16rpx;">
              <text class="portfolio__analysis-label">数据来源</text>
              <view v-for="(s, i) in store.analysisResult.sources" :key="i" class="portfolio__analysis-item">
                <text class="portfolio__analysis-dot">•</text>
                <text class="portfolio__analysis-item-text">{{ s }}</text>
              </view>
            </view>
          </view>
        </view>
        <!-- 兜底：使用规则解读 -->
        <view v-else class="portfolio__interpretation">
          <text class="portfolio__interpretation-text">
            {{ store.ruleInterpretation?.text ?? "" }}
          </text>
        </view>
      </view>

      <!-- 数据来源提示 -->
      <view class="portfolio__demo-notice">
        <text>{{ store.dataSourceText }}</text>
        <text v-if="store.dataStatus?.dataTimestamp" class="portfolio__data-time">
          数据时间：{{ formatBeijingTime(store.dataStatus.dataTimestamp) }}
        </text>
      </view>
    </template>

    <!-- 浮动添加按钮 -->
    <view v-if="!isEmpty" class="portfolio__fab" @tap="goAddFund">
      <text class="portfolio__fab-text">+ 添加基金</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.portfolio {
  min-height: 100vh;
  background: #F7FAFC;
  padding-bottom: 120rpx;

  &__navbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 24rpx 32rpx;
    background: #FFFFFF;
    border-bottom: 1rpx solid #F0F0F0;
  }

  &__navbar-title {
    font-size: 32rpx;
    font-weight: 600;
    color: #1A1A2E;
    flex: 1;
    text-align: center;
  }

  &__navbar-home {
    font-size: 28rpx;
    color: #2B6FF2;
    flex-shrink: 0;
  }

  &__navbar-actions {
    display: flex;
    align-items: center;
    gap: 24rpx;
  }

  &__navbar-action {
    font-size: 28rpx;
    color: #4A5568;
  }

  &__empty {
    padding-top: 160rpx;
  }

  &__add-btn {
    padding: 20rpx 48rpx;
    border-radius: 16rpx;
    background: linear-gradient(135deg, #1A1A2E, #2D3748);
    text-align: center;

    text {
      color: #FFFFFF;
      font-size: 28rpx;
      font-weight: 600;
    }
  }

  &__add-btn--empty {
    width: auto;
  }

  &__status {
    display: flex;
    justify-content: center;
    padding: 80rpx 0;

    &-text {
      font-size: 26rpx;
      color: #718096;
    }
  }

  &__thinking-box {
    margin-top: 24rpx;
    padding: 20rpx 24rpx;
    background: #2D3748;
    border-radius: 12rpx;
    max-height: 400rpx;
    overflow-y: auto;
    text-align: left;
  }

  &__thinking-label {
    display: block;
    font-size: 22rpx;
    color: #A0AEC0;
    margin-bottom: 12rpx;
    font-weight: 600;
  }

  &__thinking-text {
    display: block;
    font-size: 24rpx;
    color: #CBD5E0;
    line-height: 1.6;
    white-space: pre-wrap;
    word-break: break-all;
  }

  &__error {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 80rpx 32rpx;
    gap: 24rpx;

    &-text {
      font-size: 26rpx;
      color: #E53E3E;
      text-align: center;
      line-height: 1.6;
    }
  }

  &__retry-btn {
    padding: 16rpx 48rpx;
    background: #2B6FF2;
    border-radius: 16rpx;

    text {
      font-size: 28rpx;
      color: #FFFFFF;
      font-weight: 500;
    }
  }

  &__section {
    margin: 24rpx 24rpx 0;
  }

  &__section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 16rpx;
  }

  &__section-title {
    font-size: 28rpx;
    font-weight: 600;
    color: #1A1A2E;
  }

  &__list {
    display: flex;
    flex-direction: column;
  }

  &__interpretation-tag {
    padding: 4rpx 12rpx;
    background: #EDF2F7;
    border-radius: 8rpx;

    text {
      font-size: 20rpx;
      color: #718096;
    }
  }

  &__interpretation {
    background: #FFFFFF;
    border-radius: 20rpx;
    padding: 28rpx;
    box-shadow: 0 2rpx 16rpx rgba(0, 0, 0, 0.04);
  }

  &__interpretation-text {
    font-size: 28rpx;
    color: #2D3748;
    line-height: 1.7;
  }

  &__demo-notice {
    text-align: center;
    padding: 32rpx 24rpx;

    text {
      font-size: 22rpx;
      color: #A0AEC0;
      display: block;
    }
  }

  &__data-time {
    font-size: 20rpx !important;
    color: #C0C8D0 !important;
    margin-top: 8rpx !important;
  }

  &__data-mode {
    font-size: 20rpx !important;
    color: #718096 !important;
    padding: 2rpx 8rpx;
    background: #EDF2F7;
    border-radius: 6rpx;
  }

  &__empty-actions {
    display: flex;
    flex-direction: column;
    gap: 16rpx;
  }

  &__restore-btn {
    padding: 16rpx 48rpx;
    border-radius: 16rpx;
    border: 2rpx solid #1A1A2E;
    text-align: center;

    text {
      color: #1A1A2E;
      font-size: 28rpx;
      font-weight: 500;
    }
  }

  &__analysis-layer {
    margin-bottom: 12rpx;
  }

  &__analysis-label {
    font-size: 24rpx;
    color: #718096;
    font-weight: 500;
    margin-bottom: 8rpx;
    display: block;
  }

  &__analysis-item {
    display: flex;
    gap: 8rpx;
    margin-bottom: 4rpx;
    line-height: 1.6;
  }

  &__analysis-dot {
    font-size: 24rpx;
    color: #718096;
    flex-shrink: 0;
  }

  &__analysis-item-text {
    font-size: 24rpx;
    color: #4A5568;
    flex: 1;
  }

  &__analysis-more {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8rpx;
    padding: 16rpx 0 0;
    cursor: pointer;

    text {
      font-size: 24rpx;
      color: #2B6FF2;
    }
  }

  &__analysis-arrow {
    font-size: 20rpx !important;
  }

  &__analysis-detail {
    margin-top: 16rpx;
    padding-top: 16rpx;
    border-top: 1rpx solid #F0F0F0;
  }

  &__analysis-text {
    font-size: 24rpx;
    color: #4A5568;
    line-height: 1.7;
  }

  &__refresh-btn {
    padding: 8rpx 20rpx;
    background: rgba(255, 255, 255, 0.15);
    border-radius: 12rpx;

    text {
      font-size: 22rpx;
      color: rgba(255, 255, 255, 0.8);
    }
  }

  &__fab {
    position: fixed;
    bottom: 48rpx;
    left: 50%;
    transform: translateX(-50%);
    padding: 24rpx 56rpx;
    background: linear-gradient(135deg, #1A1A2E, #2D3748);
    border-radius: 48rpx;
    box-shadow: 0 8rpx 24rpx rgba(26, 26, 46, 0.3);
    z-index: 100;
    text-align: center;
  }

  &__fab-text {
    font-size: 28rpx;
    font-weight: 600;
    color: #FFFFFF;
  }
}

/* 桌面端居中 */
@media (min-width: 430px) {
  .portfolio {
    max-width: 430px;
    margin: 0 auto;
  }
}
</style>
