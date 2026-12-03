<script setup lang="ts">
// Swap Task: opened from someone else's task. Pick which of your open tasks they get.
import { computed, onMounted, ref } from "vue";
import BackLink from "../../components/navigation/BackLink.vue";
import SwapPair from "../../components/swaps/SwapPair.vue";
import { formatDateTime, isOpen } from "../../components/resident/display.ts";
import { useNav } from "../../router/residentNavigation.ts";
import { getMyTasks, getPeople, requestSwap } from "../../api/resident.ts";
import { readWeek } from "../../api/weeklyCalendar.ts";
import { useSession } from "../../composables/useSession.ts";
import { startOfWeek } from "../schedule/weekLayout.ts";
import type { Person, Task, TaskSummary } from "../../types/resident.ts";

const props = defineProps<{ taskId: string; scheduledAt: string | null }>();
const nav = useNav();
const { household, me } = useSession();
const task = ref<TaskSummary>();
const mineOpen = ref<Task[]>([]);
const people = ref<Person[]>([]);
const pickedId = ref("");
const loading = ref(true);
const state = ref<"idle" | "sending" | "sent" | "error">("idle");
const problem = ref("");

onMounted(async () => {
  try {
    const from = props.scheduledAt ? new Date(props.scheduledAt) : startOfWeek(new Date());
    const until = new Date(+from);
    until.setDate(until.getDate() + 7);
    const [mine, folks, scheduled] = await Promise.all([getMyTasks(), getPeople(), readWeek(household.value, from, until)]);
    const wanted = scheduled.find(row => row.task === props.taskId);
    if (wanted?.interval && wanted.assignee && wanted.assignee !== me.value?.user &&
        !wanted.completedAt && wanted.status !== "COMPLETED" && wanted.status !== "COMPLETED_LATE") {
      task.value = {
        id: wanted.task, ownerId: wanted.assignee, title: wanted.chore?.name ?? "Chore",
        due: wanted.interval.end, status: "todo",
      };
    }
    people.value = folks;
    mineOpen.value = mine.filter((t) => isOpen(t.status)).sort((a, b) => a.due.localeCompare(b.due));
    pickedId.value = mineOpen.value[0]?.id ?? "";
  } catch {
    problem.value = "Couldn't load swap options. Go back and try again.";
  } finally {
    loading.value = false;
  }
});

const owner = computed(() => people.value.find((p) => p.id === task.value?.ownerId));
const picked = computed(() => mineOpen.value.find((t) => t.id === pickedId.value));

async function send() {
  if (!task.value || !picked.value || state.value === "sending") return;
  state.value = "sending";
  try {
    await requestSwap(task.value.id, picked.value.id);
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
    <p v-else-if="!task || !owner" class="rs-status-line rs-hand rs-error" role="alert">{{ problem || "This task is no longer available to swap." }}</p>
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
