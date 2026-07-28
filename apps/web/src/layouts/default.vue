<template>
  <view class="page-root">
    <slot />
  </view>
</template>

<script lang="ts">
export default {
  name: "LayoutDefault",
};
</script>

<style lang="scss" scoped>
.page-root {
  width: 100%;
  min-height: 100vh;
}
</style>
