<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
import { onShow } from "@dcloudio/uni-app";
import { usePortfolioStore } from "../../stores/portfolio";
import { DataMode, EstimateConfidence } from "@fund-explainer/shared";
import type { PortfolioFundContribution } from "@fund-explainer/shared";
import EmptyState from "../../components/EmptyState.vue";
import { formatBeijingTime } from "../../utils/format";
import { apiClient } from "../../api/client";

const store = usePortfolioStore();

// ──────── 同代码基金合并逻辑 ────────

interface MergedContribution extends PortfolioFundContribution {
  mergedCount: number;
}

/** 按 fundCode 分组合并，同代码基金合并为一条（用 ref+watch 避免 uni-app 编译器 TDZ） */
const mergedContributions = ref<MergedContribution[]>([]);

const mergedTotalAmount = ref(0);
const mergedTotalPnL = ref(0);
const mergedChangePercent = ref<number | null>(null);

function _recalcMerged() {
  const result: MergedContribution[] = [];
  const pr = store.portfolioResult;
  if (!pr) {
    mergedContributions.value = [];
    mergedTotalAmount.value = 0;
    mergedTotalPnL.value = 0;
    mergedChangePercent.value = null;
    return;
  }
  const contributions = pr.contributions;

  const groups = new Map<string, PortfolioFundContribution[]>();
  for (const c of contributions) {
    if (!groups.has(c.fundCode)) groups.set(c.fundCode, []);
    groups.get(c.fundCode)!.push(c);
  }

  let totalAmount = 0;
  let totalPnL = 0;

  for (const items of groups.values()) {
    const amt = items.reduce((s, i) => s + i.amount, 0);
    const pnl = items.reduce((s, i) => s + i.estimatedPnL, 0);

    let weightedReturn: number | null = null;
    const validReturns = items.filter((i) => i.estimatedReturn != null);
    if (validReturns.length > 0) {
      weightedReturn = validReturns.reduce(
        (s, i) => s + (i.amount / amt) * i.estimatedReturn!,
        0,
      );
    }

    totalAmount += amt;
    totalPnL += pnl;

    const first = items[0];
    result.push({
      ...first,
      amount: amt,
      estimatedPnL: pnl,
      estimatedReturn: weightedReturn,
      contributionRate: amt / contributions.reduce((s, c) => s + c.amount, 0),
      mergedCount: items.length,
    });
  }

  mergedContributions.value = result;
  mergedTotalAmount.value = totalAmount;
  mergedTotalPnL.value = totalPnL;

  if (totalAmount <= 0) {
    mergedChangePercent.value = null;
  } else {
    const valid = result.filter((c) => c.estimatedReturn != null);
    mergedChangePercent.value =
      valid.length > 0
        ? valid.reduce((s, c) => s + (c.amount / totalAmount) * c.estimatedReturn!, 0)
        : null;
  }
}

watch(() => store.portfolioResult, _recalcMerged, { immediate: true });

// ──────── 涨跌分布与重点持仓 ────────
const upCount = computed(() => mergedContributions.value.filter(c => c.estimatedPnL > 0).length);
const downCount = computed(() => mergedContributions.value.filter(c => c.estimatedPnL < 0).length);

const topGainers = computed(() =>
  mergedContributions.value.filter(c => c.estimatedPnL > 0).sort((a, b) => b.estimatedPnL - a.estimatedPnL).slice(0, 2)
);

const topLosers = computed(() =>
  mergedContributions.value.filter(c => c.estimatedPnL < 0).sort((a, b) => a.estimatedPnL - b.estimatedPnL).slice(0, 2)
);

const showAll = ref(false);
const whyExpanded = ref<Set<string>>(new Set());

function toggleWhy(fundCode: string) {
  if (whyExpanded.value.has(fundCode)) {
    whyExpanded.value.delete(fundCode);
  } else {
    whyExpanded.value.add(fundCode);
  }
  // 触发响应式更新
  whyExpanded.value = new Set(whyExpanded.value);
}

function getWhyText(fundCode: string, c: MergedContribution): string {
  if (store.analysisResult?.perFundAnalysis?.[fundCode]) {
    return store.analysisResult.perFundAnalysis[fundCode];
  }
  const changeStr = c.estimatedReturn != null
    ? (c.estimatedReturn >= 0 ? '上涨' : '下跌') + Math.abs(c.estimatedReturn * 100).toFixed(2) + '%'
    : '暂无涨跌数据';
  return `${c.fundName}今日估算${changeStr}。建议关注相关板块新闻了解背后原因。`;
}

// ──────── 知识卡片交互 ────────

interface ConceptSummary {
  conceptName: string;
  definition: string;
  relatedConcepts: string[];
}

/** 所有概念的名称→摘要缓存 */
const conceptCache = ref<Map<string, ConceptSummary>>(new Map());
/** 当前覆盖显示的概念名（null=显示AI原始卡片） */
const overrideConceptName = ref<string | null>(null);

/** 覆盖后的知识卡片数据 */
const overrideKnowledgeCard = computed(() => {
  if (!overrideConceptName.value) return null;
  const concept = conceptCache.value.get(overrideConceptName.value);
  if (!concept) return null;
  return {
    conceptName: concept.conceptName,
    definition: concept.definition,
    relatedConcepts: concept.relatedConcepts,
    source: "BUILTIN" as const,
  };
});

function onConceptTagClick(name: string) {
  if (conceptCache.value.has(name)) {
    overrideConceptName.value = name;
  }
}

/** 当前显示的知识卡片：优先展示用户点击的概念，否则展示AI生成的卡片。
 *  相关概念只保留知识库中存在的条目，确保全部可交互。 */
const displayedCard = computed(() => {
  let card = overrideKnowledgeCard.value || store.analysisResult?.knowledgeCard;
  if (!card) return null;
  if (card.relatedConcepts && card.relatedConcepts.length > 0) {
    const filtered = card.relatedConcepts.filter(c => conceptCache.value.has(c));
    if (filtered.length !== card.relatedConcepts.length) {
      card = { ...card, relatedConcepts: filtered };
    }
  }
  return card;
});

async function loadConceptCache() {
  try {
    const res = await apiClient.getConceptSummaries();
    if (res.success) {
      const map = new Map<string, ConceptSummary>();
      for (const c of res.data) {
        map.set(c.conceptName, c);
      }
      conceptCache.value = map;
    }
  } catch {
    // 静默失败，标签不可点击
  }
}

function isAiAnalysis(fundCode: string): boolean {
  return !!store.analysisResult?.perFundAnalysis?.[fundCode];
}

// ──────── 分页设置 ────────
const PAGE_SIZE = 5
const currentPage = ref(1)

const totalPages = computed(() =>
  Math.max(1, Math.ceil(mergedContributions.value.length / PAGE_SIZE))
)

const paginatedContributions = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return mergedContributions.value.slice(start, start + PAGE_SIZE)
})

function goToPage(page: number) {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
  }
}

// 当总页数减少时（如删除导致），自动修正当前页码
watch(totalPages, (newTotal) => {
  if (currentPage.value > newTotal) {
    currentPage.value = newTotal;
  }
});

const realHoldings = computed(() =>
  store.holdings.filter((h) => h.mode === "REAL")
);

const isEmpty = computed(() => realHoldings.value.length === 0);

// ──────── 工具函数 ────────

function formatPnL(value: number): string {
  const sign = value >= 0 ? "+" : "-";
  return sign + "¥" + Math.abs(value).toFixed(2);
}

function formatPercent(value: number | null): string {
  if (value == null) return "--";
  const sign = value >= 0 ? "+" : "-";
  return sign + (Math.abs(value) * 100).toFixed(2) + "%";
}

function formatAmount(value: number): string {
  return "¥" + value.toLocaleString();
}

function pnlColor(value: number | null): string {
  if (value == null) return "#A0AEC0";
  return value >= 0 ? "#E53E3E" : "#07C160";
}

function confidenceLabel(c: EstimateConfidence): string {
  const map: Record<string, string> = {
    HIGH: "高",
    MEDIUM: "中",
    LOW: "低",
    UNSUPPORTED: "不支持",
  };
  return map[c] || c;
}

function goDetail(fundCode: string, amount: number) {
  uni.navigateTo({
    url: `/pages/holding-detail/holding-detail?fundCode=${fundCode}&amount=${amount}&mode=REAL`,
  });
}

function goSearch() {
  uni.navigateTo({ url: "/pages/search/search" });
}

function onClearAll() {
  uni.showModal({
    title: "确认清空",
    content: "将清空全部持仓数据，此操作不可恢复。确定继续吗？",
    confirmText: "确认清空",
    cancelText: "取消",
    confirmColor: "#E53E3E",
    success: (res) => {
      if (res.confirm) {
        store.clearHoldings();
        store.fetchPortfolioCalculation();
        uni.showToast({ title: "已清空", icon: "success" });
      }
    },
  });
}

function goHome() {
  uni.reLaunch({ url: "/pages/onboarding/onboarding" });
}

function goHistory() {
  uni.navigateTo({ url: "/pages/history/history" });
}

function removeHolding(fundCode: string, fundName: string) {
  const count = store.holdings.filter((h) => h.fundCode === fundCode).length;
  const detail = count > 1 ? `（${count} 笔持仓）` : "";
  uni.showModal({
    title: "确认删除",
    content: `确定删除「${fundName}」${detail}吗？删除后不可恢复。`,
    success: (res) => {
      if (res.confirm) {
        // 先删除本地持仓
        store.removeHolding(fundCode);
        // 删除后，若当前页超出总页数则回退到最后一页
        const newTotal = Math.max(1, Math.ceil(
          mergedContributions.value.filter(c => c.fundCode !== fundCode).length / PAGE_SIZE
        ));
        if (currentPage.value > newTotal) {
          currentPage.value = newTotal;
        }
        uni.showToast({ title: "已删除", icon: "none", duration: 1500 });
        // 删除后自动刷新数据
        store.fetchPortfolioCalculation();
      }
    },
  });
}

async function handleRefresh() {
  try {
    await store.refreshPublicData();
    await store.fetchPortfolioCalculation(true); // forceAnalysis: 强制重新 AI 分析
    await store.fetchDataStatus();
    uni.showToast({ title: "数据已更新", icon: "none", duration: 1500 });
  } catch {
    uni.showToast({ title: "刷新失败", icon: "none", duration: 1500 });
  }
}

// 基金名称缓存
function getFundName(fundCode: string): string {
  if (store.portfolioResult) {
    const c = store.portfolioResult.contributions.find((x) => x.fundCode === fundCode);
    if (c) return c.fundName;
  }
  return store.fundNames[fundCode] || fundCode;
}

let autoRefreshed = false;
let initialLoadDone = false;
onMounted(() => {
  loadConceptCache();
  store.fetchDataStatus().then(() => {
    if (!autoRefreshed && store.dataStatus?.effectiveMode === DataMode.PUBLIC_NETWORK) {
      autoRefreshed = true;
      store.refreshPublicData();
    }
  });
  if (realHoldings.value.length > 0) {
    store.fetchPortfolioCalculation().then(() => { initialLoadDone = true; });
  } else {
    initialLoadDone = true;
  }
});

// 页面重新可见时刷新（从编辑页返回后更新金额），但跳过首次 mount 时的重复调用
onShow(() => {
  if (!initialLoadDone) return;
  if (realHoldings.value.length > 0) {
    store.fetchPortfolioCalculation();
  }
});
</script>

<template>
  <view class="page">
    <!-- 导航栏 -->
    <view class="nav">
      <view class="nav__left">
        <text class="nav__back" @tap="goHome">← 首页</text>
      </view>
      <text class="nav__title">📊 今日动态</text>
      <view class="nav__right">
        <text v-if="!isEmpty" class="nav__refresh" @tap="handleRefresh">刷新</text>
      </view>
    </view>

    <view class="history-entry" @tap="goHistory">
      <text class="history-entry__text">历史回顾</text>
    </view>

    <!-- 空状态 -->
    <view v-if="isEmpty" class="empty-wrap">
      <EmptyState>
        <template #title>暂未添加持仓</template>
        <template #desc>添加基金，查看今日预计收益</template>
        <template #action>
          <view class="add-btn" @tap="goSearch">
            <text>去添加基金</text>
          </view>
        </template>
      </EmptyState>
    </view>

    <!-- 有持仓 -->
    <template v-if="!isEmpty">
      <!-- 加载中 -->
      <view v-if="store.isLoading" class="status">
        <text>正在计算...</text>
      </view>

      <!-- 加载错误 -->
      <view v-if="!store.isLoading && store.loadError" class="error">
        <text>{{ store.loadError }}</text>
        <view class="error__retry" @tap="handleRefresh">
          <text>重试</text>
        </view>
      </view>

      <!-- 今日概览 -->
      <view v-if="!store.isLoading && store.portfolioResult" class="section">
        <view class="card card--summary">
          <text class="summary__label-text">你的持仓今天预计</text>
          <text
            class="summary__pnl"
            :style="{ color: pnlColor(mergedTotalPnL) }"
          >
            {{ formatPnL(mergedTotalPnL) }}
          </text>
          <view class="summary__dist">
            <text v-if="upCount > 0" class="summary__dist-up">↗ 上涨 {{ upCount }} 只</text>
            <text v-if="downCount > 0" class="summary__dist-down">↘ 下跌 {{ downCount }} 只</text>
            <text v-if="upCount === 0 && downCount === 0" class="summary__dist-flat">→ 持平</text>
          </view>
          <text class="summary__total">持有总金额：{{ formatAmount(mergedTotalAmount) }}</text>
          <text v-if="store.portfolioResult.dataTimestamp" class="summary__time">
            数据时间：{{ formatBeijingTime(store.portfolioResult.dataTimestamp) }}
          </text>
        </view>
      </view>

      <!-- 谁在涨？ -->
      <view v-if="!store.isLoading && topGainers.length > 0" class="section">
        <text class="section__title section__title--gain">📈 谁在涨？</text>
        <view
          v-for="c in topGainers"
          :key="c.fundCode"
          class="card card--gainer"
        >
          <view class="holding__main" @tap="goDetail(c.fundCode, c.amount)">
            <view class="holding__info">
              <text class="holding__name">{{ c.fundName }}</text>
              <text class="holding__code">{{ c.fundCode }}</text>
              <text class="holding__amount">{{ formatAmount(c.amount) }}</text>
            </view>
            <view class="holding__pnl-col">
              <text class="holding__pnl" style="color: #E53E3E">{{ formatPnL(c.estimatedPnL) }}</text>
              <text class="holding__return" style="color: #E53E3E">{{ formatPercent(c.estimatedReturn) }}</text>
            </view>
          </view>
          <view class="holding__why" @tap="toggleWhy(c.fundCode)">
            <text>📖 {{ whyExpanded.has(c.fundCode) ? '收起' : '为什么涨？' }}</text>
          </view>
          <view v-if="whyExpanded.has(c.fundCode)" class="holding__why-content">
            <text>{{ getWhyText(c.fundCode, c) }}</text>
            <text v-if="isAiAnalysis(c.fundCode)" class="why-disclaimer">以上解读由AI生成，仅供参考，不构成投资建议</text>
          </view>
        </view>
      </view>

      <!-- 谁在跌？ -->
      <view v-if="!store.isLoading && topLosers.length > 0" class="section">
        <text class="section__title section__title--loss">📉 谁在跌？</text>
        <view
          v-for="c in topLosers"
          :key="c.fundCode"
          class="card card--loser"
        >
          <view class="holding__main" @tap="goDetail(c.fundCode, c.amount)">
            <view class="holding__info">
              <text class="holding__name">{{ c.fundName }}</text>
              <text class="holding__code">{{ c.fundCode }}</text>
              <text class="holding__amount">{{ formatAmount(c.amount) }}</text>
            </view>
            <view class="holding__pnl-col">
              <text class="holding__pnl" style="color: #07C160">{{ formatPnL(c.estimatedPnL) }}</text>
              <text class="holding__return" style="color: #07C160">{{ formatPercent(c.estimatedReturn) }}</text>
            </view>
          </view>
          <view class="holding__why" @tap="toggleWhy(c.fundCode)">
            <text>📖 {{ whyExpanded.has(c.fundCode) ? '收起' : '为什么跌？' }}</text>
          </view>
          <view v-if="whyExpanded.has(c.fundCode)" class="holding__why-content">
            <text>{{ getWhyText(c.fundCode, c) }}</text>
            <text v-if="isAiAnalysis(c.fundCode)" class="why-disclaimer">以上解读由AI生成，仅供参考，不构成投资建议</text>
          </view>
        </view>
      </view>

      <!-- 全部持仓（折叠区） -->
      <view v-if="!store.isLoading && mergedContributions.length > 0" class="section">
        <view class="collapse-header" @tap="showAll = !showAll">
          <text class="collapse-header__title">全部持仓（{{ mergedContributions.length }} 只）</text>
          <text class="collapse-header__arrow">{{ showAll ? '▲' : '▼' }}</text>
        </view>
        <view v-if="showAll">
          <view
            v-for="c in paginatedContributions"
            :key="c.fundCode"
            class="card card--holding"
          >
            <view class="holding__main" @tap="goDetail(c.fundCode, c.amount)">
              <view class="holding__info">
                <text class="holding__name">{{ c.fundName }}</text>
                <text class="holding__code">{{ c.fundCode }}</text>
              </view>
              <view class="holding__pnl-col">
                <text class="holding__pnl" :style="{ color: pnlColor(c.estimatedPnL) }">
                  {{ formatPnL(c.estimatedPnL) }}
                </text>
                <text class="holding__return" :style="{ color: pnlColor(c.estimatedReturn) }">
                  {{ formatPercent(c.estimatedReturn) }}
                </text>
              </view>
            </view>
            <view class="holding__footer">
              <view class="holding__meta">
                <text class="holding__amount">{{ formatAmount(c.amount) }}</text>
              </view>
              <view class="holding__actions">
                <text class="holding__edit" @tap="goDetail(c.fundCode, c.amount)">编辑</text>
                <text class="holding__del" @tap="removeHolding(c.fundCode, c.fundName)">删除</text>
              </view>
            </view>
          </view>

          <!-- 分页导航 -->
          <view v-if="mergedContributions.length > PAGE_SIZE" class="pagination">
            <view
              v-for="p in totalPages"
              :key="p"
              class="pagination__btn"
              :class="{ 'pagination__btn--active': p === currentPage }"
              @tap="goToPage(p)"
            >
              <text>{{ p }}</text>
            </view>
          </view>
        </view>
      </view>

      <!-- AI 解读区域 -->
      <view v-if="!store.isLoading && store.portfolioResult" class="section">
        <view class="card card--analysis">
          <view class="analysis__header">
            <text class="section__title">今天发生了什么？</text>
            <text v-if="store.isAnalysisLoading" class="analysis__loading">AI在分析...</text>
            <text v-else-if="store.analysisResult" class="analysis__badge">{{ store.analysisResult.generatedBy === 'AI' ? 'AI生成' : '自动解读' }}</text>
          </view>

          <view v-if="store.isAnalysisLoading" class="analysis__skeleton">
            <view class="skeleton-line" style="width: 100%"></view>
            <view class="skeleton-line" style="width: 80%"></view>
            <view class="skeleton-line" style="width: 60%"></view>
          </view>

          <!-- AI 分析失败时的兜底提示 -->
          <view v-else-if="!store.analysisResult" class="analysis__fallback">
            <text class="analysis__fallback-text">AI 分析未就绪，请稍后重试</text>
            <view class="analysis__fallback-retry" @click="store.fetchAnalysis()">
              <text>重新分析</text>
            </view>
          </view>

          <template v-if="store.analysisResult && !store.isAnalysisLoading">
            <view class="analysis__summary">
              <text class="analysis__summary-text">{{ store.analysisResult.summary }}</text>
            </view>

            <view v-if="store.analysisResult.evidence && store.analysisResult.evidence.length > 0" class="analysis__evidence">
              <text class="analysis__evidence-title">涨跌数字</text>
              <view
                v-for="(item, idx) in store.analysisResult.evidence"
                :key="idx"
                class="analysis__evidence-item"
              >
                <text class="analysis__evidence-bullet">•</text>
                <text class="analysis__evidence-text">{{ item }}</text>
              </view>
            </view>

            <view v-if="store.analysisResult.professionalExplanation" class="analysis__detail">
              <text class="analysis__detail-text">{{ store.analysisResult.professionalExplanation }}</text>
            </view>


            <view v-if="store.analysisResult.modelName" class="analysis__model">
              <text class="analysis__model-text">模型：{{ store.analysisResult.modelName }}</text>
            </view>

            <view v-if="displayedCard" class="analysis__knowledge">
              <view class="analysis__knowledge-header">
                <text class="analysis__knowledge-icon">📚</text>
                <text class="analysis__knowledge-title">{{ displayedCard.conceptName }}</text>
                <view v-if="displayedCard.source === 'BUILTIN'" class="analysis__knowledge-badge">
                  <text class="analysis__knowledge-badge-text">知识库</text>
                </view>
              </view>

              <view class="analysis__knowledge-section">
                <text class="analysis__knowledge-section-text">{{ displayedCard.definition }}</text>
              </view>

              <view v-if="displayedCard.relatedConcepts && displayedCard.relatedConcepts.length > 0" class="analysis__knowledge-tags">
                <text class="analysis__knowledge-tags-label">相关概念：</text>
                <view
                  v-for="(tag, idx) in displayedCard.relatedConcepts"
                  :key="idx"
                  class="analysis__knowledge-tag analysis__knowledge-tag--active"
                  @tap="onConceptTagClick(tag)"
                >
                  <text class="analysis__knowledge-tag-text">{{ tag }}</text>
                </view>
              </view>
            </view>

            <view class="analysis__disclaimer">
              <text class="analysis__disclaimer-text">以上解读由{{ store.analysisResult.generatedBy === 'AI' ? ' AI 生成' : '自动解读生成' }}，仅供参考，不构成投资建议。</text>
            </view>
          </template>
        </view>
      </view>

      <!-- 底部提示 -->
      <view class="footer">
        <view v-if="!isEmpty" class="footer__clear" @tap="onClearAll">
          <text class="footer__clear-text">清空全部持仓</text>
        </view>
        <text class="footer__text">不构成投资建议，最终净值以基金公司披露为准</text>
      </view>
    </template>

    <!-- 浮动添加按钮 -->
    <view v-if="!isEmpty" class="fab" @tap="goSearch">
      <text class="fab__text">+ 添加基金</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: #F7FAFC;
  padding-bottom: 120rpx;
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 32rpx;
  background: #FFFFFF;
  border-bottom: 1rpx solid #F0F0F0;

  &__left {
    flex: 1;
    text-align: left;
  }

  &__right {
    flex: 1;
    text-align: right;
  }

  &__title {
    flex: 2;
    font-size: 32rpx;
    font-weight: 600;
    color: #1A1A2E;
    text-align: center;
  }

  &__back {
    font-size: 28rpx;
    color: #2B6FF2;
  }

  &__refresh {
    font-size: 28rpx;
    color: #2B6FF2;
  }
}

.history-entry {
  display: flex;
  justify-content: center;
  padding: 16rpx 0;
  background: #FFFFFF;

  &__text {
    font-size: 28rpx;
    font-weight: 500;
    color: #2B6FF2;
    padding: 8rpx 32rpx;
    border: 1rpx solid #2B6FF2;
    border-radius: 32rpx;
  }

  &:active &__text {
    background: #EEF3FF;
  }
}

.section {
  padding: 16rpx 24rpx 0;
}

.section__title {
  font-size: 26rpx;
  font-weight: 600;
  color: #4A5568;
  margin-bottom: 16rpx;
  display: block;
}

.status {
  text-align: center;
  padding: 60rpx 0;

  text {
    font-size: 26rpx;
    color: #718096;
  }
}

.error {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 60rpx 32rpx;
  gap: 20rpx;

  text {
    font-size: 26rpx;
    color: #E53E3E;
    text-align: center;
  }

  &__retry {
    padding: 12rpx 36rpx;
    background: #2B6FF2;
    border-radius: 12rpx;

    text {
      color: #FFFFFF;
      font-size: 26rpx;
    }
  }
}

.empty-wrap {
  padding-top: 160rpx;
}

.add-btn {
  padding: 20rpx 48rpx;
  background: linear-gradient(135deg, #1A1A2E, #2D3748);
  border-radius: 16rpx;

  text {
    color: #FFFFFF;
    font-size: 28rpx;
    font-weight: 600;
  }
}

.card {
  background: #FFFFFF;
  border-radius: 20rpx;
  padding: 28rpx;
  margin-bottom: 16rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.03);
}

.card--summary {
  background: linear-gradient(135deg, #1A1A2E, #2D3748);
}

.summary__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12rpx;
}

.summary__title {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.7);
}

.summary__mode {
  font-size: 20rpx;
  color: rgba(255, 255, 255, 0.5);
  padding: 2rpx 10rpx;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 6rpx;
}

.summary__pnl {
  font-size: 52rpx;
  font-weight: 700;
  color: #FFFFFF;
  margin-bottom: 16rpx;
  display: block;
}

.summary__row {
  display: flex;
  gap: 32rpx;
  margin-bottom: 12rpx;
}

.summary__item {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.summary__label {
  font-size: 20rpx;
  color: rgba(255, 255, 255, 0.5);
}

.summary__value {
  font-size: 26rpx;
  font-weight: 600;
  color: #FFFFFF;
}

.summary__time {
  font-size: 20rpx;
  color: rgba(255, 255, 255, 0.35);
}

.card--holding {
  padding: 24rpx;
}

.holding__main {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 16rpx;
}

.holding__info {
  flex: 1;
  min-width: 0;
}

.holding__name {
  font-size: 28rpx;
  font-weight: 600;
  color: #1A1A2E;
  display: block;
  margin-bottom: 4rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.holding__code {
  font-size: 22rpx;
  color: #A0AEC0;
}

.holding__pnl-col {
  text-align: right;
  flex-shrink: 0;
}

.holding__pnl {
  font-size: 28rpx;
  font-weight: 600;
  display: block;
}

.holding__return {
  font-size: 22rpx;
}

.holding__footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 16rpx;
  border-top: 1rpx solid #F0F0F0;
}

.holding__meta {
  display: flex;
  gap: 16rpx;
}

.holding__amount {
  font-size: 22rpx;
  color: #718096;
  display: block;
  margin-top: 6rpx;
}

.holding__conf {
  font-size: 20rpx;
  color: #A0AEC0;
}

.holding__actions {
  display: flex;
  gap: 20rpx;
}

.holding__edit {
  font-size: 24rpx;
  color: #2B6FF2;
}

.holding__del {
  font-size: 24rpx;
  color: #E53E3E;
}

.footer {
  text-align: center;
  padding: 32rpx;

  &__clear {
    display: flex;
    align-items: center;
    justify-content: center;
    width: fit-content;
    margin: 0 auto 32rpx;
    padding: 16rpx 48rpx;
    background: #E2E8F0;
    border: 1rpx solid #CBD5E0;
    border-radius: 12rpx;

    &-text {
      font-size: 24rpx;
      color: #1A1A2E;
    }
  }

  &__text {
    font-size: 22rpx;
    color: #CBD5E0;
  }
}

// ──────── AI 解读卡片 ────────

.card--analysis {
  padding: 24rpx;
}

.analysis__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16rpx;
  gap: 12rpx;
}

.analysis__loading {
  font-size: 22rpx;
  color: #2B6FF2;
}

.analysis__badge {
  font-size: 20rpx;
  color: #FFFFFF;
  background: #805AD5;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  font-weight: 500;
}

.analysis__skeleton {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  padding: 8rpx 0;
}

.skeleton-line {
  height: 24rpx;
  background: linear-gradient(90deg, #E2E8F0 25%, #F0F0F0 50%, #E2E8F0 75%);
  background-size: 200% 100%;
  border-radius: 8rpx;
  animation: shimmer 1.5s infinite;
}

@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.analysis__fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  padding: 40rpx 0;
}

.analysis__fallback-text {
  font-size: 26rpx;
  color: #a0aec0;
}

.analysis__fallback-retry {
  padding: 12rpx 32rpx;
  background: #2B6FF2;
  border-radius: 16rpx;

  text {
    font-size: 26rpx;
    color: #FFFFFF;
  }
}

.analysis__summary {
  margin-bottom: 16rpx;
}

.analysis__summary-text {
  font-size: 28rpx;
  font-weight: 600;
  color: #1A1A2E;
  line-height: 1.6;
}

.analysis__evidence {
  margin-bottom: 16rpx;
}

.analysis__evidence-title {
  font-size: 24rpx;
  font-weight: 600;
  color: #4A5568;
  margin-bottom: 8rpx;
  display: block;
}

.analysis__evidence-item {
  display: flex;
  gap: 8rpx;
  margin-bottom: 4rpx;
}

.analysis__evidence-bullet {
  font-size: 24rpx;
  color: #2B6FF2;
  flex-shrink: 0;
}

.analysis__evidence-text {
  font-size: 24rpx;
  color: #4A5568;
  line-height: 1.6;
}

.analysis__detail {
  margin-bottom: 12rpx;
}

.analysis__detail-text {
  font-size: 24rpx;
  color: #4A5568;
  line-height: 1.7;
}

.analysis__confidence {
  margin-bottom: 12rpx;
}

.analysis__confidence-text {
  display: block;
  font-size: 22rpx;
  color: #718096;
  line-height: 1.6;
  margin-bottom: 4rpx;
}

.analysis__sources {
  display: flex;
  gap: 8rpx;
  flex-wrap: wrap;
  margin-bottom: 12rpx;
}

.analysis__sources-label {
  font-size: 22rpx;
  color: #A0AEC0;
}

.analysis__sources-text {
  font-size: 22rpx;
  color: #A0AEC0;
}

.analysis__model {
  margin-bottom: 12rpx;
}

.analysis__model-text {
  font-size: 20rpx;
  color: #A0AEC0;
}

.analysis__knowledge {
  background: #F0FFF4;
  border: 1rpx solid #C6F6D5;
  border-radius: 16rpx;
  padding: 24rpx;
  margin-bottom: 16rpx;
}

.analysis__knowledge-header {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-bottom: 20rpx;
  padding-bottom: 16rpx;
  border-bottom: 1rpx solid #C6F6D5;
}

.analysis__knowledge-icon {
  font-size: 28rpx;
}

.analysis__knowledge-title {
  font-size: 30rpx;
  font-weight: 700;
  color: #276749;
  flex: 1;
}

.analysis__knowledge-badge {
  background: #C6F6D5;
  padding: 4rpx 14rpx;
  border-radius: 20rpx;
  margin-left: 8rpx;

  &-text {
    font-size: 20rpx;
    color: #276749;
    font-weight: 500;
  }
}

.analysis__knowledge-section {
  margin-bottom: 18rpx;

  &:last-of-type {
    margin-bottom: 0;
  }
}

.analysis__knowledge-section-label {
  font-size: 22rpx;
  font-weight: 600;
  color: #38A169;
  display: block;
  margin-bottom: 6rpx;
}

.analysis__knowledge-section-text {
  font-size: 24rpx;
  color: #2D3748;
  line-height: 1.7;
  display: block;
}

.analysis__knowledge-tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8rpx;
  margin-top: 20rpx;
  padding-top: 16rpx;
  border-top: 1rpx solid #C6F6D5;
}

.analysis__knowledge-tags-label {
  font-size: 22rpx;
  color: #718096;
}

.analysis__knowledge-tag {
  background: #F0FFF4;
  border: 1rpx solid #C6F6D5;
  padding: 6rpx 16rpx;
  border-radius: 20rpx;

  &--active {
    background: #C6F6D5;
  }
}

.analysis__knowledge-tag-text {
  font-size: 22rpx;
  color: #276749;
}

    .analysis__disclaimer {
      border-top: 2rpx solid #E2E8F0;
      padding-top: 12rpx;
      margin-top: 4rpx;
    }

.analysis__disclaimer-text {
  font-size: 22rpx;
  color: #A0AEC0;
  line-height: 1.5;
}

.fab {
  position: fixed;
  bottom: 48rpx;
  left: 50%;
  transform: translateX(-50%);
  padding: 24rpx 56rpx;
  background: linear-gradient(135deg, #1A1A2E, #2D3748);
  border-radius: 48rpx;
  box-shadow: 0 8rpx 24rpx rgba(26, 26, 46, 0.3);
  z-index: 100;

  &__text {
    font-size: 28rpx;
    font-weight: 600;
    color: #FFFFFF;
  }
}

// ──────── 分页导航 ────────

.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 16rpx;
  padding: 24rpx 0 8rpx;

  &__btn {
    width: 64rpx;
    height: 64rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #FFFFFF;
    border-radius: 12rpx;
    border: 2rpx solid #E2E8F0;

    text {
      font-size: 26rpx;
      color: #4A5568;
      font-weight: 500;
    }

    &--active {
      background: #2B6FF2;
      border-color: #2B6FF2;

      text {
        color: #FFFFFF;
      }
    }
  }
}

// ──────── AI 解读卡片 ────────

.card--analysis {
  padding: 24rpx;
}

.analysis__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16rpx;
  gap: 12rpx;
}

.analysis__loading {
  font-size: 22rpx;
  color: #2B6FF2;
}

.analysis__badge {
  font-size: 20rpx;
  color: #FFFFFF;
  background: #805AD5;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  font-weight: 500;
}

.analysis__skeleton {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  padding: 8rpx 0;
}

.skeleton-line {
  height: 24rpx;
  background: linear-gradient(90deg, #E2E8F0 25%, #F0F0F0 50%, #E2E8F0 75%);
  background-size: 200% 100%;
  border-radius: 8rpx;
  animation: shimmer 1.5s infinite;
}

@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.analysis__fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  padding: 40rpx 0;
}

.analysis__fallback-text {
  font-size: 26rpx;
  color: #a0aec0;
}

.analysis__fallback-retry {
  padding: 12rpx 32rpx;
  background: #2B6FF2;
  border-radius: 16rpx;

  text {
    font-size: 26rpx;
    color: #FFFFFF;
  }
}

.analysis__summary {
  margin-bottom: 16rpx;
}

.analysis__summary-text {
  font-size: 28rpx;
  font-weight: 600;
  color: #1A1A2E;
  line-height: 1.6;
}

.analysis__evidence {
  margin-bottom: 16rpx;
}

.analysis__evidence-title {
  font-size: 24rpx;
  font-weight: 600;
  color: #4A5568;
  margin-bottom: 8rpx;
  display: block;
}

.analysis__evidence-item {
  display: flex;
  gap: 8rpx;
  margin-bottom: 4rpx;
}

.analysis__evidence-bullet {
  font-size: 24rpx;
  color: #2B6FF2;
  flex-shrink: 0;
}

.analysis__evidence-text {
  font-size: 24rpx;
  color: #4A5568;
  line-height: 1.6;
}

.analysis__detail {
  margin-bottom: 12rpx;
}

.analysis__detail-text {
  font-size: 24rpx;
  color: #4A5568;
  line-height: 1.7;
}

.analysis__confidence {
  margin-bottom: 12rpx;
}

@media (min-width: 430px) {
  .page {
    max-width: 430px;
    margin: 0 auto;
  }
}

// ──────── 新版摘要 ────────

.summary__label-text {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.6);
  display: block;
  margin-bottom: 8rpx;
}

.summary__dist {
  display: flex;
  gap: 24rpx;
  margin-bottom: 12rpx;
}

.summary__dist-up {
  font-size: 24rpx;
  color: #FC8181;
}

.summary__dist-down {
  font-size: 24rpx;
  color: #68D391;
}

.summary__dist-flat {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.5);
}

.summary__total {
  display: block;
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.55);
  margin-top: 8rpx;
}

// ──────── 涨跌分区 ────────

.section__title--gain {
  color: #E53E3E;
}

.section__title--loss {
  color: #07C160;
}

.card--gainer {
  border-left: 6rpx solid #E53E3E;
}

.card--loser {
  border-left: 6rpx solid #07C160;
}

// ──────── 为什么涨/跌 ────────

.holding__why {
  padding-top: 12rpx;
  margin-top: 8rpx;
  border-top: 1rpx solid #F0F0F0;

  text {
    font-size: 24rpx;
    color: #2B6FF2;
  }
}

.holding__why-content {
  padding: 16rpx;
  margin-top: 12rpx;
  background: #F7FAFC;
  border-radius: 12rpx;

  text {
    font-size: 24rpx;
    color: #4A5568;
    line-height: 1.7;
  }
}

.why-disclaimer {
  display: block;
  font-size: 10px;
  color: #CBD5E0;
  margin-top: 12rpx;
  padding-top: 10rpx;
  border-top: 1rpx solid #E2E8F0;
}

// ──────── 折叠区 ────────

.collapse-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20rpx 0;
  margin-bottom: 8rpx;

  &__title {
    font-size: 26rpx;
    font-weight: 600;
    color: #4A5568;
  }

  &__arrow {
    font-size: 24rpx;
    color: #A0AEC0;
  }
}
</style>
