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
      <text class="nav__title">隐私与免责声明</text>
      <view class="nav__right" />
    </view>

    <!-- 内容卡片 -->
    <view class="card">
      <!-- 隐私保护分组标题 -->
      <view class="section">
        <text class="section__group-title">隐私保护</text>
      </view>

      <!-- 1. 无需注册登录 -->
      <view class="section">
        <text class="section__title">无需注册登录</text>
        <text class="section__content">本产品无需注册账户，不收集你的手机号、姓名或任何身份信息。</text>
      </view>

      <!-- 2. 你的数据存在哪里 -->
      <view class="section">
        <text class="section__title">你的数据存在哪里</text>
        <text class="section__content">你输入的持仓信息（基金代码、基金名称、持有金额、首次买入日期、加仓/赎回记录）仅保存在当前设备的浏览器本地存储中，不上传到任何远程服务器。这意味着：</text>
        <view class="section__list">
          <text class="section__item">• 数据仅存在于你当前使用的浏览器中，不同设备之间不会自动同步</text>
          <text class="section__item">• 清除浏览器数据、卸载浏览器或使用隐私/无痕模式后，数据将永久丢失</text>
          <text class="section__item">• 建议定期通过截图或手动记录的方式备份你的持仓数据</text>
        </view>
      </view>

      <!-- 3. 网络请求涉及哪些数据 -->
      <view class="section">
        <text class="section__title">网络请求涉及哪些数据</text>
        <text class="section__content">当你使用以下功能时，系统会向后端服务发起网络请求：</text>
        <view class="section__table">
          <view class="section__table-row section__table-header">
            <text class="section__table-cell">功能</text>
            <text class="section__table-cell">发送的数据</text>
            <text class="section__table-cell">用途</text>
          </view>
          <view class="section__table-row">
            <text class="section__table-cell">搜索基金</text>
            <text class="section__table-cell">搜索关键词</text>
            <text class="section__table-cell">查询基金列表</text>
          </view>
          <view class="section__table-row">
            <text class="section__table-cell">今日持仓估算</text>
            <text class="section__table-cell">基金代码、当前持仓金额</text>
            <text class="section__table-cell">计算今日预计收益</text>
          </view>
          <view class="section__table-row">
            <text class="section__table-cell">历史回顾</text>
            <text class="section__table-cell">基金代码、持仓金额、首次买入日期、操作记录</text>
            <text class="section__table-cell">计算历史累计收益</text>
          </view>
          <view class="section__table-row">
            <text class="section__table-cell">AI 持仓解读</text>
            <text class="section__table-cell">基金代码、行业分类、当日涨跌幅</text>
            <text class="section__table-cell">生成涨跌原因分析</text>
          </view>
        </view>
        <text class="section__content">所有网络请求均不包含你的身份信息（姓名、手机号、邮箱等）。AI 解读仅将基金的行业和行情数据发送给模型，不包含你的持仓金额或个人信息。</text>
      </view>

      <!-- 4. 不读取金融账户 -->
      <view class="section">
        <text class="section__title">不读取金融账户</text>
        <text class="section__content">本产品不读取、不请求你的支付宝、银行账户或任何券商账户信息。你不必连接任何金融账户即可使用全部功能。</text>
      </view>

      <!-- 5. 不收集隐私信息 -->
      <view class="section">
        <text class="section__title">不收集隐私信息</text>
        <text class="section__content">我们不收集身份证号、银行卡号、交易密码等敏感个人信息。不追踪你的浏览行为或使用第三方分析工具。</text>
      </view>

      <!-- 免责声明分组标题 -->
      <view class="section">
        <text class="section__group-title">免责声明</text>
      </view>

      <!-- 6. 不提供交易功能 -->
      <view class="section">
        <text class="section__title">不提供交易功能</text>
        <text class="section__content">本产品是 ETF 持仓分析与收益估算工具，不提供基金的申购、赎回、转换等交易功能。</text>
      </view>

      <!-- 7. 历史回顾收益的计算说明 -->
      <view class="section">
        <text class="section__title">历史回顾收益的计算说明</text>
        <text class="section__content">「历史回顾」页面展示的累计收益基于以下数据计算：</text>
        <view class="section__list">
          <text class="section__item">• 你手动填写的首次买入日期和持仓金额</text>
          <text class="section__item">• 新浪财经 K 线公开接口的 ETF 历史日涨跌幅数据</text>
          <text class="section__item">• 你记录的加仓/赎回操作</text>
        </view>
        <text class="section__content">该收益为根据公开历史数据进行的理论回测结果，不代表你在实际交易中获得的真实收益。实际收益受交易手续费、买卖时机、市场流动性和基金跟踪误差等因素影响，可能与本产品显示的结果存在差异。历史回顾数据仅供复盘参考，不构成对未来收益的任何预测或保证。</text>
      </view>

      <!-- 8. AI 解读的说明 -->
      <view class="section">
        <text class="section__title">AI 解读的说明</text>
        <text class="section__content">系统使用 AI 大模型自动生成 ETF 涨跌原因解读。AI 接收的数据仅限于基金的行业分类、跟踪指数涨跌幅及当日公开财经新闻摘要。AI 生成的内容仅供学习参考，帮助理解 ETF 涨跌背后的市场逻辑，不构成任何投资建议。AI 的输出可能存在不准确或遗漏的情况，请结合自身判断使用。</text>
      </view>

      <!-- 9. 估算数据仅供参考 -->
      <view class="section">
        <text class="section__title">估算数据仅供参考</text>
        <text class="section__content">盘中估算基于公开行情数据自动计算，不代表基金公司公布的正式净值。历史回顾中的累计收益同样为理论计算值，并非你账户中实际发生的盈亏。实际收益以基金公司和券商提供的交易记录为准。</text>
      </view>

      <!-- 10. 不构成投资建议 -->
      <view class="section">
        <text class="section__title">不构成投资建议</text>
        <text class="section__content">所有信息、分析及 AI 解读均仅供学习参考，不构成任何形式的投资建议。我们不推荐你买入、卖出或持有任何基金。</text>
      </view>

      <!-- 11. 风险提示 -->
      <view class="section">
        <text class="section__title">风险提示</text>
        <text class="section__content">基金投资存在市场风险，历史业绩不代表未来表现，过往估算结果不保证未来收益。任何基于历史数据的回测结果不代表未来收益。投资有风险，入市须谨慎。请根据自身风险承受能力做出独立判断。</text>
      </view>
    </view>

    <!-- 底部标注 -->
    <view class="footer">
      <text class="footer__text">仅作学习参考，不构成投资建议</text>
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

  &__group-title {
    display: block;
    font-size: 28rpx;
    font-weight: 700;
    color: #1A1A2E;
    letter-spacing: 2rpx;
    padding-bottom: 12rpx;
    border-bottom: 2rpx solid #E2E8F0;
    margin-bottom: 24rpx;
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
