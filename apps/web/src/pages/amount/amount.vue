<script setup lang="ts">
import { ref, computed, watch } from "vue"
import { onLoad } from "@dcloudio/uni-app"
import { usePortfolioStore } from "../../stores/portfolio"
import { apiClient } from "../../api/client"
import type { FundDetail, FundEstimate } from "@fund-explainer/shared"
import { HoldingMode } from "@fund-explainer/shared"

const store = usePortfolioStore()

const fundCode = ref("")
const fundName = ref("")
const fund = ref<FundDetail | null>(null)
const estimate = ref<FundEstimate | null>(null)
const isLoading = ref(false)
const loadError = ref<string | null>(null)
const amount = ref("")
const firstBuyDate = ref("")

// 默认日期设为今天
function getTodayStr() {
  const d = new Date()
  return d.toISOString().split("T")[0]
}

// 日期选择器的当前值（若未选择则默认今天）
const displayDate = computed(() => firstBuyDate.value || getTodayStr())

function onDateChange(e: { detail: { value: string } }) {
  firstBuyDate.value = e.detail.value
}

// ──────── 相关新闻 ────────
interface NewsItem {
  title: string
  intro?: string
  time?: string
  source?: string
}
const newsItems = ref<NewsItem[]>([])
const isNewsLoading = ref(false)

const fundNotFound = computed(() => !isLoading.value && !loadError.value && !fund.value)

function typeLabel(type: string): string {
  const map: Record<string, string> = {
    INDEX: "指数型",
    STOCK: "股票型",
    MIXED: "混合型",
    BOND: "债券型",
    QDII: "QDII",
    MONEY: "货币型",
  }
  return map[type] || type
}

function formatChange(v: number | null | undefined): string {
  if (v == null) return "--"
  const sign = v > 0 ? "+" : ""
  return `${sign}${(v * 100).toFixed(2)}%`
}

function changeIsUp(v: number | null | undefined): boolean | null {
  if (v == null) return null
  if (v > 0) return true
  if (v < 0) return false
  return null
}

async function loadFundDetail(code: string) {
  isLoading.value = true
  loadError.value = null
  try {
    const res = await apiClient.getFundDetail(code)
    if (res.success) {
      fund.value = res.data
    } else {
      loadError.value = res.message || "获取基金详情失败"
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "网络请求失败"
    if (msg.includes("request:fail") || msg.includes("Network")) {
      loadError.value = "无法连接后端服务，请检查后端是否已启动。"
    } else if (msg.includes("404")) {
      loadError.value = `基金 ${code} 不存在`
    } else {
      loadError.value = msg
    }
  } finally {
    isLoading.value = false
  }
}

async function loadEstimate(code: string) {
  try {
    const res = await apiClient.getFundEstimate(code)
    if (res.success) {
      estimate.value = res.data
    }
  } catch {
    // 估算数据获取失败不阻塞页面
  }
}

async function loadNews(fundNameStr: string, trackingIndexStr: string, industry: string) {
  isNewsLoading.value = true
  try {
    const res = await apiClient.getRecentNews(fundNameStr, trackingIndexStr, industry)
    if (res.success && res.data.items.length > 0) {
      newsItems.value = res.data.items.slice(0, 5)
    }
  } catch {
    // 新闻加载失败不阻塞页面
  } finally {
    isNewsLoading.value = false
  }
}

onLoad((options: Record<string, string> | undefined) => {
  if (options?.fundCode) {
    fundCode.value = options.fundCode
    fundName.value = options?.fundName || ""
    loadFundDetail(options.fundCode)
    loadEstimate(options.fundCode)
  }
})

// fund 加载完成后才加载新闻（需要 industry 信息）
watch(fund, (f) => {
  if (f) {
    loadNews(f.name || "", f.trackingIndexName || "", f.industry || "")
  }
})

function isDuplicate(): boolean {
  return store.holdings.some(
    (h) => h.fundCode === fundCode.value && h.mode === HoldingMode.REAL
  )
}

function confirmAdd() {
  const val = parseFloat(amount.value)
  if (isNaN(val) || val <= 0) {
    uni.showToast({ title: "请输入有效金额", icon: "none" })
    return
  }
  if (val > 100000000) {
    uni.showToast({ title: "金额不能超过1亿元", icon: "none" })
    return
  }
  if (!fund.value) return

  const proceed = async () => {
    // 清除该基金旧的操作记录，避免重新添加后残留数据污染计算
    await apiClient.clearHoldingRecords(fundCode.value).catch(() => {});
    
    store.addHolding(fundCode.value, val, fundName.value || fund.value!.name, HoldingMode.REAL)
    
    // 保存首次买入日期到 extendedHoldings
    const buyDate = firstBuyDate.value.trim() || getTodayStr()
    store.updateExtendedHolding(fundCode.value, {
      confirmedAmount: val,
      firstBuyDate: buyDate,
    })
    
    uni.showToast({ title: "已添加", icon: "success" })
    setTimeout(() => {
      uni.navigateBack()
    }, 500)
  }

  if (isDuplicate()) {
    uni.showModal({
      title: "提示",
      content: "该基金已在持仓中，是否更新持有金额和持有日期？",
      success: (res) => {
        if (res.confirm) {
          proceed()
        }
      },
    })
  } else {
    proceed()
  }
}

function goBack() {
  uni.navigateBack()
}
</script>

<template>
  <view class="page">
    <!-- 加载中 -->
    <view v-if="isLoading" class="status">
      <text class="status__desc">加载中...</text>
    </view>

    <!-- 加载错误 -->
    <view v-if="loadError && !isLoading" class="status">
      <text class="status__icon">⚠️</text>
      <text class="status__title">加载失败</text>
      <text class="status__desc">{{ loadError }}</text>
      <view class="status__btn" @click="goBack">
        <text class="status__btn-text">返回</text>
      </view>
    </view>

    <!-- 基金未找到 -->
    <view v-if="fundNotFound" class="status">
      <text class="status__icon">⚠️</text>
      <text class="status__title">未找到该基金</text>
      <text class="status__desc">基金代码: {{ fundCode || "未知" }}</text>
      <view class="status__btn" @click="goBack">
        <text class="status__btn-text">返回</text>
      </view>
    </view>

    <!-- 正常内容 -->
    <template v-if="fund">
      <!-- 导航栏 -->
      <view class="nav">
        <view class="nav__left">
          <text class="nav__back" @tap="goBack">← 返回</text>
        </view>
        <text class="nav__title">添加持仓</text>
        <view class="nav__right" />
      </view>

      <!-- 基金信息卡片 -->
      <view class="fund-card">
        <text class="fund-card__name">{{ fund.name }}</text>
        <view class="fund-card__meta">
          <text class="fund-card__code">{{ fund.code }}</text>
          <text class="fund-card__tag">{{ typeLabel(fund.type) }}</text>
        </view>

        <!-- 详情信息 -->
        <view class="detail-section">
          <!-- 跟踪指数 -->
          <view v-if="fund.trackingIndexName" class="detail-section__row">
            <text class="detail-section__label">跟踪指数</text>
            <text class="detail-section__value">{{ fund.trackingIndexName }}</text>
          </view>

          <!-- 今日行情 -->
          <template v-if="estimate">
            <view class="detail-section__row">
              <text class="detail-section__label">今日估算涨跌</text>
              <text
                v-if="changeIsUp(estimate.estimatedChangePercent) !== null"
                class="detail-section__change"
                :class="{
                  'detail-section__change--up': changeIsUp(estimate.estimatedChangePercent),
                  'detail-section__change--down': changeIsUp(estimate.estimatedChangePercent) === false
                }"
              >
                {{ formatChange(estimate.estimatedChangePercent) }}
                <text v-if="changeIsUp(estimate.estimatedChangePercent)">↑</text>
                <text v-else>↓</text>
              </text>
              <text v-else class="detail-section__change detail-section__change--none">--</text>
            </view>

            <!-- 数据来源 -->
            <view class="detail-section__row">
              <text class="detail-section__label">数据来源</text>
              <text class="detail-section__value">{{ estimate.sourceDescription }}</text>
            </view>
          </template>
        </view>
      </view>

      <!-- 相关新闻 -->
      <view v-if="newsItems.length > 0" class="news-section">
        <view class="news-section__header">
          <text class="news-section__title">📰 相关新闻</text>
        </view>
        <view class="news-list">
          <view v-for="(item, index) in newsItems" :key="index" class="news-item">
            <view class="news-item__dot" />
            <view class="news-item__body">
              <text class="news-item__title">{{ item.title }}</text>
              <view v-if="item.time || item.source" class="news-item__meta">
                <text v-if="item.time" class="news-item__time">{{ item.time }}</text>
                <text v-if="item.source" class="news-item__source">{{ item.source }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>
      <view v-else-if="!isNewsLoading && fund" class="news-section">
        <view class="news-section__header">
          <text class="news-section__title">📰 相关新闻</text>
        </view>
        <text class="news-empty">暂无相关新闻</text>
      </view>

      <!-- 初始持有日期 -->
      <view class="form">
        <text class="form__label">初始持有日期</text>
        <view class="form__desc">
          <text>填写您首次买入该基金的日期，用于计算历史累计收益。不填则默认使用今天。</text>
        </view>

        <view class="input-group">
          <view class="input-group__wrap">
            <picker
              mode="date"
              :value="displayDate"
              :end="getTodayStr()"
              @change="onDateChange"
              class="input-group__picker"
            >
              <text class="input-group__date-text">{{ displayDate }}</text>
            </picker>
          </view>
        </view>

        <view class="form__hint">
          <text>格式：YYYY-MM-DD，如不填默认为今天 · 仅可选择今日及过往日期</text>
        </view>
      </view>

      <!-- 金额输入 -->
      <view class="form">
        <text class="form__label">最近确认持有金额</text>
        <view class="form__desc">
          <text>可填写根据最近一次正式净值确认的持有金额，用于估算今天大约赚亏多少。</text>
        </view>

        <view class="input-group">
          <view class="input-group__wrap">
            <text class="input-group__prefix">¥</text>
            <input
              v-model="amount"
              class="input-group__input"
              type="digit"
              placeholder="请输入持有金额"
              placeholder-style="color: #A0AEC0"
              @confirm="confirmAdd"
            />
          </view>
        </view>

        <view class="form__hint">
          <text>金额需大于0，不超过1亿元</text>
        </view>

        <view class="form__btn" @click="confirmAdd">
          <text class="form__btn-text">确认添加</text>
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

  @media (min-width: 768px) {
    max-width: 430px;
    margin: 0 auto;
  }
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
}

.status {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 200rpx 24rpx 0;

  &__icon {
    font-size: 64rpx;
    margin-bottom: 24rpx;
  }

  &__title {
    font-size: 32rpx;
    font-weight: 600;
    color: #1A1A2E;
    margin-bottom: 12rpx;
  }

  &__desc {
    font-size: 26rpx;
    color: #718096;
    margin-bottom: 40rpx;
    text-align: center;
    line-height: 1.6;
    padding: 0 32rpx;
  }

  &__btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 240rpx;
    height: 80rpx;
    background: #2B6FF2;
    border-radius: 16rpx;

    &-text {
      font-size: 28rpx;
      color: #FFFFFF;
      font-weight: 600;
    }
  }
}

.fund-card {
  background: #FFFFFF;
  border-radius: 16rpx;
  padding: 32rpx;
  margin: 0 24rpx 24rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.03);

  &__name {
    font-size: 32rpx;
    font-weight: 600;
    color: #1A1A2E;
    display: block;
    margin-bottom: 12rpx;
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: 16rpx;
    margin-bottom: 24rpx;
  }

  &__code {
    font-size: 24rpx;
    color: #A0AEC0;
  }

  &__tag {
    font-size: 22rpx;
    color: #2B6FF2;
    background: #EBF2FF;
    padding: 4rpx 14rpx;
    border-radius: 6rpx;
  }
}

// ──────── 详情信息 ────────

.detail-section {
  border-top: 1rpx solid #F0F0F0;
  padding-top: 20rpx;

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12rpx 0;
  }

  &__label {
    font-size: 26rpx;
    color: #718096;
  }

  &__value {
    font-size: 26rpx;
    color: #4A5568;
    font-weight: 500;
  }

  &__change {
    font-size: 28rpx;
    font-weight: 700;

    &--up {
      color: #E53E3E;
    }

    &--down {
      color: #38A169;
    }

    &--none {
      color: #A0AEC0;
      font-weight: 500;
    }
  }
}

// ──────── 相关新闻 ────────

.news-section {
  margin: 0 24rpx 24rpx;

  &__header {
    margin-bottom: 16rpx;
  }

  &__title {
    font-size: 26rpx;
    font-weight: 600;
    color: #4A5568;
  }
}

.news-empty {
  font-size: 24rpx;
  color: #A0AEC0;
  padding: 24rpx 0;
  display: block;
  text-align: center;
}

.news-list {
  background: #FFFFFF;
  border-radius: 16rpx;
  padding: 24rpx;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.03);
}

.news-item {
  display: flex;
  gap: 16rpx;
  padding: 12rpx 0;

  & + & {
    border-top: 1rpx solid #F7FAFC;
  }

  &__dot {
    width: 10rpx;
    height: 10rpx;
    border-radius: 50%;
    background: #CBD5E0;
    margin-top: 12rpx;
    flex-shrink: 0;
  }

  &__body {
    flex: 1;
    min-width: 0;
  }

  &__title {
    font-size: 26rpx;
    color: #2D3748;
    line-height: 1.6;
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: 16rpx;
    margin-top: 8rpx;
  }

  &__time {
    font-size: 22rpx;
    color: #A0AEC0;
  }

  &__source {
    font-size: 22rpx;
    color: #CBD5E0;
  }
}

// ──────── 金额输入 ────────

.form {
  padding: 0 24rpx;

  &__label {
    font-size: 28rpx;
    font-weight: 600;
    color: #1A1A2E;
    margin-bottom: 12rpx;
    display: block;
  }

  &__desc {
    background: #F7FAFC;
    border-radius: 12rpx;
    padding: 20rpx;
    margin-bottom: 32rpx;

    text {
      font-size: 24rpx;
      color: #718096;
      line-height: 1.6;
    }
  }

  &__hint {
    margin-top: 16rpx;
    margin-bottom: 40rpx;

    text {
      font-size: 22rpx;
      color: #A0AEC0;
    }
  }

  &__btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 96rpx;
    background: #2B6FF2;
    border-radius: 16rpx;

    &-text {
      font-size: 32rpx;
      color: #FFFFFF;
      font-weight: 600;
    }
  }
}

.input-group {
  &__wrap {
    display: flex;
    align-items: center;
    background: #FFFFFF;
    border-radius: 16rpx;
    padding: 0 24rpx;
    box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.03);
  }

  &__prefix {
    font-size: 32rpx;
    font-weight: 600;
    color: #2D3748;
    margin-right: 12rpx;
  }

  &__input {
    flex: 1;
    height: 96rpx;
    font-size: 32rpx;
    color: #1A1A2E;
  }

  &__picker {
    flex: 1;
  }

  &__date-text {
    font-size: 32rpx;
    color: #1A1A2E;
    line-height: 96rpx;
  }
}
</style>
