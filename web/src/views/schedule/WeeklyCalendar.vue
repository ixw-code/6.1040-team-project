<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { choreCatalog, type CatalogChore, type Category } from "../../api/choreCatalog.ts";
import { api } from "../../api/client.ts";
import type { ReviewStatus } from "../../api/completion.ts";
import { taskManagement, type ScheduledTask } from "../../api/taskManagement.ts";
import { readCalendarReviews, readWeek } from "../../api/weeklyCalendar.ts";
import { pinOffset } from "../../components/resident/display.ts";
import ScopeToggle from "../../components/ui/ScopeToggle.vue";
import ConfirmDialog from "../../components/ui/ConfirmDialog.vue";
import QuietAction from "../../components/ui/QuietAction.vue";
import StickyNote from "../../components/ui/StickyNote.vue";
import { useSession } from "../../composables/useSession.ts";
import { coversInterval } from "../tasks/taskTiming.ts";
import { calendarProofNav } from "../../router/residentNavigation.ts";
import TaskDialog from "../tasks/TaskDialog.vue";
import WeeklyBoard from "./WeeklyBoard.vue";
import { calendarColor, calendarStatus, localDays, scopedTasks, startOfWeek } from "./weekLayout.ts";
import "../../assets/chore-workspace.css";

const props = defineProps<{ canManage: boolean }>();
const { household, me } = useSession();
const now = ref(new Date());
const week = ref(startOfWeek(now.value));
const days = computed(() => localDays(week.value));
const onlyMine = ref(false);
const chores = ref<CatalogChore[]>([]);
const categories = ref<Category[]>([]);
const residents = ref<{ person: string; username: string | null }[]>([]);
const tasks = ref<ScheduledTask[]>([]);
const reviews = ref<Record<string, ReviewStatus>>({});
const board = ref<InstanceType<typeof WeeklyBoard>>();
const loading = ref(false);
const error = ref("");
const metadataError = ref("");
const metaReady = ref(false);
const notice = ref<{ message: string; warning?: boolean }>();
const editor = ref<{ mode: "create" } | { mode: "edit" | "readonly"; task: ScheduledTask }>();
const confirmation = ref<InstanceType<typeof ConfirmDialog>>();
const dragProposal = ref<{
  household: string;
  task: ScheduledTask;
  interval: { start: string; end: string };
  unavailable: boolean;
}>();
const dragError = ref("");
const weekFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });
let refreshVersion = 0;
let reviewVersion = 0;
let metadataVersion = 0;
let timer: ReturnType<typeof setInterval> | undefined;

const shown = computed(() => scopedTasks(tasks.value, onlyMine.value, me.value?.user));
const choresById = computed(() => new Map(chores.value.map((chore) => [chore.chore, chore])));
const people = computed(
  () => new Map(residents.value.map(({ person, username }) => [person, username || person])),
);
const visibleRows = computed(() =>
  shown.value.map((task) => ({
    id: task.task,
    name: task.chore?.name ?? choresById.value.get(task.item)?.name ?? "Chore",
    assigneeName: task.assignee ? (people.value.get(task.assignee) ?? task.assignee) : "Unassigned",
    interval: task.interval,
    deadline: task.deadline,
    color: calendarColor(onlyMine.value ? task.category : task.assignee),
    state: calendarStatus(task.status, reviews.value[task.task]),
    editable: canEdit(task) && Boolean(task.interval),
  })),
);

const legend = computed(() => {
  if (!onlyMine.value) {
    const entries = Array.from(people.value, ([id, label]) => ({ id, label, color: calendarColor(id) }));
    if (shown.value.some(({ assignee }) => !assignee)) {
      entries.push({ id: "", label: "Unassigned", color: calendarColor(null) });
    }
    return entries;
  }
  const labels = new Map(categories.value.map(({ category, name }) => [category, name]));
  for (const task of shown.value) {
    if (!labels.has(task.category)) labels.set(task.category, task.categoryName ?? "Former category");
  }
  return Array.from(labels, ([id, label]) => ({ id, label, color: calendarColor(id) }));
});

async function loadMetadata() {
  const version = ++metadataVersion;
  const home = household.value;
  metaReady.value = false;
  metadataError.value = "";
  chores.value = [];
  categories.value = [];
  residents.value = [];
  if (!home) return;
  const [choreRows, categoryRows, peopleRows] = await Promise.allSettled([
    choreCatalog.list(home),
    choreCatalog.categories(home),
    api.households.residents({ household: home }),
  ]);
  if (version !== metadataVersion) return;
  if (choreRows.status === "fulfilled") chores.value = choreRows.value;
  if (categoryRows.status === "fulfilled") categories.value = categoryRows.value;
  if (peopleRows.status === "fulfilled" && !("error" in peopleRows.value))
    residents.value = peopleRows.value.residents;
  else {
    metadataError.value = "Could not load household residents.";
    return;
  }
  metaReady.value = choreRows.status === "fulfilled" && categoryRows.status === "fulfilled";
  if (!metaReady.value) metadataError.value = "Could not load the chore catalog.";
}

async function refresh() {
  const version = ++refreshVersion;
  ++reviewVersion;
  const home = household.value;
  const [from, until] = [days.value[0], days.value[7]];
  if (!home) {
    loading.value = false;
    error.value = "";
    tasks.value = [];
    reviews.value = {};
    return;
  }
  loading.value = true;
  error.value = "";
  try {
    const rows = await readWeek(home, from, until);
    if (version !== refreshVersion) return;
    reviews.value = {};
    tasks.value = rows;
  } catch {
    if (version === refreshVersion) error.value = "Could not load the schedule. Try again.";
  } finally {
    if (version === refreshVersion) loading.value = false;
  }
}

watch([shown, () => props.canManage], ([rows]) => {
  const version = ++reviewVersion;
  if (!household.value || !me.value || !rows.length) return;
  void readCalendarReviews(
    household.value,
    rows,
    me.value.user,
    props.canManage,
    () => version !== reviewVersion,
    (task, status) => {
      reviews.value[task] = status;
    },
  );
});

watch(household, () => {
  tasks.value = [];
  reviews.value = {};
  editor.value = undefined;
  dragProposal.value = undefined;
  notice.value = undefined;
  void loadMetadata();
  void refresh();
});

watch(board, (element) => element?.scrollToNow(), { flush: "post" });

onMounted(() => {
  void loadMetadata();
  void refresh();
  timer = setInterval(() => {
    now.value = new Date();
  }, 15_000);
});
onBeforeUnmount(() => {
  clearInterval(timer);
  ++refreshVersion;
  ++reviewVersion;
  ++metadataVersion;
});

function moveWeek(offset: number) {
  const date = new Date(week.value);
  date.setDate(date.getDate() + 7 * offset);
  week.value = date;
  tasks.value = [];
  reviews.value = {};
  void refresh();
  void nextTick(() => {
    if (+week.value === +startOfWeek(now.value)) board.value?.scrollToNow();
    else board.value?.scrollToTop();
  });
}

function goToday() {
  now.value = new Date();
  if (+week.value !== +startOfWeek(now.value)) {
    week.value = startOfWeek(now.value);
    tasks.value = [];
    reviews.value = {};
    void refresh();
  }
  void nextTick(() => board.value?.scrollToNow());
}

function openTask(id: string) {
  const task = tasks.value.find((row) => row.task === id);
  editor.value = task ? { mode: "readonly", task } : undefined;
}

function canEdit(task: ScheduledTask) {
  return (
    props.canManage &&
    !task.completedAt &&
    task.status !== "COMPLETED" &&
    task.status !== "COMPLETED_LATE" &&
    reviews.value[task.task] !== "APPROVED"
  );
}

function editTask() {
  const current = editor.value;
  if (!current || current.mode !== "readonly") return;
  const task = tasks.value.find((row) => row.task === current.task.task);
  if (task && canEdit(task)) editor.value = { mode: "edit", task };
}

function cancelEditor() {
  if (editor.value?.mode === "edit") openTask(editor.value.task.task);
  else closeEditor();
}

function closeEditor() {
  editor.value = undefined;
}

function saved() {
  const message = editor.value?.mode === "create" ? "Task created." : "Task saved.";
  closeEditor();
  notice.value = { message };
  void refresh();
}

function removed() {
  closeEditor();
  notice.value = { message: "Task deleted.", warning: true };
  void refresh();
}

function changed() {
  notice.value = { message: "The task exists. Some changes still need attention.", warning: true };
  void refresh();
}

function submitProof(taskId: string) {
  closeEditor();
  calendarProofNav.go({ name: "task", taskId });
}

function canSwap(task: ScheduledTask) {
  return Boolean(
    me.value && task.assignee && task.assignee !== me.value.user && task.interval &&
    !task.completedAt && task.status !== "COMPLETED" && task.status !== "COMPLETED_LATE",
  );
}

function requestSwap() {
  const current = editor.value;
  if (current?.mode !== "readonly") return;
  const { task } = current;
  if (!canSwap(task) || !task.assignee || !task.interval) return;
  closeEditor();
  calendarProofNav.go({
    name: "swap",
    task: {
      id: task.task,
      ownerId: task.assignee,
      title: task.chore?.name ?? choresById.value.get(task.item)?.name ?? "Chore",
      due: task.interval.end,
      status: "todo",
    },
  });
}

function formatInterval(interval: { start: string; end: string }) {
  const format = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return `${format.format(new Date(interval.start))} – ${format.format(new Date(interval.end))}`;
}

async function requestReschedule(id: string, interval: { start: string; end: string }) {
  const targetHousehold = household.value;
  const task = tasks.value.find((row) => row.task === id);
  if (!targetHousehold || !task?.interval || !canEdit(task) || !props.canManage) return;
  if (Date.parse(interval.end) <= Date.parse(interval.start)) return;
  if (Date.parse(interval.start) === Date.parse(task.interval.start) && Date.parse(interval.end) === Date.parse(task.interval.end)) return;
  let unavailable = false;
  if (task.assignee) {
    try {
      unavailable = !coversInterval(await taskManagement.availability(targetHousehold, task.assignee), interval);
    } catch {
      dragError.value = "Could not check assignee availability.";
      return;
    }
  }
  if (household.value !== targetHousehold || !tasks.value.some((row) => row.task === id)) return;
  dragProposal.value = { household: targetHousehold, task, interval, unavailable };
  if (unavailable) {
    return;
  }
  const choice = await confirmation.value?.ask({
      title: "Reschedule task?",
      message: `${task.chore?.name ?? "Task"}\nOriginal: ${formatInterval(task.interval)}\nProposed: ${formatInterval(interval)}`,
      action: "Save time",
    });
  if (!choice) { dragProposal.value = undefined; return; }
  await saveDragProposal();
}

async function saveDragProposal(clearAssignee = false) {
  const proposal = dragProposal.value;
  if (!proposal) return;
  const scroll = board.value?.scrollPosition();
  const { task, interval } = proposal;
  let timingSaved = false;
  try {
    await taskManagement.writeTiming(proposal.household, task.task, "interval", { interval, deadline: task.deadline });
    timingSaved = true;
    if (clearAssignee && task.assignee) await taskManagement.assign(proposal.household, task.task, "");
    notice.value = { message: "Task rescheduled." };
  } catch (reason) {
    notice.value = { message: timingSaved ? `Time changed, but assignment clearing failed: ${reason instanceof Error ? reason.message : String(reason)}` : `Could not reschedule task: ${reason instanceof Error ? reason.message : String(reason)}`, warning: true };
  } finally {
    dragProposal.value = undefined;
    await refresh();
    await nextTick();
    if (scroll) board.value?.restoreScroll(scroll);
  }
}

watch(calendarProofNav.isTabScreen, (atCalendar) => {
  if (atCalendar) void refresh();
});
</script>

<template>
  <section class="weekly-calendar" aria-label="Household weekly calendar">
    <div class="week-toolbar cw-pin-paper" :style="{ '--pin-offset': pinOffset('calendar-toolbar') }">
      <div class="week-navigation">
        <button type="button" aria-label="Previous week" @click="moveWeek(-1)">‹</button>
        <strong class="week-range" aria-live="polite">{{ weekFormat.formatRange(days[0], days[6]) }}</strong>
        <button type="button" @click="goToday">Today</button>
        <button type="button" aria-label="Next week" @click="moveWeek(1)">›</button>
      </div>
      <div class="week-controls">
        <ScopeToggle v-model="onlyMine" what="tasks" personal-label="My Tasks" />
        <StickyNote
          v-if="canManage"
          class="create-task-note"
          compact
          clickable
          color="#f5e79a"
          tilt="-0.8deg"
          pin-key="calendar-create-task"
          :disabled="!metaReady || !chores.length"
          @open="editor = { mode: 'create' }"
        >
          + Create Task
        </StickyNote>
      </div>
    </div>
    <div class="week-legend">
      <strong>{{ onlyMine ? "Categories" : "People" }}</strong>
      <ul :aria-label="onlyMine ? 'Category colors' : 'Resident colors'">
        <li v-for="entry in legend" :key="entry.id">
          <span :style="{ background: entry.color }" aria-hidden="true"></span>{{ entry.label }}
        </li>
      </ul>
    </div>
    <div v-if="notice" class="cw-notice" :class="{ 'cw-notice-deleted': notice.warning }" role="status">
      <span>{{ notice.message }}</span>
      <button type="button" aria-label="Dismiss notification" @click="notice = undefined">×</button>
    </div>
    <p v-if="metadataError" class="cw-error" role="alert">{{ metadataError }}</p>
    <p v-if="error" class="cw-error" role="alert">
      {{ error }} <button class="cw-green-action" type="button" @click="refresh">Retry</button>
    </p>
    <p v-if="!household" class="week-loading" role="status">Select a household to see its schedule.</p>
    <WeeklyBoard v-else ref="board" :days="days" :now="now" :rows="visibleRows" @open="openTask" @reschedule="requestReschedule" />
    <p v-if="dragError" class="cw-error" role="alert">{{ dragError }} <button type="button" @click="dragError = ''">Dismiss</button></p>
    <ConfirmDialog ref="confirmation" />
    <div v-if="dragProposal?.unavailable" class="drag-choice-backdrop" role="presentation" @click.self="dragProposal = undefined">
      <section class="drag-choice cw-dialog" role="alertdialog" aria-labelledby="availability-title" aria-modal="true">
        <header><h2 id="availability-title">Resident may be unavailable</h2></header>
        <div class="cw-dialog-body">
          <p>{{ dragProposal.task.chore?.name ?? "Task" }}</p>
          <p>Original: {{ formatInterval(dragProposal.task.interval ?? dragProposal.interval) }}</p>
          <p>Proposed: {{ formatInterval(dragProposal.interval) }}</p>
          <p class="cw-error">Availability does not cover this time. Choose how to continue.</p>
        </div>
        <footer>
          <QuietAction label="Cancel" @click="dragProposal = undefined" />
          <button type="button" class="cw-green-action" @click="saveDragProposal(true)">Clear assignment</button>
          <button type="button" class="cw-primary" @click="saveDragProposal()">Keep assignee</button>
        </footer>
      </section>
    </div>
    <p v-if="loading" class="week-loading" role="status">Loading schedule…</p>
    <TaskDialog
      v-if="editor"
      :key="editor.mode"
      :mode="editor.mode"
      :can-edit="editor.mode === 'readonly' && canEdit(editor.task)"
      :can-swap="editor.mode === 'readonly' && canSwap(editor.task)"
      :task="'task' in editor ? editor.task : undefined"
      :household="household"
      :chores="chores"
      :categories="categories"
      :people="residents"
      @close="closeEditor"
      @cancel="cancelEditor"
      @edit="editTask"
      @saved="saved"
      @removed="removed"
      @changed="changed"
      @submit-proof="submitProof"
      @request-swap="requestSwap"
    />
  </section>
</template>

<style scoped>
.weekly-calendar {
  --rs-ink: #1f1a14;
  --rs-tab: #fffaf0;
  min-width: 0;
  margin-top: 20px;
}
.week-toolbar,
.week-navigation,
.week-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.week-toolbar {
  justify-content: space-between;
  --paper-angle: -0.2deg;
  padding: 10px;
}
.week-controls .create-task-note {
  --rs-pin: #c8402f;
  min-height: 2.75rem;
  padding-block: .7rem .45rem;
}
.drag-choice-backdrop {
  position: fixed;
  z-index: 5000;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 14px;
  background: rgb(29 23 16 / 55%);
}
.drag-choice { width: min(100%, 440px); }
.drag-choice :deep(footer) { gap: 18px; }
.week-range {
  display: grid;
  place-items: center;
  width: 15rem;
  min-height: 38px;
  text-align: center;
  line-height: 1.15;
}
@media (max-width: 540px) {
  .week-range {
    width: 9.75rem;
    font-size: 0.88rem;
  }
}
@media (max-width: 360px) {
  .week-range {
    width: 7.5rem;
  }
}
.week-navigation button {
  min-height: 38px;
  padding: 4px 12px;
  border: 1px solid var(--line);
  border-radius: 20px;
  background: var(--paper-field);
  color: var(--ink);
  font-weight: 700;
}
.week-navigation button:hover {
  background: var(--paper-wash);
}
.week-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin: 8px 0;
  padding: 5px 8px;
  background: #fff4df;
}
.week-legend ul {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
}
.week-legend li {
  display: flex;
  align-items: center;
  gap: 5px;
}
.week-legend li span {
  width: 12px;
  height: 12px;
  border: 1px solid #795e44;
}
.week-loading {
  background: #fff4df;
  padding: 5px 8px;
}
</style>
