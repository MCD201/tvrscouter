<template>
  <svg
    viewBox="-4 -4 608 308"
    class="court"
    :class="{ 'court--input': interactive }"
  >
    <g
      v-for="cell in cells"
      :key="cell.key"
      class="cell"
      @click="interactive && $emit('pick', cell.role, cell.zone)"
    >
      <rect
        :x="cell.col * 100 + 1"
        :y="cell.row * 100 + 1"
        width="98"
        height="98"
        class="cell__base"
      />
      <rect
        v-if="cell.strength > 0"
        :x="cell.col * 100 + 1"
        :y="cell.row * 100 + 1"
        width="98"
        height="98"
        class="cell__heat"
        :fill-opacity="cell.strength"
      />
      <text :x="cell.col * 100 + 10" :y="cell.row * 100 + 24" class="zone">
        {{ cell.zone }}
      </text>
      <text
        v-if="cell.count"
        :x="cell.col * 100 + 90"
        :y="cell.row * 100 + 90"
        text-anchor="end"
        class="count"
      >
        {{ cell.count }}
      </text>
    </g>

    <line x1="300" y1="-4" x2="300" y2="304" class="net" />

    <g v-for="arrow in arrows" :key="arrow.key" class="arrow">
      <title>{{ arrow.start }} → {{ arrow.end }}: {{ arrow.count }}</title>
      <line v-bind="arrow.line" class="arrow__hit" />
      <line v-bind="arrow.line" class="arrow__halo" />
      <line
        v-bind="arrow.line"
        class="arrow__line"
        :stroke-width="arrow.width"
      />
      <circle
        :cx="arrow.line.x2"
        :cy="arrow.line.y2"
        :r="arrow.width / 2 + 4"
        class="arrow__end"
      />
    </g>
  </svg>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { cellOf, LEFT_CELLS, RIGHT_CELLS, type ZoneRole } from "@/domain/court";
import type { Direction } from "@/domain/stats";
import type { Zone } from "@/domain/types";

const props = defineProps<{
  /** Aggregierte Richtungen für die Auswertung. */
  directions?: Direction[];
  /** Zonen per Klick wählbar (Erfassung). */
  interactive?: boolean;
  /** Von rechts nach links statt von links nach rechts, nur zur Erfassung. */
  flipped?: boolean;
  start?: Zone | undefined;
  end?: Zone | undefined;
}>();

defineEmits<{ pick: [role: ZoneRole, zone: Zone] }>();

const cells = computed(() => {
  const landing = new Map<Zone, number>();
  for (const d of props.directions ?? []) {
    landing.set(d.end, (landing.get(d.end) ?? 0) + d.count);
  }
  const max = Math.max(1, ...landing.values());
  return (["start", "end"] as const).flatMap(role =>
    ((role === "start") !== props.flipped ? LEFT_CELLS : RIGHT_CELLS).map(
      cell => {
        const count = role === "end" ? (landing.get(cell.zone) ?? 0) : 0;
        const selected = cell.zone === props[role];
        return {
          ...cell,
          role,
          key: `${role}${cell.zone}`,
          count,
          strength: selected ? 0.6 : (count / max) * 0.6
        };
      }
    )
  );
});

const arrows = computed(() => {
  const list = props.directions ?? [];
  const max = Math.max(1, ...list.map(d => d.count));
  return list.map(d => {
    const from = cellOf(d.start, "left");
    const to = cellOf(d.end, "right");
    return {
      ...d,
      key: `${d.start}-${d.end}`,
      width: 2 + (d.count / max) * 6,
      line: {
        x1: from.col * 100 + 50,
        y1: from.row * 100 + 50,
        x2: to.col * 100 + 50,
        y2: to.row * 100 + 50
      }
    };
  });
});
</script>

<style scoped lang="scss">
.court {
  display: block;
  width: 100%;
  user-select: none;
}
.court--input .cell {
  cursor: pointer;
}
.court--input .cell:hover .cell__base {
  fill: var(--app-primary-soft);
}
.cell__base {
  fill: #f4f6f8;
  stroke: #d5dae0;
}
.cell__heat {
  fill: var(--q-primary);
  pointer-events: none;
}
.zone {
  font-size: 16px;
  fill: #52514e;
}
.count {
  font-size: 20px;
  font-weight: 700;
  fill: #0b0b0b;
}
.net {
  stroke: #0b0b0b;
  stroke-width: 4;
}
.arrow__hit {
  stroke: transparent;
  stroke-width: 20;
}
.arrow__halo {
  stroke: #fff;
  stroke-width: 11;
  opacity: 0.6;
  pointer-events: none;
}
.arrow__line {
  stroke: var(--app-primary-dark);
  stroke-linecap: round;
}
.arrow__end {
  fill: var(--app-primary-dark);
  stroke: #fff;
  stroke-width: 2;
}
.arrow:hover .arrow__line {
  stroke: #0b0b0b;
}
</style>
