<script setup lang="ts">
import ConfirmDialog from "../../components/ui/ConfirmDialog.vue";
import { computed, nextTick, onMounted, ref, shallowRef, watch } from "vue";
import { api } from "../../api/client.ts";
import { readCompletion } from "../../api/completion.ts";
import { createScheduledTask, taskManagement, type ScheduledTask } from "../../api/taskManagement.ts";
import StickyNote from "../../components/ui/StickyNote.vue";
import QuietAction from "../../components/ui/QuietAction.vue";
import WeeklyScheduleFields from "../../components/ui/WeeklyScheduleFields.vue";
import TrashIcon from "../../components/ui/TrashIcon.vue";
import { useSession } from "../../composables/useSession.ts";
import type { CatalogChore, Category } from "../../api/choreCatalog.ts";
import ChoreDetails from "../chores/ChoreDetails.vue";
import {
  assignmentWarning,
  canSubmitTaskPhoto,
  confirmDiscard,
  coversInterval,
  planTaskEdit,
  readTaskTiming,
  toLocalInput,
  taskSeriesTemplate,
  taskSeriesIntervals,
  applyTaskTimingSelection,
  updateRecurrenceDatesForTiming,
  taskTimingError,
  type TaskTiming,
  type CalendarTimingSelection,
} from "./taskTiming.ts";
import "../../assets/chore-workspace.css";

const props = defineProps<{
  mode: "create" | "edit" | "readonly";
  household: string;
  canEdit?: boolean;
  canSwap?: boolean;
  chores: CatalogChore[];
  categories: Category[];
  initialChore?: string;
  initialTiming?: TaskTiming;
  suspended?: boolean;
  timingSelection?: CalendarTimingSelection & { version: number };
  task?: ScheduledTask;
  people?: { person: string; username: string | null }[];
}>();

const emit = defineEmits<{
  close: [];
  cancel: [];
  edit: [];
  saved: [id: string];
  removed: [id: string];
  changed: [id: string];
  submitProof: [id: string];
  requestSwap: [];
  selectTiming: [field: "start" | "end" | "deadline"];
  seriesStopped: [id: string];
}>();

const { me } = useSession();
const taskId = ref(props.task?.task ?? "");
const chore = ref(props.task?.item ?? props.initialChore ?? "");
const savedTiming = ref<TaskTiming>({ interval: props.task?.interval ?? null, deadline: props.task?.deadline ?? null });
const savedAssignee = ref(props.task?.assignee ?? "");
const start = ref(toLocalInput(savedTiming.value.interval?.start ?? props.initialTiming?.interval?.start));
const end = ref(toLocalInput(savedTiming.value.interval?.end ?? props.initialTiming?.interval?.end));
const deadline = ref(toLocalInput(savedTiming.value.deadline ?? props.initialTiming?.deadline));
const person = ref(savedAssignee.value);
const people = ref(props.people ?? []);
const busy = ref(false);
const confirmation = ref<InstanceType<typeof ConfirmDialog>>();
const deleteDialog = ref<HTMLDialogElement>();
const deleteScope = ref<"OCCURRENCE" | "FOLLOWING" | "ALL">("OCCURRENCE");
const error = ref("");
const partial = ref("");
const completion = shallowRef<Awaited<ReturnType<typeof readCompletion>>>();
const dialog = ref<HTMLElement>();
const scheduleOnce = ref(!props.task?.seriesDetails || props.task.seriesDetails.firstDate === props.task.seriesDetails.throughDate);
const recurrenceStart = ref(props.task?.seriesDetails?.firstDate ?? localDateFrom(props.initialTiming?.interval?.start ?? props.initialTiming?.deadline ?? new Date().toISOString()));
const recurrenceEnd = ref(props.task?.seriesDetails?.throughDate ?? recurrenceStart.value);
const seriesEditScope = ref<"occurrence" | "series">("occurrence");
const seriesAssignee = ref(props.task?.seriesDetails?.defaultAssignee ?? "");
const selectedAssignee = computed({
  get: () => taskId.value && props.task?.seriesDetails && seriesEditScope.value === "series" ? seriesAssignee.value : person.value,
  set: (value: string) => {
    if (taskId.value && props.task?.seriesDetails && seriesEditScope.value === "series") seriesAssignee.value = value;
    else person.value = value;
  },
});

function localDateFrom(value: string) {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

watch(() => props.timingSelection, async (selection) => {
  if (!selection) return;
  const previous = { start: start.value, end: end.value, deadline: deadline.value };
  const next = applyTaskTimingSelection(previous, selection);
  start.value = next.start;
  end.value = next.end;
  deadline.value = next.deadline;
  const field = selection.kind === "interval" ? "start" : selection.field;
  const dates = updateRecurrenceDatesForTiming(previous, next, field, recurrenceStart.value, recurrenceEnd.value);
  recurrenceStart.value = dates.firstDate;
  recurrenceEnd.value = dates.throughDate;
  await nextTick();
  if (!props.suspended) dialog.value?.focus();
});
watch(() => props.suspended, async (suspended) => {
  if (!suspended) {
    await nextTick();
    dialog.value?.focus();
  }
});

const readOnly = computed(
  () =>
    props.mode === "readonly" ||
    Boolean(props.task?.completedAt) ||
    props.task?.status === "COMPLETED" ||
    props.task?.status === "COMPLETED_LATE",
);
const currentChore = computed(() => props.chores.find((item) => item.chore === chore.value));
const categoryName = computed(
  () =>
    props.categories.find((item) => item.category === currentChore.value?.category)?.name ?? "Uncategorized",
);
const choreName = computed(() => currentChore.value?.name ?? props.task?.chore?.name ?? "Chore");
const editableTiming = computed(() => {
  try {
    return readTaskTiming(start.value, end.value, deadline.value, savedTiming.value);
  } catch {
    return null;
  }
});
const timingValidation = computed(() => taskTimingError(start.value, end.value, deadline.value));
const validationError = computed(() => {
  if (!taskId.value && !readOnly.value && !chore.value) return "Please choose a chore.";
  if (timingValidation.value) return timingValidation.value;
  const editingSeries = Boolean(taskId.value && props.task?.seriesDetails && seriesEditScope.value === "series");
  if ((!taskId.value && !scheduleOnce.value) || editingSeries) {
    if (!validDateInput(recurrenceStart.value) || !validDateInput(recurrenceEnd.value) || recurrenceEnd.value < recurrenceStart.value) {
      return "Please choose a valid weekly schedule date range.";
    }
  }
  return "";
});
const availabilityWarning = ref("");
watch(
  [
    () => props.household,
    readOnly,
    selectedAssignee,
    () => editableTiming.value?.interval?.start,
    () => editableTiming.value?.interval?.end,
    scheduleOnce,
    seriesEditScope,
    recurrenceStart,
    recurrenceEnd,
  ],
  async ([household, readonly, assignee, start, end], _, onCleanup) => {
    availabilityWarning.value = "";
    if (readonly || !assignee || !start || !end) return;

    let current = true;
    onCleanup(() => {
      current = false;
    });
    try {
      const timing = editableTiming.value;
      if (timing && current) {
        const warning = await assignmentCoverageWarning(household, assignee, timing);
        if (current) availabilityWarning.value = warning;
      }
    } catch {
      if (current) availabilityWarning.value = "Could not check this person's availability.";
    }
  },
  { immediate: true },
);
async function assignmentCoverageWarning(household: string, assignee: string, timing: TaskTiming) {
  if (!timing.interval) return "";
  const editingSeries = Boolean(taskId.value && props.task?.seriesDetails && seriesEditScope.value === "series");
  const recurring = (!taskId.value || editingSeries) && !scheduleOnce.value;
  const intervals = recurring
    ? taskSeriesIntervals(timing, recurrenceStart.value, recurrenceEnd.value, Intl.DateTimeFormat().resolvedOptions().timeZone)
    : [timing.interval];
  const first = intervals[0];
  const last = intervals.at(-1);
  if (!first || !last) return "";
  const windows = await taskManagement.availability(household, assignee, { start: first.start, end: last.end });
  if (intervals.every((interval) => coversInterval(windows, interval))) return "";
  return intervals.length > 1
    ? "Person's availability does not cover every weekly occurrence."
    : "Person's availability for this task's timeslot is not found.";
}

const dirty = computed(
  () => Boolean(
    !readOnly.value &&
    ((!taskId.value && chore.value !== (props.initialChore ?? "")) ||
      start.value !== toLocalInput(savedTiming.value.interval?.start) ||
      end.value !== toLocalInput(savedTiming.value.interval?.end) ||
      deadline.value !== toLocalInput(savedTiming.value.deadline) ||
      person.value !== savedAssignee.value ||
      (props.task?.seriesDetails && seriesEditScope.value === "series" && (
        recurrenceStart.value !== props.task.seriesDetails.firstDate ||
        recurrenceEnd.value !== props.task.seriesDetails.throughDate ||
        seriesAssignee.value !== (props.task.seriesDetails.defaultAssignee ?? "")
      ))),
  ),
);
const eligibleForPhoto = computed(() =>
  Boolean(
    completion.value && me.value && canSubmitTaskPhoto(completion.value, props.household, me.value.user),
  ),
);

async function loadCompletion() {
  if (!props.task || !me.value || props.task.assignee !== me.value.user) return;
  try {
    completion.value = await readCompletion(props.task.task);
  } catch (reason) {
    error.value = `Could not check photo submission access: ${message(reason)}`;
  }
}

onMounted(async () => {
  dialog.value?.focus();
  if (!props.people) {
    try {
      const result = await api.households.residents({ household: props.household });
      if ("error" in result) throw new Error(result.error);
      people.value = result.residents;
    } catch (reason) {
      error.value = `Could not load household residents: ${message(reason)}`;
    }
  }
  await loadCompletion();
});

function message(reason: unknown) {
  return reason instanceof Error ? reason.message : String(reason);
}

async function dismiss(destination: "close" | "cancel" | "swap") {
  if (
    busy.value ||
    !(await confirmDiscard(dirty.value, async (message) =>
      Boolean(
        await confirmation.value?.ask({
          title: "Discard changes?",
          message,
          action: "Discard",
          destructive: true,
        }),
      ),
    ))
  )
    return;
  if (destination === "swap") emit("requestSwap");
  else if (destination === "cancel") emit("cancel");
  else emit("close");
}

async function save() {
  if (busy.value || readOnly.value || validationError.value) return;
  busy.value = true;
  error.value = "";
  let wrote = false;
  let step = "save";
  try {
    const timing = readTaskTiming(start.value, end.value, deadline.value, savedTiming.value);
    let requested = taskId.value && props.task?.seriesDetails && seriesEditScope.value === "series"
      ? seriesAssignee.value
      : person.value;
    const previousAssignee = savedAssignee.value;
    const invalidated = Boolean(previousAssignee && !timing.interval);
    if (invalidated) requested = "";
    const intervalChanged = timing.interval?.start !== savedTiming.value.interval?.start
      || timing.interval?.end !== savedTiming.value.interval?.end;
    const editingSeries = Boolean(taskId.value && props.task?.seriesDetails && seriesEditScope.value === "series");
    if (requested && (!taskId.value || intervalChanged || editingSeries || requested !== previousAssignee)) {
      step = "check assignee availability";
      const coverageWarning = await assignmentCoverageWarning(props.household, requested, timing);
      if (coverageWarning) {
        availabilityWarning.value = coverageWarning;
        error.value = "Choose an available resident or leave the task unassigned.";
        return;
      }
    }
    const warning = taskId.value && props.task?.seriesDetails && seriesEditScope.value === "series"
      ? requested !== (props.task.seriesDetails.defaultAssignee ?? "")
        ? "Change the default assignee for future weekly occurrences? Existing task assignments will stay unchanged."
        : ""
      : assignmentWarning(previousAssignee, requested, invalidated);
    if (
      warning &&
      !(await confirmation.value?.ask({ title: "Change assignment?", message: warning, action: "Continue" }))
    )
      return;
    if (!(taskId.value && props.task?.seriesDetails && seriesEditScope.value === "series")) person.value = requested;

    if (taskId.value && props.task?.seriesDetails && seriesEditScope.value === "series") {
      if (!(await confirmation.value?.ask({
        title: "Update task series?",
        message: "This updates timing for all incomplete occurrences and future occurrences. Existing assignments and completed tasks stay unchanged.",
        action: "Update series",
      }))) return;
      const template = taskSeriesTemplate(timing, recurrenceStart.value, recurrenceEnd.value);
      await taskManagement.updateSeries({
        household: props.household,
        rule: props.task.seriesDetails.rule!,
        chore: chore.value,
        firstDate: template.firstDate,
        throughDate: template.throughDate,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        interval: template.interval ?? null,
        deadline: template.deadline ?? null,
        defaultAssignee: requested || null,
      });
      emit("saved", taskId.value);
      return;
    }

    if (!taskId.value) {
      const result: { task: string; assignmentError?: string } = scheduleOnce.value
        ? await createScheduledTask({ household: props.household, chore: chore.value, ...timing }, requested)
        : await createTaskSeries(timing, requested);
      taskId.value = result.task;
      savedTiming.value = timing;
      if (result.assignmentError) {
        deadline.value = toLocalInput(savedTiming.value.deadline);
        partial.value = `Task created without an assignment. Assignment failed (${result.assignmentError}). Choose a resident and retry, or close this dialog.`;
        emit("changed", result.task);
        return;
      }
      emit("saved", result.task);
      return;
    }

    if (previousAssignee && (!requested || (intervalChanged && requested !== previousAssignee))) {
      step = "clear the assignment";
      await taskManagement.assign(props.household, taskId.value, "");
      savedAssignee.value = "";
      wrote = true;
    }
    const fields = planTaskEdit(savedTiming.value, timing);
    for (const [index, field] of fields.entries()) {
      step = `update the ${field}`;
      const target =
        fields.length === 3 && index === 0 ? { ...timing, deadline: timing.interval!.end } : timing;
      await taskManagement.writeTiming(props.household, taskId.value, field, target);
      if (field === "deadline") savedTiming.value.deadline = target.deadline;
      else savedTiming.value.interval = target.interval;
      wrote = true;
    }
    if (requested !== savedAssignee.value) {
      step = "update the assignment";
      await taskManagement.assign(props.household, taskId.value, requested);
      savedAssignee.value = requested;
    }
    emit("saved", taskId.value);
  } catch (reason) {
    if (wrote) {
      partial.value = "Some changes were saved. Review the remaining changes before you retry.";
      emit("changed", taskId.value);
    }
    error.value = `Could not ${step}: ${message(reason)}`;
  } finally {
    busy.value = false;
  }
}

async function createTaskSeries(timing: TaskTiming, defaultAssignee: string) {
  if (!currentChore.value) throw new Error("Choose a chore.");
  const template = taskSeriesTemplate(timing, recurrenceStart.value, recurrenceEnd.value);
  const result = await taskManagement.createSeries({
    household: props.household,
    chore: chore.value,
    ...template,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    interval: template.interval ?? null,
    deadline: template.deadline ?? null,
    defaultAssignee: defaultAssignee || null,
  });
  return { task: result.task };
}

function requestTimingSelection(field: "start" | "end" | "deadline") {
  if (busy.value || readOnly.value) return;
  emit("selectTiming", field);
}

function validDateInput(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}

function clearTiming(field: "start" | "end" | "deadline") {
  if (busy.value || readOnly.value) return;
  if (field === "start") start.value = "";
  else if (field === "end") end.value = "";
  else deadline.value = "";
}

watch(scheduleOnce, (once, wasOnce) => {
  if (once && !wasOnce) recurrenceEnd.value = recurrenceStart.value;
});

async function remove() {
  if (busy.value || readOnly.value || !taskId.value) return;
  if (props.task?.seriesDetails) {
    deleteScope.value = "OCCURRENCE";
    deleteDialog.value?.showModal();
    return;
  }
  if (!(await confirmation.value?.ask({
    title: "Delete task?",
    message: "Delete this task from the schedule?",
    action: "Delete",
    destructive: true,
  }))) return;
  await performDelete();
}

function cancelDelete() {
  deleteDialog.value?.close();
}

async function confirmDelete() {
  cancelDelete();
  await performDelete();
}

async function performDelete() {
  if (busy.value || readOnly.value || !taskId.value) return;
  busy.value = true;
  error.value = "";
  try {
    const series = props.task?.seriesDetails;
    if (series && deleteScope.value !== "OCCURRENCE") {
      await taskManagement.deleteSeriesOccurrences(
        props.household,
        series.rule!,
        deleteScope.value,
        deleteScope.value === "FOLLOWING" ? series.occurrenceDate : undefined,
      );
    } else {
      await taskManagement.remove(props.household, taskId.value);
    }
    emit("removed", taskId.value);
  } catch (reason) {
    error.value = `Could not delete the task: ${message(reason)}`;
  } finally {
    busy.value = false;
  }
}

async function stopSeries() {
  const series = props.task?.seriesDetails;
  if (!taskId.value || !series || busy.value) return;
  const confirmed = await confirmation.value?.ask({
    title: "Stop this task series?",
    message: "No new occurrences will be generated. Existing tasks, including this one, will remain on the calendar.",
    action: "Stop series",
    destructive: true,
  });
  if (!confirmed) return;
  busy.value = true;
  error.value = "";
  try {
    await taskManagement.stopSeries(props.household, series.rule!);
    emit("seriesStopped", taskId.value);
  } catch (reason) {
    error.value = `Could not stop the series: ${message(reason)}`;
  } finally {
    busy.value = false;
  }
}

function displayTime(value?: string | null) {
  return value ? new Date(value).toLocaleString() : "None";
}

function timingLabel(value: string) {
  if (!value) return "Choose on calendar";
  const date = new Date(value);
  return Number.isFinite(+date)
    ? new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date)
    : "Choose on calendar";
}


</script>

<template>
  <div v-if="!suspended" class="cw-overlay" @click.self="dismiss('close')">
    <ConfirmDialog ref="confirmation" />
    <section
      ref="dialog"
      class="cw-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-dialog-title"
      tabindex="-1"
      @keydown.esc.stop="dismiss('close')"
    >
      <header>
        <h2 id="task-dialog-title">
          {{ readOnly ? "Task details" : taskId ? "Edit task" : "Create a task" }}
        </h2>
        <button type="button" aria-label="Close" :disabled="busy" @click="dismiss('close')">×</button>
      </header>
      <form class="cw-dialog-body cw-form" id="task-editor" @submit.prevent="save">
        <label v-if="!readOnly && !taskId">
          Chore
          <select v-model="chore" :disabled="busy">
            <option value="" disabled>Choose a chore</option>
            <option v-for="item in chores" :key="item.chore" :value="item.chore">{{ item.name }}</option>
          </select>
        </label>
        <p v-else><strong>Chore:</strong> {{ choreName }}</p>
        <details v-if="currentChore" :key="currentChore.chore" class="task-chore-details">
          <summary>
            <span class="see-chore">See chore details</span><span class="hide-chore">Hide chore details</span>
          </summary>
          <ChoreDetails :chore="currentChore" :household="household" :category-name="categoryName" />
        </details>
        <p v-if="task?.status"><strong>Status:</strong> {{ task.status.replaceAll("_", " ") }}</p>
        <p v-if="completion?.current[0]"><strong>Photo review:</strong> {{ completion.current[0].status }}</p>
        <template v-if="readOnly">
          <p><strong>Start:</strong> {{ displayTime(savedTiming.interval?.start) }}</p>
          <p><strong>End:</strong> {{ displayTime(savedTiming.interval?.end) }}</p>
          <p><strong>Deadline:</strong> {{ displayTime(savedTiming.deadline) }}</p>
          <p>
            <strong>Assignee:</strong>
            {{
              people.find((entry) => entry.person === savedAssignee)?.username ||
              savedAssignee ||
              "Unassigned"
            }}
          </p>
        </template>
        <template v-else>
          <fieldset :disabled="busy">
            <legend>Scheduled interval (optional)</legend>
            <div class="task-interval">
              <div class="task-time-field">
                <span>Start</span>
                <div class="task-timing-control">
                  <button type="button" class="cw-timing-row" @click="requestTimingSelection('start')">{{ timingLabel(start) }}</button>
                  <button v-if="start" class="task-timing-clear" type="button" title="Clear" aria-label="Clear start" :disabled="busy" @click="clearTiming('start')">×</button>
                </div>
              </div>
              <div class="task-time-field">
                <span>End</span>
                <div class="task-timing-control">
                  <button type="button" class="cw-timing-row" @click="requestTimingSelection('end')">{{ timingLabel(end) }}</button>
                  <button v-if="end" class="task-timing-clear" type="button" title="Clear" aria-label="Clear end" :disabled="busy" @click="clearTiming('end')">×</button>
                </div>
              </div>
            </div>
          </fieldset>
          <label>Deadline (optional)
            <div class="task-timing-control">
              <button type="button" class="cw-timing-row" :disabled="busy" @click="requestTimingSelection('deadline')">{{ timingLabel(deadline) }}</button>
              <button v-if="deadline" class="task-timing-clear" type="button" title="Clear" aria-label="Clear deadline" :disabled="busy" @click="clearTiming('deadline')">×</button>
            </div>
          </label>
          <p v-if="validationError" class="task-validation-error" role="status">{{ validationError }}</p>
          <hr class="task-section-rule" />
          <fieldset v-if="taskId && task?.seriesDetails" class="cw-edit-scope">
            <legend>Apply changes to</legend>
            <label><input v-model="seriesEditScope" name="task-edit-scope" type="radio" value="occurrence" :disabled="busy" /> This occurrence</label>
            <label><input v-model="seriesEditScope" name="task-edit-scope" type="radio" value="series" :disabled="busy || !task.seriesDetails.active" /> Entire series</label>
          </fieldset>
          <WeeklyScheduleFields
            v-if="editableTiming && (!taskId || (task?.seriesDetails && seriesEditScope === 'series'))"
            v-model:once="scheduleOnce"
            v-model:from="recurrenceStart"
            v-model:through="recurrenceEnd"
            :show-toggle="!taskId || recurrenceStart === recurrenceEnd"
            :disabled="busy"
          />
          <label>
            Assignee (optional)
            <select v-model="selectedAssignee" :disabled="busy || !editableTiming?.interval">
              <option value="">Unassigned</option>
              <option v-if="selectedAssignee && !people.some((entry) => entry.person === selectedAssignee)" :value="selectedAssignee">
                {{ selectedAssignee }}
              </option>
              <option v-for="entry in people" :key="entry.person" :value="entry.person">
                {{ entry.username || entry.person }}
              </option>
            </select>
          </label>
          <p v-if="availabilityWarning" class="assignment-disclaimer" role="status">
            {{ availabilityWarning }}
          </p>
          <p v-if="!editableTiming?.interval">Enter a valid interval to assign a resident.</p>
        </template>
        <button
          v-if="eligibleForPhoto && !dirty"
          type="button"
          class="cw-green-action"
          :disabled="busy"
          @click="emit('submitProof', taskId)"
        >
          Submit proof of completion
        </button>
        <StickyNote
          v-if="canSwap"
          class="task-swap-note"
          compact
          clickable
          color="#f5e79a"
          tilt="-0.8deg"
          pin-key="swap-assignment"
          :disabled="busy"
          @open="dismiss('swap')"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M20 4v5h-5M4 20v-5h5M20 9A8 8 0 0 0 6 6M4 15a8 8 0 0 0 14 3" />
          </svg>
          Swap assignment
        </StickyNote>
        <p v-if="partial" class="cw-error" role="status">{{ partial }}</p>
        <p v-if="error" class="cw-error" role="alert">{{ error }}</p>
      </form>
      <footer v-if="!readOnly">
        <button
          v-if="taskId"
          class="cw-danger-icon cw-footer-delete"
          type="button"
          :aria-label="task?.seriesDetails ? 'Delete this occurrence' : 'Delete task'"
          :disabled="busy"
          @click="remove"
        >
          <TrashIcon />
        </button>
        <QuietAction v-if="taskId && task?.seriesDetails?.active" label="Stop future series" :disabled="busy" @click="stopSeries" />
        <QuietAction label="Cancel" :disabled="busy" @click="dismiss('cancel')" />
        <button
          class="cw-primary"
          type="submit"
          form="task-editor"
          :disabled="busy || Boolean(taskId && !dirty)"
        >
          {{ taskId ? "Save" : "Create" }}
        </button>
      </footer>
      <footer v-else-if="canEdit">
        <QuietAction label="Edit" icon="edit" :disabled="busy" @click="emit('edit')" />
      </footer>
    </section>
  </div>
  <Teleport to="body">
    <dialog ref="deleteDialog" class="cw-dialog task-delete-dialog" aria-labelledby="delete-series-title" @click.self="cancelDelete">
      <header><h2 id="delete-series-title">Delete task occurrences?</h2></header>
      <div class="cw-dialog-body">
        <p>Completed occurrences stay on the calendar.</p>
        <label class="task-delete-option"><input v-model="deleteScope" type="radio" value="OCCURRENCE" /> Delete just this occurrence</label>
        <label class="task-delete-option"><input v-model="deleteScope" type="radio" value="FOLLOWING" /> Delete this and following occurrences</label>
        <label class="task-delete-option"><input v-model="deleteScope" type="radio" value="ALL" /> Delete all incomplete occurrences</label>
      </div>
      <footer>
        <QuietAction label="Cancel" @click="cancelDelete" />
        <button class="cw-primary destructive" type="button" @click="confirmDelete">Delete</button>
      </footer>
    </dialog>
  </Teleport>
</template>

<style scoped>
.task-swap-note {
  justify-self: start;
  align-self: start;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
.assignment-disclaimer {
  color: #a3312b;
}
.task-chore-details summary {
  cursor: pointer;
}

.hide-chore,
.task-chore-details[open] .see-chore {
  display: none;
}

.task-chore-details[open] .hide-chore {
  display: inline;
}

fieldset {
  min-width: 0;
  margin: 0;
  border: 1px solid #d2b994;
}
.task-interval {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.cw-form input {
  min-width: 0;
}
.task-timing-control {
  position: relative;
  width: 100%;
}
.task-timing-control .cw-timing-row {
  padding-right: 34px;
}
.task-timing-clear {
  position: absolute;
  top: 50%;
  right: 8px;
  display: grid;
  width: 20px;
  height: 20px;
  padding: 0;
  place-items: center;
  transform: translateY(-50%);
  border: 0;
  background: transparent;
  color: #a3312b;
  font-size: 1.15rem;
  line-height: 1;
  cursor: pointer;
}
.task-time-field > span {
  display: block;
  font-weight: 600;
}
.task-section-rule {
  width: 100%;
  margin: 12px 0 8px;
  border: 0;
  border-top: 1px solid #d2b994;
}
.task-validation-error {
  margin: 4px 0 8px;
  color: #a3312b;
  font-weight: 600;
}
.task-delete-dialog {
  width: min(calc(100% - 28px), 460px);
  max-height: min(80vh, 620px);
  padding: 0;
}
.task-delete-dialog::backdrop {
  background: rgb(29 23 16 / 55%);
}
.task-delete-option {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 12px 0;
}
.task-delete-option input {
  width: 16px;
  height: 16px;
  margin: 0;
}
@media (max-width: 540px) {
  .task-interval {
    grid-template-columns: 1fr;
  }
}
</style>
