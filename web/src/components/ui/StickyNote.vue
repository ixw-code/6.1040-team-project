<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from "vue";
import { pinOffset } from "../resident/display.ts";

const fallbackPinKey = useId();
const props = withDefaults(defineProps<{
  color: string;
  tilt?: string;
  /** Square note (My Tasks, swaps). Calendar notes stretch to their slot instead. */
  square?: boolean;
  compact?: boolean;
  clickable?: boolean;
  buttonType?: "button" | "submit";
  pin?: boolean;
  pinKey?: string;
  label?: string;
}>(), { tilt: "0deg", square: false, clickable: false, buttonType: "button", pin: true, label: undefined });

const note = ref<HTMLElement>();
const longestSide = ref(0);
let sizeObserver: ResizeObserver | undefined;
const rotation = computed(() => {
  const angle = Number.parseFloat(props.tilt) || 0;
  const sizeScale = longestSide.value > 240 ? 240 / longestSide.value : 1;
  return `rotate(${angle * sizeScale}deg)`;
});

onMounted(() => {
  if (!note.value) return;
  sizeObserver = new ResizeObserver(([entry]) => {
    longestSide.value = Math.max(entry.contentRect.width, entry.contentRect.height);
  });
  sizeObserver.observe(note.value);
});
onBeforeUnmount(() => sizeObserver?.disconnect());

defineEmits<{ open: [] }>();
defineExpose({ focus: () => note.value?.focus() });
</script>

<template>
  <component
    :is="clickable ? 'button' : 'div'"
    :type="clickable ? buttonType : undefined"
    ref="note"
    class="note rs-hand"
    :class="{ square, compact, clickable }"
    :style="{ background: color, transform: rotation, '--pin-offset': pinOffset(pinKey ?? fallbackPinKey) }"
    :aria-label="label"
    @click="clickable && $emit('open')"
  >
    <svg v-if="pin" class="pin" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <circle cx="9" cy="9" r="7" fill="var(--rs-pin)" />
      <circle cx="7" cy="7" r="2.4" fill="#f3a093" />
    </svg>
    <slot />
  </component>
</template>

<style scoped>
.note {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  margin: 0;
  padding: 18px 12px 12px;
  border: 0;
  color: var(--rs-ink);
  text-align: left;
  font-size: 20px;
  line-height: 1.15;
  box-shadow: 0 6px 10px rgba(0, 0, 0, .3), inset 0 -10px 18px rgba(0, 0, 0, .05);
}
.square { aspect-ratio: 1; }
.compact {
  width: fit-content;
  min-width: 5.5rem;
  min-height: 3.25rem;
  align-items: center;
  justify-content: center;
  padding: 1rem .5rem .75rem;
  font-size: 1rem;
  text-align: center;
}
.compact:disabled { opacity: .6; cursor: default; }
.clickable { cursor: pointer; }
.clickable:hover { box-shadow: 0 9px 14px rgba(0, 0, 0, .35); }
.pin {
  position: absolute;
  z-index: 20;
  top: -6px;
  left: calc(50% + var(--pin-offset));
  margin-left: -9px;
}
</style>
