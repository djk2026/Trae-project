<script setup lang="ts">
function goBack() {
  uni.navigateBack();
}
</script>

<template>
  <view class="container">
    <!-- 导航栏 -->
    <view class="nav">
      <view class="nav__left">
        <text class="nav__back" @tap="goBack">← 返回</text>
      </view>
      <text class="nav__title">数据与可信度说明</text>
      <view class="nav__right" />
    </view>

    <!-- 内容卡片 -->
    <view class="card">
      <!-- 1. 本产品包含哪些基金 -->
      <view class="section">
        <text class="section__title">本产品包含哪些基金</text>
        <text class="section__content">本产品覆盖全市场 A 股 ETF（交易型开放式指数基金），包括宽基 ETF（如沪深 300、上证 50、中证 500）、行业 ETF（如半导体、医药、新能源、军工）和主题 ETF（如红利、人工智能）等。当前同步约 1590 只 A 股 ETF，不含 QDII（跨境 ETF）及主动管理型基金。</text>
      </view>

      <!-- 2. 为什么只包含 ETF -->
      <view class="section">
        <text class="section__title">为什么只包含 ETF</text>
        <text class="section__content">ETF 有明确的跟踪指数，盘中可通过指数实时行情估算基金净值变化，无需等待基金公司披露。这使得 ETF 的盘中估算可行且相对准确。相比之下，主动管理型基金的持仓不透明、调仓频繁，无法通过公开数据可靠估算。为确保估算质量，本产品专注于 A 股 ETF。</text>
      </view>

      <!-- 3. 盘中估算是什么 -->
      <view class="section">
        <text class="section__title">盘中估算是什么</text>
        <text class="section__content">盘中估算是根据 ETF 跟踪的指数实时行情，模拟估算当日基金净值的变化。它不是基金公司公布的正式净值，而是基于公开数据计算的理论参考值。你在页面上看到的「预计收益」就是盘中估算的结果。</text>
      </view>

      <!-- 4. 历史回顾中的收益是怎么算出来的 -->
      <view class="section">
        <text class="section__title">历史回顾中的收益是怎么算出来的</text>
        <text class="section__content">「历史回顾」页面展示的是已发生的历史收益，计算逻辑与「今日持仓」的盘中估算完全不同。</text>
        <text class="section__content"><text class="section__bold">计算原理</text></text>
        <text class="section__content">系统从你填写的「初始持有日期」开始，逐日累乘该基金的历史涨跌幅，生成每天的累计净值曲线：</text>
        <text class="section__content section__formula">当日净值 = 前一日净值 ×（1 + 当日涨跌幅）</text>
        <text class="section__content section__formula">日收益 = 当日净值 - 前一日净值</text>
        <text class="section__content">当你记录加仓或赎回操作后，系统会将操作金额注入或扣减净值，继续从该日往后计算。</text>
        <text class="section__content"><text class="section__bold">与盘中估算的区别</text></text>
        <view class="section__table">
          <view class="section__table-row section__table-header">
            <text class="section__table-cell">对比维度</text>
            <text class="section__table-cell">历史回顾</text>
            <text class="section__table-cell">今日持仓（盘中估算）</text>
          </view>
          <view class="section__table-row">
            <text class="section__table-cell">数据来源</text>
            <text class="section__table-cell">ETF 日线收盘涨跌幅</text>
            <text class="section__table-cell">指数实时行情</text>
          </view>
          <view class="section__table-row">
            <text class="section__table-cell">计算方式</text>
            <text class="section__table-cell">逐日累乘，事后精确</text>
            <text class="section__table-cell">瞬时估算，随行情变化</text>
          </view>
          <view class="section__table-row">
            <text class="section__table-cell">用途</text>
            <text class="section__table-cell">回顾已发生的盈亏</text>
            <text class="section__table-cell">查看当日预计盈亏</text>
          </view>
        </view>
        <text class="section__content">数据范围：历史涨跌幅数据来自新浪财经 K 线公开接口。对于上市时间较短的 ETF，早期数据可能缺失，系统会从有数据的最早交易日开始计算，并在页面标注实际计算的起始日期。如果你的持有周期内有非交易日的日期（如周末、节假日），系统中将不会有该日的数据记录。</text>
      </view>

      <!-- 5. 基金涨跌幅数据从哪里来 -->
      <view class="section">
        <text class="section__title">基金涨跌幅数据从哪里来</text>
        <view class="section__list">
          <text class="section__item">• ETF 历史日涨跌幅：来自新浪财经 K 线公开接口（收盘数据，每个交易日一条记录）</text>
          <text class="section__item">• ETF 当日实时涨跌幅：来自新浪财经 / 东方财富公开接口（盘中数据，约 15-30 分钟延迟）</text>
          <text class="section__item">• 行业板块涨跌：来自东方财富公开数据，板块分类由系统自动匹配</text>
        </view>
        <text class="section__content">所有行情数据均为免费公开数据，不具备交易所授权或 Level-2 实时行情。</text>
      </view>

      <!-- 6. 数据模式的说明 -->
      <view class="section">
        <text class="section__title">数据模式的说明</text>
        <text class="section__content">系统可能运行在两种数据模式下：</text>
        <view class="section__list">
          <text class="section__item">• 公开网络模式：通过数据服务实时获取 ETF 行情，数据来自新浪财经 / 东方财富公开接口。需要启动数据服务。</text>
          <text class="section__item">• 演示模式：使用内置的静态示例数据，仅供功能体验，不代表真实行情。</text>
        </view>
        <text class="section__content">当前页面顶部会显示数据模式和数据时间。如果数据服务未启动或网络异常，系统会自动回退到演示数据并给出明确提示。</text>
      </view>

      <!-- 7. 数据从哪里来 -->
      <view class="section">
        <text class="section__title">数据从哪里来</text>
        <view class="section__list">
          <text class="section__item">• ETF 列表：每日从东方财富公开数据源同步全市场 A 股 ETF</text>
          <text class="section__item">• 行业板块数据：行业分类及板块涨跌幅来自东方财富</text>
          <text class="section__item">• 财经新闻：从新浪财经和东方财富 7×24 快讯抓取，为 AI 分析提供上下文</text>
          <text class="section__item">• 指数与行业的对应关系：由系统自动匹配，可能存在偏差</text>
        </view>
      </view>

      <!-- 8. 为什么估算和实际净值不一样 -->
      <view class="section">
        <text class="section__title">为什么估算和实际净值不一样</text>
        <text class="section__content">正式净值由基金公司在每个交易日收盘后，根据实际持仓精确计算并披露。盘中估算无法获取基金当日的实时持仓变动、申赎影响等因素，因此与实际净值可能存在偏差。</text>
      </view>

      <!-- 9. 估算可信度的含义 -->
      <view class="section">
        <text class="section__title">估算可信度的含义</text>
        <text class="section__content">不同 ETF 的估算精度不同，主要取决于：</text>
        <view class="section__list">
          <text class="section__item">• ETF 是否明确跟踪某个指数（跟踪指数越清晰，估算越准）</text>
          <text class="section__item">• 该指数的行情数据是否可实时获取</text>
          <text class="section__item">• 指数成分股的市场流动性</text>
        </view>
        <text class="section__content">宽基 ETF（如沪深 300、上证 50）估算精度最高；行业 ETF（如半导体、医药）次之。</text>
      </view>

      <!-- 10. AI 分析是如何工作的 -->
      <view class="section">
        <text class="section__title">AI 分析是如何工作的</text>
        <text class="section__content">系统将你的持仓数据、行业板块涨跌、商品期货价格及当日财经新闻一并提供给 AI 模型，由 AI 自动生成涨跌原因解读。AI 输出的所有内容均基于系统提供的真实数据。</text>
        <text class="section__content">AI 生成的内容仅供参考学习，帮助理解 ETF 涨跌背后的市场逻辑，不构成任何投资建议。</text>
      </view>

      <!-- 11. 重要提示 -->
      <view class="section">
        <text class="section__title">重要提示</text>
        <view class="section__list">
          <text class="section__item">• 估算数据不代表实时行情，最终以基金公司公布的正式净值为准</text>
          <text class="section__item">• AI 解读仅供参考，不构成投资建议</text>
          <text class="section__item">• 系统处于持续优化阶段，数据准确性可能有限</text>
        </view>
      </view>
    </view>

    <!-- 底部标注 -->
    <view class="footer">
      <text class="footer__text">不构成投资建议，估值数据仅供参考</text>
    </view>
  </view>
</template>

<style lang="scss">
.container {
  min-height: 100vh;
  background-color: #f5f5f5;
  box-sizing: border-box;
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

.card {
  background: #ffffff;
  border-radius: 24rpx;
  padding: 40rpx;
  margin: 32rpx;
  box-shadow: 0 2rpx 16rpx rgba(0, 0, 0, 0.04);
}

.section {
  margin-bottom: 40rpx;

  &:last-child {
    margin-bottom: 0;
  }

  &__title {
    display: block;
    font-size: 30rpx;
    font-weight: 600;
    color: #2d3748;
    margin-bottom: 16rpx;
  }

  &__content {
    display: block;
    font-size: 26rpx;
    color: #718096;
    line-height: 1.8;
    margin-bottom: 8rpx;

    &:last-child {
      margin-bottom: 0;
    }
  }

  &__bold {
    font-weight: 600;
    color: #2d3748;
  }

  &__formula {
    font-family: monospace;
    background: #F7FAFC;
    padding: 8rpx 16rpx;
    border-radius: 8rpx;
    color: #4A5568;
    margin-bottom: 8rpx;
  }

  &__table {
    border: 1rpx solid #E2E8F0;
    border-radius: 12rpx;
    overflow: hidden;
    margin: 16rpx 0;
  }

  &__table-row {
    display: flex;
  }

  &__table-header {
    background: #F7FAFC;

    .section__table-cell {
      font-weight: 600;
      color: #2d3748;
    }
  }

  &__table-cell {
    flex: 1;
    padding: 16rpx 12rpx;
    font-size: 24rpx;
    color: #718096;
    line-height: 1.6;
    border-bottom: 1rpx solid #E2E8F0;
    text-align: center;

    &:nth-child(2) {
      border-left: 1rpx solid #E2E8F0;
      border-right: 1rpx solid #E2E8F0;
    }
  }

  &__list {
    margin: 8rpx 0;
  }

  &__item {
    display: block;
    font-size: 26rpx;
    color: #718096;
    line-height: 1.8;
    margin-bottom: 6rpx;
  }
}

.footer {
  text-align: center;
  padding: 60rpx 32rpx;

  &__text {
    display: block;
    font-size: 22rpx;
    color: #cbd5e0;
    line-height: 2;
  }
}
</style>
