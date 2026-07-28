<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { usePortfolioStore } from "../../stores/portfolio";
import type { FundSearchResult, RecommendedEtf } from "@fund-explainer/shared";
import FundSearchItem from "../../components/FundSearchItem.vue";
import EmptyState from "../../components/EmptyState.vue";
import { apiClient } from "../../api/client";

const store = usePortfolioStore();

const keyword = ref("");
const isSearching = computed(() => keyword.value.trim().length > 0);
const isLoading = ref(false);
const loadError = ref<string | null>(null);
const searchResults = ref<FundSearchResult[]>([]);
const hasSearched = ref(false);

// ──────── ETF全量搜索 ────────
interface SimpleEtf {
  code: string;
  name: string;
  exchange: string;
  trackingIndex: string;
  fundType: string;
  changePercent: number | null;
}

const isEtfSearching = ref(false);
const etfResults = ref<SimpleEtf[]>([]);
const hasEtfSearched = ref(false);

// ──────── 全量ETF列表（页面默认展示，替代原 示例基金+热门ETF）────────
const ALL_ETFS_PAGE_SIZE = 8;
const allEtfs = ref<SimpleEtf[]>([]);
const allEtfsLoading = ref(false);
const allEtfsPage = ref(1);

const totalAllEtfsPages = computed(() =>
  Math.max(1, Math.ceil(allEtfs.value.length / ALL_ETFS_PAGE_SIZE)),
);

const paginatedAllEtfs = computed(() => {
  const start = (allEtfsPage.value - 1) * ALL_ETFS_PAGE_SIZE;
  return allEtfs.value.slice(start, start + ALL_ETFS_PAGE_SIZE);
});

function goToAllEtfsPage(page: number) {
  if (page >= 1 && page <= totalAllEtfsPages.value) {
    allEtfsPage.value = page;
  }
}

async function loadAllEtfs() {
  allEtfsLoading.value = true;
  try {
    const res = await apiClient.getEtfList("", 3000);
    if (res.success) {
      allEtfs.value = res.data.etfs;
    }
  } catch {
    // 静默降级
  } finally {
    allEtfsLoading.value = false;
  }
}

// ──────── 推荐ETF（新手引导）────────

const recommendedEtfs = ref<RecommendedEtf[]>([]);
const recommendedLoading = ref(false);
const displayedRecommended = ref<RecommendedEtf[]>([]);

function pickRandomTwo(all: RecommendedEtf[], exclude: RecommendedEtf[] = []): RecommendedEtf[] {
  const excludeCodes = new Set(exclude.map(e => e.code));
  const pool = all.filter(e => !excludeCodes.has(e.code));
  if (pool.length === 0) return [];
  // Fisher-Yates shuffle and pick first 2
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, 2);
}

function onRefreshRecommended() {
  if (recommendedEtfs.value.length === 0) return;
  displayedRecommended.value = pickRandomTwo(recommendedEtfs.value, displayedRecommended.value);
}

async function loadRecommendedEtfs() {
  recommendedLoading.value = true;
  try {
    const res = await apiClient.getRecommendedEtfs();
    if (res.success) {
      recommendedEtfs.value = res.data.recommended;
      displayedRecommended.value = pickRandomTwo(res.data.recommended);
    }
  } catch {
    // 静默降级
  } finally {
    recommendedLoading.value = false;
  }
}

// 分页按钮计算（显示当前页附近的页码）
const visiblePageNumbers = computed(() => {
  const total = totalAllEtfsPages.value;
  const current = allEtfsPage.value;
  const pages: number[] = [];
  const maxVisible = 3;
  let start = Math.max(1, current - Math.floor(maxVisible / 2));
  let end = Math.min(total, start + maxVisible - 1);
  if (end - start + 1 < maxVisible) {
    start = Math.max(1, end - maxVisible + 1);
  }
  for (let i = start; i <= end; i++) {
    pages.push(i);
  }
  return pages;
});

// ──────── 搜索逻辑 ────────

async function doSearch() {
  if (!keyword.value.trim()) return;
  isLoading.value = true;
  isEtfSearching.value = true;
  loadError.value = null;
  hasSearched.value = true;
  hasEtfSearched.value = true;

  store.addRecentSearch(keyword.value.trim());
  const [demoRes, etfRes] = await Promise.allSettled([
    apiClient.searchFunds(keyword.value.trim()),
    apiClient.getEtfList(keyword.value.trim(), 200),
  ]);

  if (demoRes.status === "fulfilled" && demoRes.value.success) {
    searchResults.value = demoRes.value.data;
  } else {
    searchResults.value = [];
  }

  if (etfRes.status === "fulfilled" && etfRes.value.success) {
    etfResults.value = etfRes.value.data.etfs;
  } else {
    etfResults.value = [];
  }

  // 两个请求都失败时给出提示
  if (demoRes.status === "rejected" && etfRes.status === "rejected") {
    loadError.value = "搜索服务暂不可用，请稍后重试";
  } else if (searchResults.value.length === 0 && etfResults.value.length === 0) {
    loadError.value = "未找到匹配的基金或ETF";
  }
  isLoading.value = false;
  isEtfSearching.value = false;
}

function onClear() {
  if (searchTimer) clearTimeout(searchTimer);
  keyword.value = "";
  searchResults.value = [];
  etfResults.value = [];
  hasSearched.value = false;
  hasEtfSearched.value = false;
  loadError.value = null;
}

function onSearch() {
  doSearch();
}

// 实时搜索：监听 keyword 变化，300ms 防抖
let searchTimer: ReturnType<typeof setTimeout> | null = null;
watch(keyword, (val) => {
  if (searchTimer) clearTimeout(searchTimer);
  const trimmed = val.trim();
  if (!trimmed) {
    searchResults.value = [];
    etfResults.value = [];
    hasSearched.value = false;
    hasEtfSearched.value = false;
    loadError.value = null;
    return;
  }
  searchTimer = setTimeout(() => {
    doSearch();
  }, 300);
});

function goBack() {
  uni.navigateBack();
}

function goToMyHoldings() {
  uni.reLaunch({ url: "/pages/my-holdings/my-holdings" })
}

function onSelectFund(fund: FundSearchResult) {
  if (keyword.value.trim()) {
    store.addRecentSearch(keyword.value.trim());
  }
  uni.navigateTo({
    url: `/pages/amount/amount?fundCode=${fund.code}&fundName=${encodeURIComponent(fund.name)}`,
  });
}

function onSelectEtf(etf: { code: string; name: string }) {
  if (keyword.value.trim()) {
    store.addRecentSearch(keyword.value.trim());
  }
  uni.navigateTo({
    url: `/pages/amount/amount?fundCode=${etf.code}&fundName=${encodeURIComponent(etf.name)}`,
  });
}

function onClickRecent(query: string) {
  keyword.value = query;
  doSearch();
}

function onClearRecent() {
  store.clearRecentSearches();
}

// 页面加载时加载全量 ETF 列表和推荐 ETF
loadAllEtfs();
loadRecommendedEtfs();

// ──────── 涨跌幅格式化 ────────
function formatChange(changePercent: number | null): string {
  if (changePercent == null) return "暂无行情";
  const sign = changePercent > 0 ? "+" : "";
  return `${sign}${(changePercent * 100).toFixed(2)}%`;
}

function isChangeUp(changePercent: number | null): boolean | null {
  if (changePercent == null) return null;
  if (changePercent > 0) return true;
  if (changePercent < 0) return false;
  return null; // 0% 不显示颜色
}

// ──────── 推荐ETF分类标签样式 ────────
function getCategoryClass(category: string): string {
  const map: Record<string, string> = {
    "宽基指数": "tag--broad",
    "行业主题": "tag--sector",
    "跨境投资": "tag--cross",
    "策略指数": "tag--strategy",
  };
  return map[category] || "tag--broad";
}
</script>

<template>
  <view class="page">
    <!-- 导航栏 -->
    <view class="nav">
      <view class="nav__left">
        <text class="nav__back" @tap="goBack">← 返回</text>
      </view>
      <text class="nav__title">搜索基金</text>
      <view class="nav__right">
        <text class="nav__done" @tap="goToMyHoldings">完成</text>
      </view>
    </view>

    <!-- 搜索栏 -->
    <view class="search-bar">
      <view class="search-bar__input-wrap">
        <text class="search-bar__icon">🔍</text>
        <input
          v-model="keyword"
          class="search-bar__input"
          type="text"
          placeholder="搜索基金名称、代码或关键词"
          placeholder-style="color: #A0AEC0"
          @confirm="onSearch"
        />
        <view v-if="isSearching" class="search-bar__clear" @click="onClear">
          <text class="search-bar__clear-icon">✕</text>
        </view>
        <view v-if="isSearching" class="search-bar__go" @click="onSearch">
          <text class="search-bar__go-icon">↵</text>
        </view>
      </view>
    </view>

    <!-- 加载中 -->
    <view v-if="isLoading" class="status">
      <text class="status__text">搜索中...</text>
    </view>

    <!-- 加载错误 -->
    <view v-if="loadError && !isLoading" class="status status--error">
      <text class="status__text">{{ loadError }}</text>
      <view class="status__retry" @click="doSearch">
        <text>重试</text>
      </view>
    </view>

    <!-- 搜索中：演示基金结果 -->
    <view v-if="isSearching && !isLoading && searchResults.length > 0" class="section">
      <text class="section__title">演示基金（精确估算）</text>
      <FundSearchItem
        v-for="fund in searchResults"
        :key="fund.code"
        :fund="fund"
        @click="onSelectFund(fund)"
      />
    </view>

    <!-- 搜索中：ETF全量结果 -->
    <view v-if="isSearching && !isLoading && etfResults.length > 0" class="section">
      <text class="section__title">ETF 实时行情</text>
      <view class="etf-grid">
        <view
          v-for="etf in etfResults"
          :key="etf.code"
          class="etf-card"
          @click="onSelectEtf(etf)"
        >
          <view class="etf-card__row">
            <text class="etf-card__code">{{ etf.code }}</text>
            <text
              v-if="isChangeUp(etf.changePercent) !== null"
              class="etf-card__change"
              :class="{
                'etf-card__change--up': isChangeUp(etf.changePercent),
                'etf-card__change--down': isChangeUp(etf.changePercent) === false
              }"
            >
              {{ formatChange(etf.changePercent) }}
              <text v-if="isChangeUp(etf.changePercent)">↑</text>
              <text v-else>↓</text>
            </text>
            <text v-else class="etf-card__change etf-card__change--none">暂无行情</text>
          </view>
          <text class="etf-card__name">{{ etf.name }}</text>
        </view>
      </view>
    </view>

    <!-- 搜索中：无结果 -->
    <view v-if="isSearching && !isLoading && hasSearched && searchResults.length === 0 && etfResults.length === 0 && !loadError">
      <EmptyState>
        <template #title>未找到匹配的基金</template>
        <template #desc>换个关键词试试吧</template>
      </EmptyState>
    </view>

    <!-- 未搜索时：推荐ETF引导 -->
    <template v-if="!isSearching">
      <view v-if="recommendedLoading" class="status">
        <text class="status__text">加载推荐中...</text>
      </view>
      <view v-else-if="recommendedEtfs.length > 0" class="section section--recommended">
        <view class="section__header">
          <text class="section__title section__title--highlight">ETF入门精选</text>
          <view class="section__refresh" @click="onRefreshRecommended">
            <text class="section__refresh-icon">↻</text>
            <text class="section__refresh-text">换一换</text>
          </view>
        </view>
        <view class="recommended-grid">
          <view
            v-for="etf in displayedRecommended"
            :key="etf.code"
            class="recommended-card"
            @click="onSelectEtf(etf)"
          >
            <view class="recommended-card__top">
              <view class="recommended-card__info">
                <view class="recommended-card__title-row">
                  <text class="recommended-card__name">{{ etf.name }}</text>
                  <text class="recommended-card__code">{{ etf.code }}</text>
                </view>
                <text
                  v-if="isChangeUp(etf.changePercent) !== null"
                  class="recommended-card__change"
                  :class="{
                    'recommended-card__change--up': isChangeUp(etf.changePercent),
                    'recommended-card__change--down': isChangeUp(etf.changePercent) === false
                  }"
                >
                  {{ formatChange(etf.changePercent) }}
                </text>
                <text v-else class="recommended-card__change recommended-card__change--none">暂无行情</text>
              </view>
              <view class="recommended-card__tag" :class="getCategoryClass(etf.category)">
                <text>{{ etf.category }}</text>
              </view>
            </view>
            <view class="recommended-card__reason">
              <text class="recommended-card__reason-label">关注理由：</text>
              <text class="recommended-card__reason-text">{{ etf.reason }}</text>
            </view>
          </view>
        </view>
      </view>
    </template>

    <!-- 未搜索时：全量ETF列表 -->
    <template v-if="!isSearching">
      <view class="section">
        <text class="section__title">全部ETF</text>
        <view v-if="allEtfsLoading" class="status">
          <text class="status__text">加载中...</text>
        </view>
        <view v-else class="etf-grid">
          <view
            v-for="etf in paginatedAllEtfs"
            :key="etf.code"
            class="etf-card"
            @click="onSelectEtf(etf)"
          >
            <view class="etf-card__row">
              <text class="etf-card__code">{{ etf.code }}</text>
              <text
                v-if="isChangeUp(etf.changePercent) !== null"
                class="etf-card__change"
                :class="{
                  'etf-card__change--up': isChangeUp(etf.changePercent),
                  'etf-card__change--down': isChangeUp(etf.changePercent) === false
                }"
              >
                {{ formatChange(etf.changePercent) }}
                <text v-if="isChangeUp(etf.changePercent)">↑</text>
                <text v-else>↓</text>
              </text>
              <text v-else class="etf-card__change etf-card__change--none">暂无行情</text>
            </view>
            <text class="etf-card__name">{{ etf.name }}</text>
          </view>
        </view>

        <!-- 分页导航 -->
        <view v-if="!allEtfsLoading && allEtfs.length > ALL_ETFS_PAGE_SIZE" class="pagination">
          <!-- 首页 -->
          <view
            class="pagination__btn"
            :class="{ 'pagination__btn--disabled': allEtfsPage === 1 }"
            @click="goToAllEtfsPage(1)"
          >
            <text>首页</text>
          </view>
          <!-- 上一页 -->
          <view
            class="pagination__btn"
            :class="{ 'pagination__btn--disabled': allEtfsPage === 1 }"
            @click="goToAllEtfsPage(allEtfsPage - 1)"
          >
            <text>‹</text>
          </view>
          <!-- 页码 -->
          <view
            v-for="p in visiblePageNumbers"
            :key="p"
            class="pagination__btn"
            :class="{ 'pagination__btn--active': p === allEtfsPage }"
            @click="goToAllEtfsPage(p)"
          >
            <text>{{ p }}</text>
          </view>
          <!-- 下一页 -->
          <view
            class="pagination__btn"
            :class="{ 'pagination__btn--disabled': allEtfsPage === totalAllEtfsPages }"
            @click="goToAllEtfsPage(allEtfsPage + 1)"
          >
            <text>›</text>
          </view>
          <!-- 末页 -->
          <view
            class="pagination__btn"
            :class="{ 'pagination__btn--disabled': allEtfsPage === totalAllEtfsPages }"
            @click="goToAllEtfsPage(totalAllEtfsPages)"
          >
            <text>末页</text>
          </view>
        </view>

        <!-- 页码信息 -->
        <view v-if="!allEtfsLoading && allEtfs.length > 0" class="pagination__info">
          <text>共 {{ allEtfs.length }} 只 · {{ allEtfsPage }}/{{ totalAllEtfsPages }} 页</text>
        </view>
      </view>

      <!-- 最近搜索 -->
      <view v-if="store.recentSearches.length > 0" class="section">
        <view class="section__header">
          <text class="section__title">最近搜索</text>
          <text class="section__clear" @click="onClearRecent">清空</text>
        </view>
        <view class="recent-list">
          <view
            v-for="(query, index) in store.recentSearches"
            :key="index"
            class="recent-list__item"
            @click="onClickRecent(query)"
          >
            <text class="recent-list__text">{{ query }}</text>
          </view>
        </view>
      </view>
    </template>
  </view>
</template>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background-color: #F5F5F5;
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  overflow-x: hidden;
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

  .nav__back {
    font-size: 28rpx;
    color: #2B6FF2;
  }

  &__done {
    font-size: 28rpx;
    color: #2B6FF2;
    font-weight: 600;
  }
}

.search-bar {
  padding: 16rpx 24rpx 0;
  margin-top: 10px;
  margin-bottom: 10px;

  &__input-wrap {
    display: flex;
    align-items: center;
    background: #FFFFFF;
    border-radius: 16rpx;
    padding: 0 24rpx;
    height: 88rpx;
    box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.03);
  }

  &__icon {
    font-size: 32rpx;
    margin-right: 16rpx;
  }

  &__input {
    flex: 1;
    font-size: 28rpx;
    color: #1A1A2E;
    height: 88rpx;
  }

  &__clear {
    width: 40rpx;
    height: 40rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: #E2E8F0;
    margin-left: 12rpx;

    &-icon {
      font-size: 22rpx;
      color: #718096;
    }
  }

  &__go {
    width: 56rpx;
    height: 56rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 12rpx;
    background: #2B6FF2;
    margin-left: 12rpx;

    &:active {
      background: #1A5CD4;
    }
  }

  &__go-icon {
    font-size: 28rpx;
    color: #FFFFFF;
    font-weight: 700;
  }
}

.status {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40rpx 0;
  gap: 16rpx;

  &--error &__text {
    color: #E53E3E;
  }

  &__text {
    font-size: 26rpx;
    color: #718096;
  }

  &__retry {
    padding: 12rpx 32rpx;
    background: #2B6FF2;
    border-radius: 16rpx;

    text {
      font-size: 26rpx;
      color: #FFFFFF;
    }
  }
}

.section {
  padding: 0 24rpx;
  margin-bottom: 32rpx;

  &__header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16rpx;
  }

  &__title {
    font-size: 26rpx;
    font-weight: 600;
    color: #718096;
    margin-bottom: 16rpx;

    &--highlight {
      color: #2B6FF2;
      font-size: 30rpx;
    }
  }

  &__refresh {
    display: flex;
    align-items: center;
    gap: 6rpx;
    padding: 8rpx 16rpx;
    background: #E8EFFF;
    border-radius: 12rpx;
    margin-bottom: 16rpx;

    &:active {
      background: #D0E0FF;
    }
  }

  &__refresh-icon {
    font-size: 24rpx;
    color: #2B6FF2;
  }

  &__refresh-text {
    font-size: 22rpx;
    color: #2B6FF2;
    font-weight: 500;
  }

  &__clear {
    font-size: 24rpx;
    color: #2B6FF2;
    margin-bottom: 16rpx;
  }
}

.recent-list {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;

  &__item {
    display: flex;
    align-items: center;
    padding: 12rpx 24rpx;
    background: #FFFFFF;
    border-radius: 32rpx;
    box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.03);
  }

  &__text {
    font-size: 24rpx;
    color: #4A5568;
  }
}

// ──────── 分页导航 ────────

.pagination {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 12rpx;
  padding: 24rpx 0 8rpx;

  &__btn {
    min-width: 56rpx;
    height: 56rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 12rpx;
    background: #FFFFFF;
    border-radius: 12rpx;
    border: 2rpx solid #E2E8F0;
    transition: all 0.15s;

    text {
      font-size: 24rpx;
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

    &--disabled {
      opacity: 0.4;
      pointer-events: none;
    }
  }

  &__info {
    text-align: center;
    padding-top: 8rpx;

    text {
      font-size: 22rpx;
      color: #A0AEC0;
    }
  }
}

// ──────── 推荐ETF卡片 ────────

.section--recommended {
  margin-top: 8rpx;
}

.recommended-grid {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.recommended-card {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  background: linear-gradient(135deg, #F0F5FF 0%, #FFFFFF 100%);
  border: 2rpx solid #E8EFFF;
  border-radius: 16rpx;
  padding: 24rpx;

  &:active {
    border-color: #2B6FF2;
    box-shadow: 0 2rpx 16rpx rgba(43, 111, 242, 0.12);
  }

  &__top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12rpx;
  }

  &__info {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 6rpx;
  }

  &__title-row {
    display: flex;
    align-items: center;
    gap: 12rpx;
  }

  &__name {
    font-size: 30rpx;
    font-weight: 700;
    color: #1A1A2E;
  }

  &__code {
    font-size: 22rpx;
    color: #2B6FF2;
    background: #E8EFFF;
    padding: 2rpx 10rpx;
    border-radius: 8rpx;
  }

  &__change {
    font-size: 24rpx;
    font-weight: 600;

    &--up {
      color: #E53E3E;
    }

    &--down {
      color: #38A169;
    }

    &--none {
      color: #A0AEC0;
      font-size: 22rpx;
    }
  }

  &__tag {
    padding: 4rpx 14rpx;
    border-radius: 12rpx;
    flex-shrink: 0;

    text {
      font-size: 20rpx;
      font-weight: 600;
      white-space: nowrap;
    }

    &.tag--broad {
      background: #EBF5FF;
      text { color: #2B6FF2; }
    }

    &.tag--sector {
      background: #FFF5F0;
      text { color: #ED8936; }
    }

    &.tag--cross {
      background: #F0FFF4;
      text { color: #38A169; }
    }

    &.tag--strategy {
      background: #FAF5FF;
      text { color: #805AD5; }
    }
  }

  &__reason {
    display: flex;
    gap: 4rpx;
    padding: 12rpx;
    background: rgba(255, 255, 255, 0.7);
    border-radius: 10rpx;
  }

  &__reason-label {
    font-size: 22rpx;
    color: #2B6FF2;
    font-weight: 600;
    white-space: nowrap;
  }

  &__reason-text {
    font-size: 22rpx;
    color: #4A5568;
    line-height: 1.6;
  }
}

// ──────── ETF卡片 ────────

.etf-grid {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.etf-card {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  background: #FFFFFF;
  border-radius: 16rpx;
  padding: 24rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.03);

  &:active {
    border-color: #2B6FF2;
    box-shadow: 0 2rpx 16rpx rgba(43, 111, 242, 0.1);
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__code {
    font-size: 28rpx;
    font-weight: 600;
    color: #2B6FF2;
  }

  &__name {
    font-size: 26rpx;
    color: #1A1A2E;
    font-weight: 500;
  }

  &__change {
    font-size: 26rpx;
    font-weight: 600;
    white-space: nowrap;

    &--up {
      color: #E53E3E;
    }

    &--down {
      color: #38A169;
    }

    &--none {
      color: #A0AEC0;
    }
  }
}
</style>
