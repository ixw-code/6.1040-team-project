<script setup lang="ts">
import { onMounted, ref } from "vue";
import { choreCatalog } from "../../api/choreCatalog.ts";
import { joinPreferences, preferenceLabels, readPreferences, setPreference, type PreferenceLevel } from "../../api/preferences.ts";
import { useSession } from "../../composables/useSession.ts";
import BackLink from "../../components/navigation/BackLink.vue";

const { household, me } = useSession();
const home = household.value;
const person = me.value?.user;
const prefs = ref<ReturnType<typeof joinPreferences> | null>(null);
const status = ref("");
const problem = ref("");
const failed = ref(false);
const saving = ref(false);

onMounted(async () => {
  if (!person) {
    failed.value = true;
    return;
  }
  try {
    const [chores, choices] = await Promise.all([choreCatalog.list(home), readPreferences(home, person)]);
    prefs.value = joinPreferences(chores, choices);
  } catch {
    failed.value = true;
  }
});

async function change(pref: ReturnType<typeof joinPreferences>[number], level: PreferenceLevel) {
  if (!person || saving.value || pref.level === level) return;
  const previous = pref.level;
  pref.level = level;
  status.value = "";
  problem.value = "";
  saving.value = true;
  try {
    await setPreference(home, person, pref.chore, level);
    status.value = `Saved ${pref.name}`;
  } catch {
    pref.level = previous;
    problem.value = "Couldn't save that preference. Try again.";
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <section class="rs-screen">
    <BackLink />
    <header>
      <h1 class="rs-title rs-heading">Preferences</h1>
      <p class="rs-body-text">Your preferences help auto-scheduling choose chores for you on future runs.</p>
    </header>

    <p v-if="failed" class="rs-status-line rs-hand rs-error" role="alert">Couldn't load preferences. Try again.</p>
    <p v-else-if="!prefs" class="rs-status-line rs-hand">Loading…</p>
    <p v-else-if="!prefs.length" class="rs-status-line rs-hand">Your household has no chores yet.</p>
    <ul v-else class="rs-paper list">
      <li v-for="pref in prefs" :key="pref.chore">
        <fieldset class="row" :disabled="saving">
          <legend class="rs-hand chore">{{ pref.name }}</legend>
          <div class="levels">
            <label v-for="(label, level) in preferenceLabels" :key="level" class="level" :data-checked="pref.level === level">
              <input
                type="radio" class="rs-visually-hidden" :name="`pref-${pref.chore}`" :value="level"
                :checked="pref.level === level" @change="change(pref, level)"
              />
              {{ label }}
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
.list li { border-bottom: 1px solid var(--rule); }
.list li:last-child { border-bottom: 0; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 56px; margin: 0; padding: 6px 0; border: 0; }
.row legend { float: left; padding: 0; }
.chore { font-size: 21px; }
.levels { display: flex; border: 1px solid var(--field-line); border-radius: var(--paper-radius); overflow: hidden; }
.level { padding: 8px 10px; font-size: 15px; cursor: pointer; background: var(--paper-field); }
.level + .level { border-left: 1px solid var(--field-line); }
.level[data-checked="true"] { background: var(--rs-ink); color: var(--rs-paper); }
.level:focus-within { outline: 2px solid var(--focus); outline-offset: -3px; }
@media (max-width: 440px) {
  .row { display: block; }
  .row legend { float: none; }
  .levels { width: fit-content; }
}
</style>
