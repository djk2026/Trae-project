<script setup lang="ts">
import { onMounted, ref } from "vue";
import { apiClient } from "../../api/client";
import type { ApiResponse, HealthStatus } from "@fund-explainer/shared";

// 状态相关常量
const APP_STAGE = "阶段0：项目初始化完成";
const APP_VERSION = "0.1.0";

// 页面状态
const serverStatus = ref<"loading" | "ok" | "error">("loading");
const serverMessage = ref("");
const healthData = ref<HealthStatus | null>(null);

// 检查后端健康状态
async function checkHealth(): Promise<void> {
  serverStatus.value = "loading";
  try {
    const res = await apiClient.get<ApiResponse<HealthStatus>>("/api/health");
    if (res.success) {
      serverStatus.value = "ok";
      serverMessage.value = res.message;
      healthData.value = res.data;
    } else {
      serverStatus.value = "error";
      serverMessage.value = "后端返回异常状态";
    }
  } catch (err) {
    serverStatus.value = "error";
    serverMessage.value = err instanceof Error ? err.message : "无法连接到后端服务";
    healthData.value = null;
  }
}

onMounted(() => {
  checkHealth();
});

// 获取状态颜色
function statusColor(status: string): string {
  switch (status) {
    case "ok":
      return "#07c160";
    case "error":
      return "#e53e3e";
    default:
      return "#a0aec0";
  }
}

function statusText(status: string): string {
  switch (status) {
    case "loading":
      return "检测中...";
    case "ok":
      return "已连接";
    case "error":
      return "连接失败";
    default:
      return "未知";
  }
}
</script>

<template>
  <view class="container">
    <!-- 头部区域 -->
    <view class="header">
      <text class="header__title">基金持仓解释工具</text>
      <text class="header__subtitle">10秒看懂今天的基金收益</text>
    </view>

    <!-- 状态卡片 -->
    <view class="card">
      <view class="card__title">项目状态</view>

      <!-- 前端状态 -->
      <view class="status-row">
        <text class="status-row__label">前端状态</text>
        <view class="status-row__value">
          <view class="status-dot" style="background-color: #07c160" />
          <text>运行中</text>
        </view>
      </view>

      <!-- 后端状态 -->
      <view class="status-row">
        <text class="status-row__label">后端状态</text>
        <view class="status-row__value">
          <view
            class="status-dot"
            :style="{ backgroundColor: statusColor(serverStatus) }"
          />
          <text>{{ statusText(serverStatus) }}</text>
        </view>
      </view>

      <!-- 错误信息 -->
      <view v-if="serverStatus === 'error' && serverMessage" class="status-error">
        <text>{{ serverMessage }}</text>
      </view>

      <!-- 开发阶段 -->
      <view class="status-row">
        <text class="status-row__label">开发阶段</text>
        <text class="status-row__value--text">{{ APP_STAGE }}</text>
      </view>

      <!-- 版本号 -->
      <view class="status-row">
        <text class="status-row__label">版本号</text>
        <text class="status-row__value--text">v{{ APP_VERSION }}</text>
      </view>

      <!-- 健康检查详情 -->
      <view v-if="healthData" class="health-detail">
        <view class="health-detail__item">
          <text class="health-detail__label">服务名</text>
          <text class="health-detail__value">{{ healthData.service }}</text>
        </view>
        <view class="health-detail__item">
          <text class="health-detail__label">服务版本</text>
          <text class="health-detail__value">{{ healthData.version }}</text>
        </view>
        <view class="health-detail__item">
          <text class="health-detail__label">运行环境</text>
          <text class="health-detail__value">{{ healthData.environment }}</text>
        </view>
      </view>
    </view>

    <!-- 底部提示 -->
    <view class="footer">
      <text class="footer__text">当前阶段未接入真实基金行情</text>
      <text class="footer__text">不提供投资建议</text>
    </view>
  </view>
</template>

<style lang="scss">
.container {
  min-height: 100vh;
  background-color: #f5f5f5;
  padding: 32rpx;
  box-sizing: border-box;
}

.header {
  text-align: center;
  padding: 60rpx 0 40rpx;

  &__title {
    display: block;
    font-size: 44rpx;
    font-weight: 700;
    color: #1a1a2e;
    margin-bottom: 16rpx;
  }

  &__subtitle {
    display: block;
    font-size: 28rpx;
    color: #718096;
    line-height: 1.5;
  }
}

.card {
  background: #ffffff;
  border-radius: 24rpx;
  padding: 40rpx;
  box-shadow: 0 2rpx 16rpx rgba(0, 0, 0, 0.04);

  &__title {
    font-size: 32rpx;
    font-weight: 600;
    color: #2d3748;
    margin-bottom: 32rpx;
    padding-bottom: 20rpx;
    border-bottom: 2rpx solid #edf2f7;
  }
}

.status-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20rpx 0;

  &__label {
    font-size: 28rpx;
    color: #718096;
  }

  &__value {
    display: flex;
    align-items: center;
    gap: 12rpx;
    font-size: 28rpx;
    color: #2d3748;
  }

  &__value--text {
    font-size: 28rpx;
    color: #2d3748;
  }
}

.status-dot {
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
}

.status-error {
  margin-top: 16rpx;
  padding: 20rpx;
  background: #fff5f5;
  border-radius: 12rpx;
  font-size: 24rpx;
  color: #e53e3e;
  line-height: 1.6;
}

.health-detail {
  margin-top: 24rpx;
  padding: 24rpx;
  background: #f7fafc;
  border-radius: 16rpx;

  &__item {
    display: flex;
    justify-content: space-between;
    padding: 12rpx 0;
  }

  &__label {
    font-size: 24rpx;
    color: #a0aec0;
  }

  &__value {
    font-size: 24rpx;
    color: #4a5568;
    font-weight: 500;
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
