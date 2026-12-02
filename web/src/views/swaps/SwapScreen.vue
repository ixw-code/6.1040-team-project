<script setup lang="ts">
// Swap Task: opened from someone else's task. Pick which of your open tasks they get.
import { computed, onMounted, ref } from "vue";
import BackLink from "../../components/navigation/BackLink.vue";
import SwapPair from "../../components/swaps/SwapPair.vue";
import { formatDateTime, isOpen } from "../../components/resident/display.ts";
import { useNav } from "../../router/residentNavigation.ts";
import { getMyTasks, getPeople, requestSwap } from "../../api/resident.ts";
import type { Person, Task, TaskSummary } from "../../types/resident.ts";

const props = defineProps<{ task: TaskSummary }>();
const nav = useNav();
const mineOpen = ref<Task[]>([]);
const people = ref<Person[]>([]);
const pickedId = ref("");
const loading = ref(true);
const state = ref<"idle" | "sending" | "sent" | "error">("idle");
const problem = ref("");

onMounted(async () => {
  try {
    const [mine, folks] = await Promise.all([getMyTasks(), getPeople()]);
    people.value = folks;
    mineOpen.value = mine.filter((t) => isOpen(t.status)).sort((a, b) => a.due.localeCompare(b.due));
    pickedId.value = mineOpen.value[0]?.id ?? "";
  } catch {
    problem.value = "Couldn't load swap options. Go back and try again.";
  } finally {
    loading.value = false;
  }
});

const owner = computed(() => people.value.find((p) => p.id === props.task.ownerId));
const picked = computed(() => mineOpen.value.find((t) => t.id === pickedId.value));

async function send() {
  if (!picked.value || state.value === "sending") return;
  state.value = "sending";
  try {
    await requestSwap(props.task.id, picked.value.id);
    state.value = "sent";
  } catch (error) {
    problem.value = error instanceof Error ? error.message : "Couldn't send. Try again.";
    state.value = "error";
  }
}
</script>

<template>
  <section class="rs-screen">
    <BackLink :label="owner ? `${owner.name}'s task` : undefined" />
    <h1 class="rs-title rs-heading">Swap Task</h1>

    <p v-if="loading" class="rs-status-line rs-hand">Loading…</p>
    <p v-else-if="!owner" class="rs-status-line rs-hand rs-error" role="alert">{{ problem || "The assignee is no longer available." }}</p>
    <p v-else-if="mineOpen.length === 0" class="rs-status-line rs-hand">You have no open tasks to swap.</p>
    <template v-else>
      <SwapPair v-if="picked" :get="task" :give="picked" :other-name="owner.name" :people="people" />

      <label class="pick">
        <span class="rs-heading rs-label">{{ owner.name }} Gets:</span>
        <select v-model="pickedId" class="rs-select rs-hand" :disabled="state === 'sent'">
          <option v-for="t in mineOpen" :key="t.id" :value="t.id">{{ t.title }} · {{ formatDateTime(t.due) }}</option>
        </select>
      </label>

      <button v-if="state !== 'sent'" type="button" class="rs-pill rs-pill--big rs-heading send" :disabled="state === 'sending'" @click="send">
        {{ state === "sending" ? "Sending…" : "Send Swap Request" }}
      </button>
      <p v-if="state === 'error'" role="alert" class="rs-hand rs-error rs-status-line">{{ problem }}</p>
      <div v-if="state === 'sent'" role="status" class="sent">
        <span class="rs-hand">Request sent to {{ owner.name }}</span>
        <button type="button" class="link rs-heading" @click="nav.switchTab('calendar')">Back to Calendar</button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.pick { display: flex; flex-direction: column; gap: 6px; max-width: 460px; }
.pick .rs-select { height: 48px; font-size: 20px; }
.send { max-width: 460px; }
.sent { max-width: 460px; display: flex; flex-direction: column; gap: 8px; padding: 14px 16px; background: var(--rs-tab); border: 2px solid var(--rs-ink); color: var(--rs-ink); font-size: 21px; }
.link { align-self: flex-start; min-height: 44px; padding: 0; border: 0; background: none; color: var(--rs-ink); font-size: 19px; text-decoration: underline; cursor: pointer; }
</style>
