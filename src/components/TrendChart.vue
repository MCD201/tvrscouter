<template>
  <div class="chart">
    <q-resize-observer @resize="width = $event.width" />
    <svg
      :viewBox="`0 0 ${width} ${HEIGHT}`"
      tabindex="0"
      role="img"
      :aria-label="label"
      @pointermove="track"
      @pointerleave="active = null"
      @focus="active ??= points.length - 1"
      @blur="active = null"
      @keydown.left.prevent="step(-1)"
      @keydown.right.prevent="step(1)"
    >
      <g v-for="tick in ticks" :key="tick">
        <line
          :x1="LEFT"
          :x2="width - RIGHT"
          :y1="y(tick)"
          :y2="y(tick)"
          :class="tick === 0 ? 'axis' : 'grid'"
        />
        <text :x="LEFT - 8" :y="y(tick) + 4" text-anchor="end">
          {{ format(tick) }}
        </text>
      </g>
      <template v-for="(point, index) in points" :key="point.key">
        <text
          v-if="(points.length - 1 - index) % every === 0"
          :x="x(index)"
          :y="HEIGHT - 6"
          text-anchor="middle"
        >
          {{ point.label }}
        </text>
      </template>

      <line
        v-if="active !== null"
        :x1="x(active)"
        :x2="x(active)"
        :y1="TOP"
        :y2="HEIGHT - BOTTOM"
        class="axis"
      />
      <path :d="path" class="line" />
      <template v-for="(point, index) in points" :key="point.key">
        <circle
          v-if="point.value !== null"
          :cx="x(index)"
          :cy="y(point.value)"
          :r="index === active ? 6 : 4"
          class="dot"
        />
      </template>
      <text
        v-if="last && active === null"
        :x="x(last.index) + 10"
        :y="y(last.value) + 4"
        class="value"
      >
        {{ format(last.value) }}
      </text>
    </svg>

    <div v-if="current" class="tip" :style="tipStyle">
      <div class="text-weight-bold">
        {{ current.value === null ? "–" : format(current.value) }}
      </div>
      <div v-for="line in current.details" :key="line">{{ line }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { axisTicks } from "@/domain/axis";

export interface ChartPoint {
  key: string;
  /** Kurz, für die Achse. */
  label: string;
  details: string[];
  /** null unterbricht die Linie. */
  value: number | null;
}

const props = defineProps<{
  points: ChartPoint[];
  percent: boolean;
  /** Beschreibt das Diagramm für Vorleseprogramme. */
  label: string;
}>();

const HEIGHT = 260;
const [TOP, RIGHT, BOTTOM, LEFT] = [12, 56, 28, 52];

const width = ref(600);
const active = ref<number | null>(null);
watch(
  () => props.points,
  () => (active.value = null)
);

const format = (value: number) => (props.percent ? `${value} %` : `${value}`);

const ticks = computed(() =>
  axisTicks(
    props.points.flatMap(p => (p.value === null ? [] : [p.value])),
    props.percent
  )
);

const inner = computed(() => Math.max(1, width.value - LEFT - RIGHT - 24));
/** Gleiche Abstände je Spiel; ein einzelnes Spiel steht in der Mitte. */
const x = (index: number) =>
  LEFT +
  12 +
  (props.points.length > 1
    ? (index / (props.points.length - 1)) * inner.value
    : inner.value / 2);
const y = (value: number) => {
  const min = ticks.value[0]!;
  const max = ticks.value.at(-1)!;
  return TOP + ((max - value) / (max - min)) * (HEIGHT - TOP - BOTTOM);
};

/** Nur jede n-te Beschriftung, damit sich Daten nicht überlappen. */
const every = computed(() =>
  Math.max(1, Math.ceil((props.points.length * 48) / inner.value))
);

const path = computed(() =>
  props.points
    .map(({ value }, index) => {
      if (value === null) return "";
      const joined = index > 0 && props.points[index - 1]!.value !== null;
      return `${joined ? "L" : "M"}${x(index)} ${y(value)}`;
    })
    .join("")
);

const last = computed(() => {
  const index = props.points.findLastIndex(p => p.value !== null);
  const value = props.points[index]?.value;
  return value === undefined || value === null ? null : { index, value };
});

const current = computed(() =>
  active.value === null ? null : props.points[active.value]
);
const tipStyle = computed(() => {
  const position = x(active.value ?? 0);
  return position > width.value / 2
    ? { right: `${width.value - position + 12}px` }
    : { left: `${position + 12}px` };
});

function track(event: PointerEvent) {
  const box = (event.currentTarget as SVGElement).getBoundingClientRect();
  const share = (event.clientX - box.left - LEFT - 12) / inner.value;
  const end = props.points.length - 1;
  active.value = Math.min(end, Math.max(0, Math.round(share * end)));
}

function step(by: 1 | -1) {
  const end = props.points.length - 1;
  active.value = Math.min(end, Math.max(0, (active.value ?? end) + by));
}
</script>

<style scoped lang="scss">
.chart {
  position: relative;
}
svg {
  display: block;
  width: 100%;
}
text {
  font-size: 12px;
  fill: #52514e;
  font-variant-numeric: tabular-nums;
}
.value {
  font-weight: 700;
  fill: #0b0b0b;
}
.grid {
  stroke: #e6e9ed;
}
.axis {
  stroke: #9aa1a9;
}
.line {
  fill: none;
  stroke: var(--q-primary);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.dot {
  fill: var(--q-primary);
  stroke: #fff;
  stroke-width: 2;
}
.tip {
  position: absolute;
  top: 12px;
  padding: 6px 10px;
  border: 1px solid #d5dae0;
  border-radius: 4px;
  background: #fff;
  font-size: 12px;
  pointer-events: none;
}
</style>
