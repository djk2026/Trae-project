<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import type { AiProviderConfig, AiProvider } from "@fund-explainer/shared";
import { getStorage, setStorage } from "../../stores/storage";

const STORAGE_KEY = "ai_provider_config";

// ──────── 预设提供商 ────────

interface ProviderPreset {
  label: string;
  baseUrl: string;
  defaultModel: string;
}

const providerPresets: Record<AiProvider, ProviderPreset> = {
  deepseek: { label: "DeepSeek", baseUrl: "https://api.deepseek.com", defaultModel: "deepseek-v4-flash" },
  openai: { label: "OpenAI", baseUrl: "https://api.openai.com", defaultModel: "gpt-4o-mini" },
  zhipu: { label: "智谱 GLM", baseUrl: "https://open.bigmodel.cn/api/paas/v4", defaultModel: "glm-4-flash" },
  tongyi: { label: "通义千问", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", defaultModel: "qwen-turbo" },
  ollama: { label: "Ollama（本地）", baseUrl: "http://localhost:11434/v1", defaultModel: "llama3" },
  custom: { label: "自定义", baseUrl: "", defaultModel: "" },
};

const providerList: { key: AiProvider; label: string }[] = [
  { key: "deepseek", label: "DeepSeek" },
  { key: "openai", label: "OpenAI" },
  { key: "zhipu", label: "智谱 GLM" },
  { key: "tongyi", label: "通义千问" },
  { key: "ollama", label: "Ollama（本地）" },
  { key: "custom", label: "自定义" },
];

// ──────── 状态 ────────

const enabled = ref(false);
const selectedProvider = ref<AiProvider>("deepseek");
const apiKey = ref("");
const baseUrl = ref("");
const model = ref("");
const saved = ref(false);
const showApiKey = ref(false);

// 是否为自定义模式
const isCustom = computed(() => selectedProvider.value === "custom");

// 是否已配置完整
const isConfigured = computed(() => {
  if (!enabled.value) return false;
  if (!apiKey.value.trim()) return false;
  if (!baseUrl.value.trim()) return false;
  if (!model.value.trim()) return false;
  return true;
});

// ──────── 方法 ────────

function getDefaultConfig(): AiProviderConfig {
  return {
    enabled: false,
    provider: "deepseek",
    apiKey: "",
    baseUrl: "https://api.deepseek.com",
    model: "deepseek-v4-flash",
  };
}

function loadConfig() {
  const savedConfig = getStorage<AiProviderConfig>(STORAGE_KEY, getDefaultConfig());
  enabled.value = savedConfig.enabled;
  selectedProvider.value = savedConfig.provider;
  apiKey.value = savedConfig.apiKey;
  baseUrl.value = savedConfig.baseUrl;
  model.value = savedConfig.model;
}

function onProviderChange(provider: AiProvider) {
  selectedProvider.value = provider;
  if (provider !== "custom") {
    const preset = providerPresets[provider];
    baseUrl.value = preset.baseUrl;
    model.value = preset.defaultModel;
  } else {
    baseUrl.value = "";
    model.value = "";
  }
}

function saveConfig() {
  const config: AiProviderConfig = {
    enabled: enabled.value,
    provider: selectedProvider.value,
    apiKey: apiKey.value.trim(),
    baseUrl: baseUrl.value.trim(),
    model: model.value.trim(),
  };
  setStorage(STORAGE_KEY, config);
  saved.value = true;
  setTimeout(() => {
    saved.value = false;
  }, 2000);
}

function toggleEnabled() {
  enabled.value = !enabled.value;
}

function goBack() {
  uni.navigateBack();
}

// ──────── 生命周期 ────────

onMounted(() => {
  loadConfig();
});
</script>

<template>
  <view class="page">
    <!-- 导航栏 -->
    <view class="nav">
      <view class="nav__left">
        <text class="nav__back" @tap="goBack">← 返回</text>
      </view>
      <text class="nav__title">AI 解读设置</text>
      <view class="nav__right" />
    </view>

    <!-- 开关 -->
    <view class="section">
      <view class="row">
        <view class="row__label">
          <text class="row__label-title">启用 AI 解读</text>
          <text class="row__label-desc">开启后使用大模型分析持仓涨跌原因</text>
        </view>
        <switch :checked="enabled" @change="toggleEnabled" color="#1A1A2E" />
      </view>
    </view>

    <!-- 配置区域：仅在启用时显示 -->
    <view v-if="enabled" class="section">
      <text class="section__title">提供商</text>

      <!-- 预设选择 -->
      <view class="provider-list">
        <view
          v-for="item in providerList"
          :key="item.key"
          class="provider-item"
          :class="{ 'provider-item--active': selectedProvider === item.key }"
          @tap="onProviderChange(item.key)"
        >
          <text class="provider-item__text">{{ item.label }}</text>
          <view v-if="selectedProvider === item.key" class="provider-item__check">✓</view>
        </view>
      </view>

      <!-- 配置表单 -->
      <view class="form">
        <!-- API Key -->
        <view class="form__group">
          <text class="form__label">API Key</text>
          <view class="form__input-wrap">
            <input
              v-model="apiKey"
              class="form__input"
              :type="showApiKey ? 'text' : 'password'"
              placeholder="输入你的 API Key"
              placeholder-style="color:#A0AEC0;"
            />
            <text class="form__toggle" @tap="showApiKey = !showApiKey">
              {{ showApiKey ? "隐藏" : "显示" }}
            </text>
          </view>
          <text class="form__hint">
            密钥仅保存在浏览器本地，不会上传到服务器
          </text>
        </view>

        <!-- Base URL -->
        <view class="form__group">
          <text class="form__label">API 地址</text>
          <input
            v-model="baseUrl"
            class="form__input"
            type="text"
            placeholder="https://api.deepseek.com"
            placeholder-style="color:#A0AEC0;"
          />
        </view>

        <!-- Model -->
        <view class="form__group">
          <text class="form__label">模型名称</text>
          <input
            v-model="model"
            class="form__input"
            type="text"
            placeholder="deepseek-v4-flash"
            placeholder-style="color:#A0AEC0;"
          />
        </view>
      </view>

      <!-- 保存按钮 -->
      <view class="save-wrap">
        <view
          class="save-btn"
          :class="{ 'save-btn--incomplete': !isConfigured }"
          @tap="saveConfig"
        >
          <text v-if="!saved">保存设置</text>
          <text v-else>✓ 已保存</text>
        </view>
        <text v-if="!isConfigured" class="save-hint">请填写完整的配置信息</text>
      </view>
    </view>

    <!-- 说明区域 -->
    <view class="info-section">
      <text class="info-section__title">关于 AI 解读</text>
      <view class="info-section__item">
        <text class="info-section__label">费用</text>
        <text class="info-section__value">各 AI 服务商按调用量收费，通常每次解读花费几分钱到几毛钱</text>
      </view>
      <view class="info-section__item">
        <text class="info-section__label">模型推荐</text>
        <text class="info-section__value">DeepSeek 性价比最高；Ollama 可免费本地运行，但需自行安装</text>
      </view>
      <view class="info-section__item">
        <text class="info-section__label">隐私</text>
        <text class="info-section__value">Key 仅保存在你的浏览器中。如未启用 AI，系统将使用规则模板自动解读</text>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background-color: #f5f5f5;
  padding-bottom: 60rpx;
}

// ──────── 导航栏 ────────
.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 32rpx;
  background: #ffffff;
  border-bottom: 1rpx solid #e2e8f0;

  &__left, &__right {
    width: 120rpx;
  }

  &__back {
    font-size: 28rpx;
    color: #2b6ff2;
  }

  &__title {
    font-size: 32rpx;
    font-weight: 600;
    color: #1a1a2e;
  }
}

// ──────── 区块 ────────
.section {
  background: #ffffff;
  margin: 20rpx 0;
  padding: 32rpx;

  &__title {
    display: block;
    font-size: 26rpx;
    font-weight: 600;
    color: #718096;
    margin-bottom: 20rpx;
  }
}

// ──────── 开关行 ────────
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;

  &__label {
    flex: 1;
  }

  &__label-title {
    display: block;
    font-size: 30rpx;
    color: #1a1a2e;
    font-weight: 500;
  }

  &__label-desc {
    display: block;
    font-size: 24rpx;
    color: #a0aec0;
    margin-top: 6rpx;
  }
}

// ──────── 提供商列表 ────────
.provider-list {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
  margin-bottom: 32rpx;
}

.provider-item {
  padding: 16rpx 24rpx;
  border-radius: 12rpx;
  border: 2rpx solid #e2e8f0;
  background: #ffffff;
  display: flex;
  align-items: center;
  gap: 8rpx;

  &--active {
    border-color: #1a1a2e;
    background: #f7f8fa;
  }

  &__text {
    font-size: 26rpx;
    color: #1a1a2e;
  }

  &__check {
    font-size: 24rpx;
    color: #1a1a2e;
    font-weight: 700;
  }
}

// ──────── 表单 ────────
.form {
  &__group {
    margin-bottom: 28rpx;
  }

  &__label {
    display: block;
    font-size: 26rpx;
    font-weight: 500;
    color: #1a1a2e;
    margin-bottom: 12rpx;
  }

  &__input-wrap {
    display: flex;
    align-items: center;
    border: 2rpx solid #e2e8f0;
    border-radius: 12rpx;
    background: #ffffff;
    overflow: hidden;
  }

  &__input {
    flex: 1;
    padding: 20rpx 24rpx;
    font-size: 28rpx;
    color: #1a1a2e;
    background: transparent;
  }

  &__toggle {
    padding: 0 24rpx;
    font-size: 24rpx;
    color: #718096;
    white-space: nowrap;
  }

  &__hint {
    display: block;
    font-size: 22rpx;
    color: #a0aec0;
    margin-top: 8rpx;
  }
}

// ──────── 保存按钮 ────────
.save-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: 16rpx;
}

.save-btn {
  width: 100%;
  padding: 28rpx 0;
  border-radius: 16rpx;
  background: linear-gradient(135deg, #1a1a2e, #2d3748);
  text-align: center;

  &--incomplete {
    opacity: 0.4;
  }

  text {
    font-size: 30rpx;
    font-weight: 600;
    color: #ffffff;
  }
}

.save-hint {
  font-size: 24rpx;
  color: #e53e3e;
  margin-top: 12rpx;
}

// ──────── 说明区域 ────────
.info-section {
  background: #ffffff;
  margin: 20rpx 0;
  padding: 32rpx;

  &__title {
    display: block;
    font-size: 28rpx;
    font-weight: 600;
    color: #1a1a2e;
    margin-bottom: 24rpx;
  }

  &__item {
    display: flex;
    margin-bottom: 20rpx;

    &:last-child {
      margin-bottom: 0;
    }
  }

  &__label {
    width: 140rpx;
    font-size: 24rpx;
    color: #718096;
    flex-shrink: 0;
  }

  &__value {
    flex: 1;
    font-size: 24rpx;
    color: #4a5568;
    line-height: 1.5;
  }
}
</style>
