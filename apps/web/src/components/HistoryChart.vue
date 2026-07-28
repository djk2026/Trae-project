<script setup lang="ts">
import { ref, watch, onMounted, nextTick } from "vue";

interface ChartPoint {
  date: string;
  value: number;
  label: string;
}

const props = defineProps<{
  points: ChartPoint[];
  lineColor?: string;
}>();

const canvasId = "history-chart";
const containerRef = ref<HTMLElement | null>(null);

function drawChart() {
  if (props.points.length === 0) return;
  const query = uni.createSelectorQuery();
  (query as any).select(`#${canvasId}`)
    .fields({ node: true, size: true })
    .exec((res: any[]) => {
      if (!res || !res[0] || !res[0].node) return;
      const canvas = res[0].node;
      const ctx = canvas.getContext("2d");
      const dpr = uni.getSystemInfoSync().pixelRatio;
      const width = res[0].width;
      const height = res[0].height;
      // ① canvas 绘图 buffer：容器真实尺寸 × DPR，保证图形不拉伸
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.scale(dpr, dpr);

      // ② 三分区：labelZone | chartArea | dateZone
      const labelZoneH = 72;   // 顶部：放置拐点金额标签（¥2052、¥2101）
      const dateZoneH = 48;    // 底部：放置日期标签（MM-DD）
      const leftPad = 60;      // 左侧：Y轴刻度文字
      const rightPad = 24;

      const chartTop = labelZoneH;
      const chartBottom = height - dateZoneH;
      const chartH = chartBottom - chartTop;
      const chartW = width - leftPad - rightPad;

      const allValues = props.points.map(p => p.value);
      const minVal = Math.min(...allValues, 0);
      const maxVal = Math.max(...allValues);
      const range = maxVal - minVal || 1;

      // ③ 非对称 buffer：上方多留空间推折线下沉，下方少留
      const bufferAbove = range * 0.22;
      const bufferBelow = range * 0.08;
      const effectiveRange = range + bufferAbove + bufferBelow;

      // 背景
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, width, height);

      // ④ 网格线 + Y轴刻度（绘制在 chartArea 内）
      const gridCount = 4;
      ctx.strokeStyle = "#F0F0F0";
      ctx.lineWidth = 1;
      for (let i = 0; i <= gridCount; i++) {
        const gridValue = maxVal + bufferAbove - (effectiveRange / gridCount) * i;
        const valuePos = gridValue - minVal + bufferBelow;
        const gy = chartTop + chartH - (valuePos / effectiveRange) * chartH;

        // 网格线
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(leftPad, gy);
        ctx.lineTo(width - rightPad, gy);
        ctx.stroke();

        // Y轴刻度
        ctx.fillStyle = "#A0AEC0";
        ctx.font = "10px sans-serif";
        ctx.textAlign = "right";
        ctx.setLineDash([]);
        ctx.fillText("¥" + gridValue.toFixed(0), leftPad - 8, gy + 4);
      }

      // ⑤ 数据点坐标映射（value → chartArea Y坐标）
      const pts = props.points.map((p, idx) => {
        const x = leftPad + (props.points.length > 1 ? (chartW / (props.points.length - 1)) * idx : chartW / 2);
        const valuePos = p.value - minVal + bufferBelow;
        const y = chartTop + chartH - (valuePos / effectiveRange) * chartH;
        return { x, y, ...p };
      });

      const lineColor = props.lineColor || "#2B6FF2";

      // ⑥ 渐变填充（chartArea 范围内）
      if (pts.length > 1) {
        const gradient = ctx.createLinearGradient(0, chartTop, 0, chartBottom);
        gradient.addColorStop(0, lineColor + "40");
        gradient.addColorStop(1, lineColor + "05");
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, chartBottom);
        for (let i = 0; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.lineTo(pts[pts.length - 1].x, chartBottom);
        ctx.closePath();
        ctx.fill();
      }

      // ⑦ 折线
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 2.5;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();

      // ⑧ 最高点 / 最低点
      let maxPt = pts[0];
      let minPt = pts[0];
      for (let i = 1; i < pts.length; i++) {
        if (pts[i].value > maxPt.value) maxPt = pts[i];
        if (pts[i].value < minPt.value) minPt = pts[i];
      }

      // 最低点虚线到 chartBottom
      if (minPt.value !== maxPt.value) {
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = "#E53E3E";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(minPt.x, minPt.y);
        ctx.lineTo(minPt.x, chartBottom);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // ⑨ 数据点圆点 + 数值标签 + 日期标签
      for (let i = 0; i < pts.length; i++) {
        const pt = pts[i];
        const isMax = pt === maxPt && pts.length > 1;
        const isMin = pt === minPt && pts.length > 1 && minPt.value !== maxPt.value;
        const r = isMax || isMin ? 5 : 4;
        const outerR = isMax || isMin ? 8 : 6;

        // 外圈
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, outerR, 0, Math.PI * 2);
        ctx.fill();

        // 内圈色点
        if (isMax) {
          ctx.fillStyle = "#07C160";
        } else if (isMin) {
          ctx.fillStyle = "#E53E3E";
        } else {
          ctx.fillStyle = lineColor;
        }
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();

        // 数值标签：draw in labelZone (above chartTop)
        ctx.fillStyle = isMax ? "#07C160" : isMin ? "#E53E3E" : "#4A5568";
        ctx.font = isMax || isMin ? "bold 11px sans-serif" : "11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(pt.label, pt.x, pt.y - 14);

        // 日期标签 (MM-DD)
        ctx.fillStyle = "#A0AEC0";
        ctx.font = "9px sans-serif";
        ctx.fillText(pt.date.slice(5), pt.x, chartBottom + 18);
      }
    });
}

onMounted(() => {
  nextTick(() => drawChart());
});

watch(() => props.points, () => {
  nextTick(() => drawChart());
}, { deep: true });
</script>

<template>
  <view ref="containerRef" class="chart-container">
    <canvas
      v-if="points.length > 0"
      :id="canvasId"
      type="2d"
      class="chart-canvas"
    />
    <view v-else class="chart-empty">
      <text class="chart-empty__text">暂无走势数据</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.chart-container {
  width: 100%;
  aspect-ratio: 4 / 3;
  position: relative;
}

.chart-canvas {
  width: 100%;
  height: 100%;
}

.chart-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;

  &__text {
    font-size: 24rpx;
    color: #A0AEC0;
  }
}
</style>
