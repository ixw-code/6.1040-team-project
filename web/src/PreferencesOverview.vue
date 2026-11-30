<script setup lang="ts">
// Read-only table of every resident's chore-category preferences, for the overseer view.
import { onMounted, ref } from "vue";
import { getPeople, getPreferences } from "./resident/residentApi.ts";
import type { Person, CategoryPreference } from "./resident/types.ts";

const LABELS = { PREFER: "Prefer", NEUTRAL: "Neutral", AVOID: "Avoid" } as const;

const rows = ref<{ person: Person; prefs: CategoryPreference[] }[] | null>(null);
const failed = ref(false);

onMounted(async () => {
  try {
    const people = await getPeople();
    rows.value = await Promise.all(people.map(async (person) => ({ person, prefs: await getPreferences(person.id) })));
  } catch {
    failed.value = true;
  }
});
</script>

<template>
  <section class="panel preferences-overview" aria-labelledby="preferences-heading">
    <h2 id="preferences-heading">Resident preferences</h2>
    <p v-if="failed" role="alert">Couldn't load preferences. Try again.</p>
    <p v-else-if="!rows">Loading…</p>
    <p v-else-if="!rows[0]?.prefs.length">This household has no chore categories yet.</p>
    <table v-else>
      <thead>
        <tr>
          <th scope="col">Resident</th>
          <th v-for="pref in rows[0].prefs" :key="pref.category" scope="col">{{ pref.name }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="{ person, prefs } in rows" :key="person.id">
          <th scope="row">{{ person.name }}</th>
          <td v-for="pref in prefs" :key="pref.category" :data-level="pref.level">{{ LABELS[pref.level] }}</td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<style scoped>
.preferences-overview { padding: 1rem 1.25rem; margin-bottom: 1rem; overflow-x: auto; }
h2 { margin: 0 0 .75rem; font-size: 1.1rem; }
table { border-collapse: collapse; width: 100%; }
th, td { padding: .4rem .6rem; text-align: left; border-bottom: 1px solid var(--line); white-space: nowrap; }
td[data-level="PREFER"] { font-weight: 600; }
td[data-level="AVOID"] { font-style: italic; }
</style>