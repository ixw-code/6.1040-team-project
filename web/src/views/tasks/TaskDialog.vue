<script setup lang="ts">
import ConfirmDialog from "../../components/ui/ConfirmDialog.vue";
import { computed, onMounted, ref, shallowRef } from "vue";
import { api } from "../../api/client.ts";
import { readCompletion, taskBaselineImage } from "../../api/completion.ts";
import { createScheduledTask, taskManagement, type ScheduledTask } from "../../api/taskManagement.ts";
import QuietAction from "../../components/ui/QuietAction.vue";
import TrashIcon from "../../components/ui/TrashIcon.vue";
import { useSession } from "../../composables/useSession.ts";
import type { CatalogChore, Category } from "../../api/choreCatalog.ts";
import ChoreDetails from "../chores/ChoreDetails.vue";
import PhotoPreviewScreen from "../completion/PhotoPreviewScreen.vue";
import {
  assignmentWarning,
  canSubmitTaskPhoto,
  confirmDiscard,
  coversInterval,
  planTaskEdit,
  readTaskTiming,
  sameInterval,
  toLocalInput,
  type TaskTiming,
} from "./taskTiming.ts";
import "../../assets/chore-workspace.css";

const props = defineProps<{
  mode: "create" | "edit" | "readonly";
  household: string;
  chores: CatalogChore[];
  categories: Category[];
  initialChore?: string;
  task?: ScheduledTask;
  people?: { person: string; username: string | null }[];
}>();

const emit = defineEmits<{
  close: [];
  cancel: [];
  saved: [id: string];
  removed: [id: string];
  changed: [id: string];
  submitted: [id: string];
}>();

const { me } = useSession();
const taskId = ref(props.task?.task ?? "");
const chore = ref(props.task?.item ?? props.initialChore ?? "");
const savedTiming = ref<TaskTiming>({
  interval: props.task?.interval ?? null,
  deadline: props.task?.deadline ?? null,
});
const savedAssignee = ref(props.task?.assignee ?? "");
const start = ref(toLocalInput(savedTiming.value.interval?.start));
const end = ref(toLocalInput(savedTiming.value.interval?.end));
const deadline = ref(toLocalInput(savedTiming.value.deadline));
const person = ref(savedAssignee.value);
const people = ref(props.people ?? []);
const busy = ref(false);
const confirmation = ref<InstanceType<typeof ConfirmDialog>>();
const error = ref("");
const partial = ref("");
const completion = shallowRef<Awaited<ReturnType<typeof readCompletion>>>();
const photo = shallowRef<File>();
const dialog = ref<HTMLElement>();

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
const dirty = computed(
  () =>
    !readOnly.value &&
    ((!taskId.value && chore.value !== (props.initialChore ?? "")) ||
      start.value !== toLocalInput(savedTiming.value.interval?.start) ||
      end.value !== toLocalInput(savedTiming.value.interval?.end) ||
      deadline.value !== toLocalInput(savedTiming.value.deadline) ||
      person.value !== savedAssignee.value),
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

async function dismiss(destination: "close" | "cancel") {
  if (
    busy.value ||
    !(await confirmDiscard(dirty.value || Boolean(photo.value), async (message) =>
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
  if (destination === "cancel") emit("cancel");
  else emit("close");
}

async function available(personId: string, timing: TaskTiming) {
  if (!timing.interval || !people.value.some((member) => member.person === personId)) return false;
  return coversInterval(await taskManagement.availability(props.household, personId), timing.interval);
}

async function save() {
  if (busy.value || readOnly.value) return;
  busy.value = true;
  error.value = "";
  let wrote = false;
  let step = "save";
  try {
    if (!chore.value) throw new Error("Choose a chore.");
    const timing = readTaskTiming(start.value, end.value, deadline.value, savedTiming.value);
    let requested = person.value;
    const previousAssignee = savedAssignee.value;
    const intervalChanged = !sameInterval(savedTiming.value.interval, timing.interval);
    const invalidated = Boolean(
      previousAssignee && intervalChanged && !(await available(previousAssignee, timing)),
    );
    if (invalidated && requested === previousAssignee) requested = "";
    if (requested && requested !== previousAssignee && !(await available(requested, timing))) {
      throw new Error("The selected resident must be eligible and available for the entire interval.");
    }
    const warning = assignmentWarning(previousAssignee, requested, invalidated);
    if (
      warning &&
      !(await confirmation.value?.ask({ title: "Change assignment?", message: warning, action: "Continue" }))
    )
      return;
    person.value = requested;

    if (!taskId.value) {
      const result = await createScheduledTask(
        { household: props.household, chore: chore.value, ...timing },
        requested,
      );
      taskId.value = result.task;
      // TaskScheduling uses the interval end as the deadline when creation omits one.
      savedTiming.value = { ...timing, deadline: timing.deadline ?? timing.interval?.end ?? null };
      if (result.assignmentError) {
        deadline.value = toLocalInput(savedTiming.value.deadline);
        partial.value = `Task created without an assignment. Assignment failed (${result.assignmentError}). Choose a resident and retry, or close this dialog.`;
        emit("changed", result.task);
        return;
      }
      emit("saved", result.task);
      return;
    }

    if (previousAssignee && (invalidated || !requested)) {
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

async function remove() {
  if (
    busy.value ||
    readOnly.value ||
    !taskId.value ||
    !(await confirmation.value?.ask({
      title: "Delete task?",
      message: "Delete this task from the schedule?",
      action: "Delete",
      destructive: true,
    }))
  )
    return;
  busy.value = true;
  error.value = "";
  try {
    await taskManagement.remove(props.household, taskId.value);
    emit("removed", taskId.value);
  } catch (reason) {
    error.value = `Could not delete the task: ${message(reason)}`;
  } finally {
    busy.value = false;
  }
}

function selectPhoto(event: Event) {
  photo.value = (event.target as HTMLInputElement).files?.[0];
}

function submitted() {
  photo.value = undefined;
  emit("submitted", taskId.value);
  void loadCompletion();
}

function displayTime(value?: string | null) {
  return value ? new Date(value).toLocaleString() : "None";
}
</script>

<template>
  <div class="cw-overlay" @click.self="dismiss('close')">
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
          <select v-model="chore" required :disabled="busy">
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
          <label v-if="eligibleForPhoto && !photo"
            >Submit completion
            <input type="file" accept="image/*" capture="environment" @change="selectPhoto"
          /></label>
          <PhotoPreviewScreen
            v-if="photo && completion && taskId"
            embedded
            :task-id="taskId"
            :file="photo"
            :baseline="completion.task.baseline ? taskBaselineImage(taskId) : null"
            :criteria="completion.task.criteria"
            @busy="busy = $event"
            @submitted="submitted"
          />
        </template>
        <template v-else>
          <fieldset :disabled="busy">
            <legend>Scheduled interval (optional)</legend>
            <div class="task-interval">
              <label>Start <input v-model="start" type="datetime-local" step="any" /></label>
              <label>End <input v-model="end" type="datetime-local" step="any" /></label>
            </div>
          </fieldset>
          <label
            >Deadline (optional) <input v-model="deadline" type="datetime-local" step="any" :disabled="busy"
          /></label>
          <label>
            Assignee (optional)
            <select v-model="person" :disabled="busy || !editableTiming?.interval">
              <option value="">Unassigned</option>
              <option v-if="person && !people.some((entry) => entry.person === person)" :value="person">
                {{ person }}
              </option>
              <option v-for="entry in people" :key="entry.person" :value="entry.person">
                {{ entry.username || entry.person }}
              </option>
            </select>
          </label>
          <p v-if="!editableTiming?.interval">Enter a valid interval to assign a resident.</p>
        </template>
        <p v-if="partial" class="cw-error" role="status">{{ partial }}</p>
        <p v-if="error" class="cw-error" role="alert">{{ error }}</p>
      </form>
      <footer v-if="!readOnly">
        <button
          v-if="taskId"
          class="cw-danger-icon cw-footer-delete"
          type="button"
          aria-label="Delete task"
          :disabled="busy"
          @click="remove"
        >
          <TrashIcon />
        </button>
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
    </section>
  </div>
</template>

<style scoped>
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
@media (max-width: 540px) {
  .task-interval {
    grid-template-columns: 1fr;
  }
}
</style>
