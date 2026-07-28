<script setup lang="ts">
// App.vue - uni-app 根组件
</script>

<template>
  <view>
    <slot />
  </view>
</template>

<style lang="scss">
/* 全局样式重置 */
page {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
    "Helvetica Neue", Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

/* 桌面端居中适配 */
@media screen and (min-width: 430px) {
  page {
    max-width: 430px;
    margin: 0 auto;
    box-shadow: 0 0 40px rgba(0, 0, 0, 0.05);
  }
}
</style>
