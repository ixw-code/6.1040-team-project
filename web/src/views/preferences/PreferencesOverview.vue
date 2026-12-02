<script setup lang="ts">
import { ref } from "vue";
import { choreCatalog } from "../../api/choreCatalog.ts";
import { api } from "../../api/client.ts";
import { joinPreferences, preferenceLabels } from "../../api/preferences.ts";

const props = defineProps<{ household: string }>();
const rows = ref<{ person: string; name: string; choices: ReturnType<typeof joinPreferences> }[]>([]);
const loading = ref(false);
const failed = ref(false);

async function load(event: Event) {
  if (!(event.currentTarget as HTMLDetailsElement).open || loading.value) return;
  const { household } = props;
  loading.value = true;
  failed.value = false;
  try {
    const [chores, roster, overview] = await Promise.all([
      choreCatalog.list(household),
      api.households.residents({ household }),
      api.assignments.overview({ household }),
    ]);
    if ("error" in roster || "error" in overview) {
      failed.value = true;
      return;
    }

    const names = new Map<string, string | null>(roster.residents.map(({ person, username }) => [person, username]));
    rows.value = overview.residents.map(({ person, preferences }) => ({
      person,
      name: names.get(person) ?? person,
      choices: joinPreferences(chores, preferences),
    }));
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <details class="panel preferences-overview" @toggle="load">
    <summary class="rs-heading">Resident preferences</summary>
    <p v-if="loading" role="status">Loading…</p>
    <p v-else-if="failed" role="alert">Couldn't load preferences. Close and reopen to try again.</p>
    <p v-else-if="!rows[0]?.choices.length">This household has no chores yet.</p>
    <div v-else class="table-scroll">
      <table>
        <caption class="table-caption">Chore preferences by resident</caption>
        <thead>
          <tr>
            <th scope="col">Resident</th>
            <th v-for="choice in rows[0].choices" :key="choice.chore" scope="col">{{ choice.name }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.person">
            <th scope="row">{{ row.name }}</th>
            <td v-for="choice in row.choices" :key="choice.chore" :data-level="choice.level">{{ preferenceLabels[choice.level] }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </details>
</template>

<style scoped>
.preferences-overview { padding: 1rem 1.25rem; margin: 1rem 0; }
summary { cursor: pointer; font-size: 1.25rem; }
.table-scroll { overflow-x: auto; }
table { border-collapse: collapse; width: 100%; margin-top: .75rem; }
.table-caption { text-align: left; padding-bottom: .4rem; }
th, td { padding: .4rem .6rem; text-align: left; border-bottom: 1px solid var(--line); white-space: nowrap; }
td[data-level="PREFER"] { font-weight: 600; }
td[data-level="AVOID"] { font-style: italic; }
</style>
