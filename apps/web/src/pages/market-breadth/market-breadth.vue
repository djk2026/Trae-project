<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import { apiClient } from "../../api/client";

// ──────── 接口 ────────
interface BreadthItem {
  symbol: string;
  symbolName: string;
  changePercent: number | null;
}

// ──────── 页面参数 ────────
const pages = getCurrentPages();
const currentPage = pages[pages.length - 1] as any;
const category = (currentPage?.options?.category || "up") as "up" | "down" | "flat";

// ──────── 标题映射 ────────
const titleMap: Record<string, string> = {
  up: "上涨基金",
  down: "下跌基金",
  flat: "平盘基金",
};
const labelMap: Record<string, { icon: string; color: string }> = {
  up: { icon: "🔥", color: "#ef4444" },
  down: { icon: "❄️", color: "#22c55e" },
  flat: { icon: "⏸", color: "#a0aec0" },
};

const pageTitle = computed(() => titleMap[category] || "基金列表");
const labelStyle = computed(() => labelMap[category] || labelMap.flat);

// ──────── 分页 ────────
const PAGE_SIZE = 10;
const allItems = ref<BreadthItem[]>([]);
const isLoading = ref(true);
const loadError = ref<string | null>(null);
const currentPageNum = ref(1);

// ──────── 搜索 ────────
const keyword = ref("");
const isSearching = computed(() => keyword.value.trim().length > 0);

const filteredItems = computed(() => {
  const kw = keyword.value.trim();
  if (!kw) return allItems.value;
  const lowerKw = kw.toLowerCase();
  return allItems.value.filter(
    item => item.symbol.includes(kw) || item.symbolName.toLowerCase().includes(lowerKw),
  );
});

// 搜索词变化时重置到第 1 页
watch(keyword, () => { currentPageNum.value = 1; });

const totalPages = computed(() =>
  Math.max(1, Math.ceil(filteredItems.value.length / PAGE_SIZE)),
);

const paginatedItems = computed(() => {
  const start = (currentPageNum.value - 1) * PAGE_SIZE;
  return filteredItems.value.slice(start, start + PAGE_SIZE);
});

function onClear() {
  keyword.value = "";
}

const visiblePageNumbers = computed(() => {
  const total = totalPages.value;
  const current = currentPageNum.value;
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

function goToPage(page: number) {
  if (page >= 1 && page <= totalPages.value) {
    currentPageNum.value = page;
  }
}

// ──────── 加载数据 ────────
async function loadData() {
  isLoading.value = true;
  loadError.value = null;

  try {
    const res = await apiClient.getBreadthDetail(category);
    if (res.success) {
      allItems.value = res.data || [];
    } else {
      loadError.value = "加载失败";
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "加载失败";
    loadError.value = msg;
  } finally {
    isLoading.value = false;
  }
}

// ──────── 涨跌幅格式化 ────────
function formatChange(changePercent: number | null): string {
  if (changePercent == null) return "--";
  const sign = changePercent > 0 ? "+" : "";
  return `${sign}${(changePercent * 100).toFixed(2)}%`;
}

function isChangeUp(changePercent: number | null): boolean | null {
  if (changePercent == null) return null;
  if (changePercent > 0) return true;
  if (changePercent < 0) return false;
  return null;
}

// ──────── 导航 ────────
function goBack() {
  uni.navigateBack();
}

function onSelectItem(item: BreadthItem) {
  uni.navigateTo({
    url: `/pages/amount/amount?fundCode=${item.symbol}&fundName=${encodeURIComponent(item.symbolName)}`,
  });
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <view class="page">
    <!-- 导航栏 -->
    <view class="nav">
      <view class="nav__left">
        <text class="nav__back" @tap="goBack">← 返回</text>
      </view>
      <view class="nav__title-row">
        <text class="nav__icon">{{ labelStyle.icon }}</text>
        <text class="nav__title" :style="{ color: labelStyle.color }">{{ pageTitle }}</text>
      </view>
      <view class="nav__right" />
    </view>

    <!-- 搜索栏 -->
    <view class="search-bar">
      <view class="search-bar__input-wrap">
        <text class="search-bar__icon">🔍</text>
        <input
          v-model="keyword"
          class="search-bar__input"
          type="text"
          placeholder="搜索基金名称或代码"
          placeholder-style="color: #A0AEC0"
        />
        <view v-if="isSearching" class="search-bar__clear" @click="onClear">
          <text class="search-bar__clear-icon">✕</text>
        </view>
      </view>
    </view>

    <!-- 统计摘要 -->
    <view class="summary" :style="{ color: labelStyle.color }">
      <text>共 {{ filteredItems.length }} 只基金</text>
    </view>

    <!-- 加载中 -->
    <view v-if="isLoading" class="status">
      <text class="status__text">加载中...</text>
    </view>

    <!-- 加载错误 -->
    <view v-else-if="loadError" class="status status--error">
      <text class="status__text">{{ loadError }}</text>
      <view class="status__retry" @click="loadData">
        <text>重试</text>
      </view>
    </view>

    <!-- ETF列表 -->
    <view v-else class="list-section">
      <view v-if="filteredItems.length === 0 && !isLoading">
        <view class="empty">
          <text class="empty__text">暂无{{ pageTitle }}</text>
        </view>
      </view>

      <view v-else class="etf-grid">
        <view
          v-for="item in paginatedItems"
          :key="item.symbol"
          class="etf-card"
          @click="onSelectItem(item)"
        >
          <view class="etf-card__row">
            <text class="etf-card__code">{{ item.symbol }}</text>
            <text
              v-if="isChangeUp(item.changePercent) !== null"
              class="etf-card__change"
              :class="{
                'etf-card__change--up': isChangeUp(item.changePercent),
                'etf-card__change--down': isChangeUp(item.changePercent) === false
              }"
            >
              {{ formatChange(item.changePercent) }}
              <text v-if="isChangeUp(item.changePercent)">↑</text>
              <text v-else>↓</text>
            </text>
            <text v-else class="etf-card__change etf-card__change--none">--</text>
          </view>
          <text class="etf-card__name">{{ item.symbolName }}</text>
        </view>
      </view>

      <!-- 分页 -->
      <view v-if="filteredItems.length > PAGE_SIZE" class="pagination">
        <view
          class="pagination__btn"
          :class="{ 'pagination__btn--disabled': currentPageNum === 1 }"
          @click="goToPage(1)"
        >
          <text>首页</text>
        </view>
        <view
          class="pagination__btn"
          :class="{ 'pagination__btn--disabled': currentPageNum === 1 }"
          @click="goToPage(currentPageNum - 1)"
        >
          <text>‹</text>
        </view>
        <view
          v-for="p in visiblePageNumbers"
          :key="p"
          class="pagination__btn"
          :class="{ 'pagination__btn--active': p === currentPageNum }"
          @click="goToPage(p)"
        >
          <text>{{ p }}</text>
        </view>
        <view
          class="pagination__btn"
          :class="{ 'pagination__btn--disabled': currentPageNum === totalPages }"
          @click="goToPage(currentPageNum + 1)"
        >
          <text>›</text>
        </view>
        <view
          class="pagination__btn"
          :class="{ 'pagination__btn--disabled': currentPageNum === totalPages }"
          @click="goToPage(totalPages)"
        >
          <text>末页</text>
        </view>
      </view>

      <view v-if="filteredItems.length > 0" class="pagination__info">
        <text>共 {{ filteredItems.length }} 只 · {{ currentPageNum }}/{{ totalPages }} 页</text>
      </view>
    </view>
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

// ── 导航 ──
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

  &__back {
    font-size: 28rpx;
    color: #2B6FF2;
  }

  &__title-row {
    flex: 2;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12rpx;
  }

  &__icon {
    font-size: 32rpx;
  }

  &__title {
    font-size: 32rpx;
    font-weight: 600;
  }
}

// ── 搜索栏 ──
.search-bar {
  padding: 15px 24rpx 15px;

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
}

// ── 统计 ──
.summary {
  text-align: center;
  padding: 24rpx;
  font-size: 26rpx;
  font-weight: 500;
  background: #FFFFFF;
  border-bottom: 1rpx solid #F0F0F0;
}

// ── 状态 ──
.status {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 80rpx 0;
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

.empty {
  display: flex;
  justify-content: center;
  padding: 80rpx 0;

  &__text {
    font-size: 26rpx;
    color: #A0AEC0;
  }
}

// ── ETF列表 ──
.list-section {
  padding: 0 24rpx 32rpx;
}

.etf-grid {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  padding-top: 16rpx;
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

// ── 分页 ──
.pagination {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 12rpx;
  padding: 32rpx 0 8rpx;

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
</style>
