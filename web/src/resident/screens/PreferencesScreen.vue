<script setup lang="ts">
import { onMounted, ref } from "vue";
import { getPreferences, setPreference } from "../residentApi.ts";
import type { CategoryPreference, PreferenceLevel } from "../types.ts";

const LEVELS: { value: PreferenceLevel; label: string }[] = [
  { value: "PREFER", label: "Prefer" },
  { value: "NEUTRAL", label: "Neutral" },
  { value: "AVOID", label: "Avoid" },
];

const prefs = ref<CategoryPreference[] | null>(null);
const status = ref("");
const problem = ref("");
const failed = ref(false);

onMounted(async () => {
  try {
    prefs.value = await getPreferences();
  } catch {
    failed.value = true;
  }
});

async function change(pref: CategoryPreference, level: PreferenceLevel) {
  const previous = pref.level;
  if (level === previous) return;
  pref.level = level;
  problem.value = "";
  try {
    await setPreference(pref.category, level);
    status.value = `Saved ${pref.name}`;
  } catch (error) {
    pref.level = previous;
    problem.value = error instanceof Error ? error.message : "Couldn't save that preference. Try again.";
  }
}
</script>

<template>
  <section class="rs-screen">
    <header>
      <h1 class="rs-title rs-heading">Preferences</h1>
      <p class="rs-body-text">Auto-scheduling leans toward the kinds of chores you prefer. Changes apply to future schedules.</p>
    </header>

    <p v-if="failed" class="rs-status-line rs-hand rs-error">Couldn't load preferences. Try again.</p>
    <p v-else-if="!prefs" class="rs-status-line rs-hand">Loading…</p>
    <p v-else-if="!prefs.length" class="rs-status-line rs-hand">Your household has no chore categories yet. Your overseer adds them.</p>
    <ul v-else class="rs-paper list">
      <li v-for="pref in prefs" :key="pref.category">
        <fieldset class="row">
          <legend class="rs-hand chore">{{ pref.name }}</legend>
          <div class="levels">
            <label v-for="level in LEVELS" :key="level.value" class="level rs-serif" :data-checked="pref.level === level.value">
              <input
                type="radio" class="rs-visually-hidden" :name="`pref-${pref.category}`" :value="level.value"
                :checked="pref.level === level.value" @change="change(pref, level.value)"
              />
              {{ level.label }}
            </label>
          </div>
        </fieldset>
      </li>
    </ul>
    <p v-if="problem" class="rs-status-line rs-hand rs-error" role="alert">{{ problem }}</p>
    <p class="rs-visually-hidden" role="status">{{ status }}</p>
  </section>
</template>

<style scoped>
.list { max-width: 560px; margin: 0; padding: 6px 16px; list-style: none; }
.list li { border-bottom: 1px solid #c9d8ec; }
.list li:last-child { border-bottom: 0; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 56px; margin: 0; padding: 6px 0; border: 0; }
.row legend { float: left; padding: 0; }
.chore { font-size: 21px; }
.levels { display: flex; border: 2px solid var(--rs-ink); border-radius: 4px; overflow: hidden; }
.level { padding: 8px 10px; font-size: 15px; cursor: pointer; background: var(--rs-tab); }
.level + .level { border-left: 2px solid var(--rs-ink); }
.level[data-checked="true"] { background: var(--rs-ink); color: var(--rs-paper); }
.level:focus-within { outline: 3px solid var(--rs-ink); outline-offset: -5px; }
</style>