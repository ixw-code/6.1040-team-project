<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { choreCatalog, type CatalogChore, type Category } from "../../api/choreCatalog.ts";
import { api } from "../../api/client.ts";
import type { ReviewStatus } from "../../api/completion.ts";
import { taskManagement, type ScheduledTask } from "../../api/taskManagement.ts";
import { autoAssignmentWindow, autoAssignWeek, readCalendarReviews, readWeek } from "../../api/weeklyCalendar.ts";
import { pinOffset } from "../../components/resident/display.ts";
import ScopeToggle from "../../components/ui/ScopeToggle.vue";
import ConfirmDialog from "../../components/ui/ConfirmDialog.vue";
import QuietAction from "../../components/ui/QuietAction.vue";
import StickyNote from "../../components/ui/StickyNote.vue";
import { useSession } from "../../composables/useSession.ts";
import { coversInterval, toLocalInput, type CalendarTimingSelection } from "../tasks/taskTiming.ts";
import { useNav } from "../../router/residentNavigation.ts";
import TaskDialog from "../tasks/TaskDialog.vue";
import WeeklyBoard from "./WeeklyBoard.vue";
import { calendarColor, calendarStatus, localDays, scopedTasks, startOfWeek } from "./weekLayout.ts";
import "../../assets/chore-workspace.css";

const props = defineProps<{ canManage: boolean }>();
const emit = defineEmits<{ selectionActive: [active: boolean] }>();
const nav = useNav();
const { household, me } = useSession();
const now = ref(new Date());
const week = ref(startOfWeek(now.value));
const days = computed(() => localDays(week.value));
const onlyMine = computed({
  get: () => nav.scope.value === "me",
  set: (mine) => nav.setScope(mine ? "me" : "everyone"),
});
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
const notice = ref<{
  message: string;
  warning?: boolean;
  assignment?: { unassigned: number; details: { id: string; label: string }[] };
}>();
const autoDialog = ref<HTMLDialogElement>();
const autoFrom = ref("");
const autoUntil = ref("");
const autoError = ref("");
const autoBusy = ref(false);
let autoVersion = 0;
const editor = ref<
  | { mode: "create"; initialChore?: string; initialTiming?: { interval: { start: string; end: string } | null; deadline: string | null } }
  | { mode: "edit" | "readonly"; task: ScheduledTask }
>();
const selectionMode = ref<"normal" | "task-create" | "task-edit-start" | "task-edit-end" | "task-edit-deadline">("normal");
const timingSelection = ref<(CalendarTimingSelection & { version: number })>();
const selectionField = ref<"start" | "end" | "deadline">();
const selectionChore = ref<string>();
const returnToCatalogAfterCancel = ref(false);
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
    assignmentLabel: task.assignee && task.source
      ? (task.source === "MANUAL" ? "Manual" as const : "Auto" as const)
      : undefined,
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
  ++autoVersion;
  autoBusy.value = false;
  autoDialog.value?.close();
  tasks.value = [];
  reviews.value = {};
  editor.value = undefined;
  dragProposal.value = undefined;
  notice.value = undefined;
  void loadMetadata();
  void refresh();
});
watch(selectionMode, (mode) => emit("selectionActive", mode !== "normal"));

watch(board, (element) => element?.scrollToNow(), { flush: "post" });

onMounted(() => {
  void loadMetadata();
  void refresh();
  window.addEventListener("keydown", onEscape);
  const intent = nav.taskSelection.value;
  if (intent && props.canManage) {
    selectionChore.value = intent.chore;
    returnToCatalogAfterCancel.value = true;
    selectionMode.value = "task-create";
    nav.clearTaskSelection();
  }
  timer = setInterval(() => {
    now.value = new Date();
  }, 15_000);
});
onBeforeUnmount(() => {
  emit("selectionActive", false);
  window.removeEventListener("keydown", onEscape);
  clearInterval(timer);
  ++refreshVersion;
  ++reviewVersion;
  ++metadataVersion;
  ++autoVersion;
});

function openAutoAssignment() {
  if (!props.canManage || !household.value || autoBusy.value) return;
  autoFrom.value = toLocalInput(days.value[0].toISOString()).slice(0, 10);
  autoUntil.value = toLocalInput(days.value[6].toISOString()).slice(0, 10);
  autoError.value = "";
  autoDialog.value?.showModal();
}

function closeAutoAssignment() {
  if (!autoBusy.value) autoDialog.value?.close();
}

function taskCount(count: number) {
  return `${count} ${count === 1 ? "task" : "tasks"}`;
}

async function submitAutoAssignment() {
  const home = household.value;
  if (!home || !props.canManage || autoBusy.value) return;
  autoError.value = "";
  let range: ReturnType<typeof autoAssignmentWindow>;
  try {
    range = autoAssignmentWindow(autoFrom.value, autoUntil.value);
  } catch (cause) {
    autoError.value = (cause as Error).message;
    return;
  }

  const { from, until } = range;
  const version = ++autoVersion;
  autoBusy.value = true;
  try {
    const { scheduled, unassigned } = await autoAssignWeek(home, from, until);
    if (version !== autoVersion) return;
    const refreshCalendar = refresh();
    let details: { id: string; label: string }[] = [];
    if (unassigned.length) {
      try {
        const rows = await readWeek(home, from, until);
        const byId = new Map(rows.map((row) => [row.task, row]));
        details = unassigned.flatMap(({ task }) => {
          const row = byId.get(task);
          if (!row?.interval) return [];
          const name = row.chore?.name ?? choresById.value.get(row.item)?.name ?? "Chore";
          return [{ id: task, label: `${name} — ${weekFormat.format(new Date(row.interval.start))}` }];
        });
      } catch {
        // The write succeeded. Keep the confirmed counts if the detail read fails.
      }
    }
    await refreshCalendar;
    if (version !== autoVersion) return;
    notice.value = {
      message: `${taskCount(scheduled.length)} assigned successfully.`,
      assignment: { unassigned: unassigned.length, details },
    };
    autoDialog.value?.close();
  } catch (cause) {
    if (version !== autoVersion) return;
    const reason = cause instanceof Error ? cause.message : "";
    autoError.value = reason ? `Could not confirm automatic assignment. ${reason}` : "Could not confirm automatic assignment. Try again.";
    void refresh();
  } finally {
    if (version === autoVersion) autoBusy.value = false;
  }
}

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
  if (selectionMode.value !== "normal") return;
  const task = tasks.value.find((row) => row.task === id);
  editor.value = task ? { mode: "readonly", task } : undefined;
}

function beginTaskSelection(chore?: string) {
  if (!props.canManage || !metaReady.value || !chores.value.length) return;
  selectionChore.value = chore;
  selectionField.value = undefined;
  selectionMode.value = "task-create";
}

function cancelSelection() {
  if (selectionField.value && editor.value?.mode === "edit") {
    selectionMode.value = "normal";
    selectionField.value = undefined;
    return;
  }
  selectionMode.value = "normal";
  selectionField.value = undefined;
  if (returnToCatalogAfterCancel.value && !editor.value) {
    returnToCatalogAfterCancel.value = false;
    nav.back();
    return;
  }
  if (editor.value?.mode === "create" && !editor.value.initialTiming) editor.value = undefined;
}

function requestTiming(field: "start" | "end" | "deadline") {
  if (!props.canManage || !editor.value || editor.value.mode === "readonly") return;
  selectionField.value = field;
  selectionMode.value = `task-edit-${field}`;
}

function acceptCalendarSelection(value: { kind: "deadline" | "time" | "interval"; start: string; end?: string }) {
  if (selectionMode.value === "task-create") {
    editor.value = {
      mode: "create",
      initialChore: selectionChore.value,
      initialTiming: value.kind === "interval" && value.end
        ? { interval: { start: value.start, end: value.end }, deadline: null }
        : { interval: null, deadline: value.start },
    };
    selectionMode.value = "normal";
    return;
  }
  if (selectionField.value && value.kind === "time") {
    timingSelection.value = { field: selectionField.value, kind: "time", value: value.start, version: (timingSelection.value?.version ?? 0) + 1 };
    selectionField.value = undefined;
    selectionMode.value = "normal";
  } else if (selectionField.value && value.kind === "interval" && value.end) {
    timingSelection.value = {
      field: selectionField.value === "deadline" ? "start" : selectionField.value,
      kind: "interval",
      start: value.start,
      end: value.end,
      version: (timingSelection.value?.version ?? 0) + 1,
    };
    selectionField.value = undefined;
    selectionMode.value = "normal";
  }
}

function onEscape(event: KeyboardEvent) {
  if (event.key === "Escape" && selectionMode.value !== "normal") cancelSelection();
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

function seriesStopped() {
  closeEditor();
  notice.value = { message: "Future occurrences stopped. Existing tasks remain on the calendar." };
  void refresh();
}

function changed() {
  notice.value = { message: "The task exists. Some changes still need attention.", warning: true };
  void refresh();
}

function submitProof(taskId: string) {
  closeEditor();
  nav.go({ name: "task", taskId });
}

function canSwap(task: ScheduledTask) {
  return Boolean(
    me.value && task.assignee && task.assignee !== me.value.user && task.interval &&
    !task.completedAt && task.status !== "COMPLETED" && task.status !== "COMPLETED_LATE",
  );
}

function requestSwap() {
  const current = editor.value;
  if (!current || current.mode === "create") return;
  const { task } = current;
  if (!canSwap(task) || !task.assignee || !task.interval) return;
  closeEditor();
  nav.go({ name: "swap", taskId: task.task }, { scheduledAt: task.interval.start });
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
      unavailable = !coversInterval(await taskManagement.availability(targetHousehold, task.assignee, interval), interval);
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
  let assignmentCleared = false;
  try {
    if (clearAssignee && task.assignee) {
      await taskManagement.assign(proposal.household, task.task, "");
      assignmentCleared = true;
    }
    await taskManagement.writeTiming(proposal.household, task.task, "interval", { interval, deadline: task.deadline });
    notice.value = { message: "Task rescheduled." };
  } catch (reason) {
    notice.value = { message: assignmentCleared ? `Assignment cleared, but the time did not change: ${reason instanceof Error ? reason.message : String(reason)}` : `Could not reschedule task: ${reason instanceof Error ? reason.message : String(reason)}`, warning: true };
  } finally {
    dragProposal.value = undefined;
    await refresh();
    await nextTick();
    if (scroll) board.value?.restoreScroll(scroll);
  }
}

watch(nav.current, (page) => {
  if (page.name === "calendar") void refresh();
});
</script>

<template>
  <section class="weekly-calendar" :class="{ 'selection-active': selectionMode !== 'normal' }" aria-label="Household weekly calendar">
    <div class="week-toolbar cw-pin-paper" :style="{ '--pin-offset': pinOffset('calendar-toolbar') }">
      <div class="week-navigation">
        <button type="button" aria-label="Previous week" @click="moveWeek(-1)">‹</button>
        <strong class="week-range" aria-live="polite">{{ weekFormat.formatRange(days[0], days[6]) }}</strong>
        <button type="button" @click="goToday">Today</button>
        <button type="button" aria-label="Next week" @click="moveWeek(1)">›</button>
      </div>
      <div class="week-controls">
        <StickyNote
          v-if="canManage"
          class="create-task-note"
          compact
          clickable
          color="#cfe7be"
          tilt="0.8deg"
          pin-key="calendar-auto-assign"
          :disabled="!household || autoBusy || selectionMode !== 'normal'"
          @open="openAutoAssignment"
        >
          Auto-assign
        </StickyNote>
        <StickyNote
          v-if="canManage"
          class="create-task-note"
          compact
          clickable
          color="#f5e79a"
          tilt="-0.8deg"
          pin-key="calendar-create-task"
          :disabled="!metaReady || !chores.length"
          @open="beginTaskSelection()"
        >
          + Create a task
        </StickyNote>
        <ScopeToggle v-model="onlyMine" what="tasks" personal-label="My Tasks" />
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
      <div class="notice-content" :tabindex="notice.assignment?.details.length ? 0 : undefined">
        <div>{{ notice.message }}</div>
        <template v-if="notice.assignment">
          <div>{{ taskCount(notice.assignment.unassigned) }} unassigned{{ notice.assignment.details.length ? ":" : "." }}</div>
          <ul v-if="notice.assignment.details.length">
            <li v-for="entry in notice.assignment.details" :key="entry.id">{{ entry.label }}</li>
          </ul>
          <div v-if="notice.assignment.details.length < notice.assignment.unassigned">Some task details could not be loaded.</div>
        </template>
      </div>
      <button type="button" aria-label="Dismiss notification" @click="notice = undefined">×</button>
    </div>
    <p v-if="metadataError" class="cw-error" role="alert">{{ metadataError }}</p>
    <p v-if="error" class="cw-error" role="alert">
      {{ error }} <button class="cw-green-action" type="button" @click="refresh">Retry</button>
    </p>
    <p v-if="!household" class="week-loading" role="status">Select a household to see its schedule.</p>
    <div v-if="selectionMode !== 'normal'" class="timing-selection-prompt cw-pin-paper" role="status">
      <strong>{{ selectionField === "deadline"
        ? "Click to set the deadline"
        : selectionField
          ? `Click to set the ${selectionField} time or drag to set the interval`
          : "Drag to select a time interval or click to set a deadline for your task" }}</strong>
      <QuietAction label="Cancel" @click="cancelSelection" />
    </div>
    <WeeklyBoard
      v-if="household"
      ref="board"
      :days="days"
      :now="now"
      :rows="visibleRows"
      :selection-mode="selectionMode"
      @select-time="acceptCalendarSelection"
      @open="openTask"
      @reschedule="requestReschedule"
    />
    <p v-if="dragError" class="cw-error" role="alert">{{ dragError }} <button type="button" @click="dragError = ''">Dismiss</button></p>
    <dialog
      v-if="canManage"
      ref="autoDialog"
      class="cw-dialog auto-assignment-dialog"
      aria-labelledby="auto-assignment-heading"
      @click.self="closeAutoAssignment"
      @cancel.prevent="closeAutoAssignment"
    >
      <form novalidate @submit.prevent="submitAutoAssignment">
        <header><h2 id="auto-assignment-heading">Auto-assign tasks</h2></header>
        <div class="cw-dialog-body">
          <p>Assign unassigned tasks with scheduled times using availability, chore preferences, and workload. Existing assignments are kept.</p>
          <div class="auto-assignment-dates">
            <label>From <input v-model="autoFrom" type="date" required :disabled="autoBusy" /></label>
            <label>Until <input v-model="autoUntil" type="date" required :disabled="autoBusy" /></label>
          </div>
          <p v-if="autoError" class="cw-error" role="alert">{{ autoError }}</p>
        </div>
        <footer>
          <QuietAction label="Cancel" :disabled="autoBusy" @click="closeAutoAssignment" />
          <button type="submit" class="cw-primary" :disabled="autoBusy">
            {{ autoBusy ? "Assigning…" : "Auto-assign" }}
          </button>
        </footer>
      </form>
    </dialog>
    <ConfirmDialog ref="confirmation" />
    <div v-if="dragProposal?.unavailable" class="drag-choice-backdrop" role="presentation" @click.self="dragProposal = undefined">
      <section class="drag-choice cw-dialog" role="alertdialog" aria-labelledby="availability-title" aria-modal="true">
        <header><h2 id="availability-title">Resident is unavailable</h2></header>
        <div class="cw-dialog-body">
          <p>{{ dragProposal.task.chore?.name ?? "Task" }}</p>
          <p>Original: {{ formatInterval(dragProposal.task.interval ?? dragProposal.interval) }}</p>
          <p>Proposed: {{ formatInterval(dragProposal.interval) }}</p>
          <p class="cw-error">Clear the assignment to move this task to an uncovered time.</p>
        </div>
        <footer>
          <QuietAction label="Cancel" @click="dragProposal = undefined" />
          <button type="button" class="cw-primary" @click="saveDragProposal(true)">Clear assignment and move</button>
        </footer>
      </section>
    </div>
    <p v-if="loading" class="week-loading" role="status">Loading schedule…</p>
    <TaskDialog
      v-if="editor"
      :key="editor.mode"
      :mode="editor.mode"
      :suspended="selectionMode !== 'normal'"
      :initial-chore="editor.mode === 'create' ? editor.initialChore : undefined"
      :initial-timing="editor.mode === 'create' ? editor.initialTiming : undefined"
      :timing-selection="timingSelection"
      :can-edit="editor.mode === 'readonly' && canEdit(editor.task)"
      :can-swap="editor.mode !== 'create' && canSwap(editor.task)"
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
      @select-timing="requestTiming"
      @series-stopped="seriesStopped"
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
.selection-active .week-legend,
.selection-active > .cw-notice,
.selection-active > .cw-error,
.selection-active > .week-loading,
.selection-active > .week-toolbar .week-controls {
  opacity: 0.35;
  filter: brightness(0.82);
  pointer-events: none;
}
.selection-active .week-toolbar .week-navigation {
  position: relative;
  z-index: 5;
}
.timing-selection-prompt {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin: 8px 0;
  padding: 10px 14px;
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
.auto-assignment-dialog {
  position: fixed;
  inset: 0;
  margin: auto;
  width: min(calc(100% - 28px), 440px);
  padding: 0;
}
.auto-assignment-dialog:not([open]) {
  display: none;
}
.auto-assignment-dialog::backdrop {
  background: rgb(29 23 16 / 55%);
}
.auto-assignment-dates {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.auto-assignment-dates label {
  display: grid;
  flex: 1 1 auto;
  gap: 4px;
}
.auto-assignment-dates input {
  padding: 6px;
  border: 1px solid #cbbda6;
  border-radius: 6px;
  background: #fffdf8;
  color: inherit;
}
.notice-content {
  min-width: 0;
  max-height: 10rem;
  overflow: auto;
  overflow-wrap: anywhere;
}
.notice-content ul {
  padding-left: 1.4em;
  list-style: disc;
}
.cw-notice button {
  align-self: flex-start;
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
