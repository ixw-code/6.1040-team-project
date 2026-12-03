<script setup lang="ts">
import { ref, watch } from "vue";
import type { AppTab } from "../../router/residentNavigation.ts";
import { useSession } from "../../composables/useSession.ts";
import { getSwaps } from "../../api/resident.ts";

const props = defineProps<{ active: AppTab; hasHousehold: boolean; selectionEmphasis?: boolean }>();
defineEmits<{ navigate: [tab: AppTab] }>();
const { household } = useSession();
const newSwaps = ref(0);

watch([household, () => props.active], async ([home, active], _, onCleanup) => {
  newSwaps.value = 0;
  if (!home || active === "swaps") return;

  let current = true;
  onCleanup(() => { current = false; });
  try {
    const swaps = await getSwaps();
    if (current) newSwaps.value = swaps.incoming.length;
  } catch {
    // The Swaps page can still show the status of its own request.
  }
}, { immediate: true });

const tabs: { id: AppTab; label: string; icon: string }[] = [
  { id: "home", label: "Home", icon: '<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/>' },
  { id: "calendar", label: "Calendar", icon: '<rect x="3" y="5" width="18" height="16" rx="1"/><path d="M3 10h18M8 3v4M16 3v4"/>' },
  { id: "swaps", label: "Swaps", icon: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>' },
  { id: "me", label: "Me", icon: '<circle cx="12" cy="7.5" r="3.5"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2z"/>' },
];
</script>

<template>
  <nav class="tabbar" :class="{ 'selection-emphasis': props.selectionEmphasis }" aria-label="Main navigation">
    <button
      v-for="t in tabs"
      :key="t.id"
      type="button"
      class="tab rs-heading"
      :aria-current="active === t.id ? 'page' : undefined"
      :disabled="!hasHousehold && (t.id === 'calendar' || t.id === 'swaps')"
      @click="$emit('navigate', t.id)"
    >
      <span class="icon">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" v-html="t.icon" />
        <span v-if="t.id === 'swaps' && newSwaps > 0" class="badge rs-serif">
          {{ newSwaps }}<span class="rs-visually-hidden"> new swap requests</span>
        </span>
      </span>
      {{ t.label }}
    </button>
  </nav>
</template>

<style scoped>
.tabbar {
  position: fixed;
  inset: auto 0 0;
  z-index: 10;
  display: flex;
  height: var(--bottom-nav-height);
  padding-bottom: env(safe-area-inset-bottom, 0px);
  background: var(--paper);
  border-top: 3px solid #5c3a17;
}
.tabbar.selection-emphasis {
  opacity: 0.35;
  filter: brightness(0.82);
  pointer-events: none;
}
.tab { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 0; border: 0; background: none; color: #5a4a38; font-size: 15px; letter-spacing: 0; white-space: nowrap; }
.tab[aria-current="page"] { color: var(--ink); box-shadow: inset 0 -4px 0 var(--focus); }
.tab:focus-visible { outline-offset: -5px; }
.tab:disabled { opacity: .55; }
.icon { position: relative; display: flex; }
.badge { position: absolute; top: -6px; right: -10px; min-width: 18px; height: 18px; padding: 0 4px; border-radius: 999px; background: #c8402f; color: #fff; font-size: 13px; line-height: 18px; font-variant-caps: normal; }
</style>
