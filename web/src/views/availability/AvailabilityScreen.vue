<script setup lang="ts">
import { useNav } from "../../router/residentNavigation.ts";
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import BackLink from "../../components/navigation/BackLink.vue";
import ConfirmDialog from "../../components/ui/ConfirmDialog.vue";
import WeeklyScheduleFields from "../../components/ui/WeeklyScheduleFields.vue";
import ScopeToggle from "../../components/ui/ScopeToggle.vue";
import QuietAction from "../../components/ui/QuietAction.vue";
import { getPeople, removeAvailability } from "../../api/resident.ts";
import {
  createAvailabilityRule,
  readAvailabilityWindow,
  readEffectiveAvailability,
  removeAvailabilityOccurrence,
  removeAvailabilityRule,
  updateAvailabilityOccurrence,
  updateAvailabilityRule,
  type AvailabilityRuleInput,
} from "../../api/availability.ts";
import { useSession } from "../../composables/useSession.ts";
import { dateInputValue, DAY_START } from "./availabilityTiming.ts";
import { localDays, startOfWeek } from "../schedule/weekLayout.ts";
import WeeklyBoard from "../schedule/WeeklyBoard.vue";
import "../../assets/chore-workspace.css";

type AvailabilityEntry = {
  id: string;
  person: string;
  name: string;
  kind: "AVAILABLE" | "UNAVAILABLE";
  interval: { start: string; end: string };
  rule?: string;
  occurrenceDate?: string;
  recurrence?: "ONCE" | "WEEKLY";
  firstDate?: string;
  throughDate?: string | null;
  startTime?: string;
  endTime?: string;
  endDayOffset?: 0 | 1;
  timeZone?: string;
  legacyId?: string;
};
type Draft = {
  kind: "AVAILABLE" | "UNAVAILABLE";
  recurrence: "ONCE" | "WEEKLY";
  firstDate: string;
  throughDate: string;
  startTime: string;
  endTime: string;
  endDayOffset: 0 | 1;
  allDay: boolean;
  rule?: string;
  occurrenceDate?: string;
  editScope?: "occurrence" | "series";
  legacyId?: string;
  timeZone?: string;
  recurringRule?: boolean;
  partialDay?: { startTime: string; endTime: string; endDayOffset: 0 | 1 };
};

const props = defineProps<{ canViewHousehold?: boolean }>();
const { household, me } = useSession();
const now = new Date();
const week = ref(startOfWeek(now));
const days = computed(() => localDays(week.value));
const nav = useNav();
const showingHousehold = computed(() => Boolean(props.canViewHousehold && nav.scope.value === "everyone"));
const activeMode = ref<"AVAILABLE" | "UNAVAILABLE" | null>(null);
const choosingField = ref<"start" | "end">();
const selectionMode = computed<"normal" | "task-edit-start" | "task-edit-end" | "availability-available" | "availability-unavailable">(() => choosingField.value ? `task-edit-${choosingField.value}` : activeMode.value === "AVAILABLE" ? "availability-available" : activeMode.value === "UNAVAILABLE" ? "availability-unavailable" : "normal");
const entries = ref<AvailabilityEntry[]>([]);
const residents = ref<{ person: string; name: string }[]>([]);
const hoveredInstant = ref<number>();
const effectiveByPerson = ref(new Map<string, { start: string; end: string }[]>());
const draft = ref<Draft>();
const availabilityOnce = computed({
  get: () => draft.value?.recurrence !== "WEEKLY",
  set: (once: boolean) => {
    if (!draft.value) return;
    draft.value.recurrence = once ? "ONCE" : "WEEKLY";
    if (once) draft.value.throughDate = draft.value.firstDate;
  },
});
const loading = ref(false);
const saving = ref(false);
const failed = ref(false);
const notice = ref("");
const error = ref("");
const confirm = ref<InstanceType<typeof ConfirmDialog>>();
let loadVersion = 0;
const refreshVersion = ref(0);

const householdTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const rangeLabel = computed(() => new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).formatRange(days.value[0]!, days.value[6]!));
const availabilityNotes = computed(() => entries.value.map((entry) => ({
  id: entry.rule ? `${entry.rule}:${entry.occurrenceDate}` : entry.id,
  person: entry.person,
  kind: entry.kind,
  interval: entry.interval,
  occurrenceDate: entry.occurrenceDate,
  label: `${entry.name}${showingHousehold.value ? ` · ${entry.kind === "AVAILABLE" ? "Available" : "Unavailable"}` : entry.kind === "AVAILABLE" ? "Available" : "Unavailable"}`,
})));
const onlyMe = computed({ get: () => !showingHousehold.value, set: (value) => nav.setScope(value ? "me" : "everyone") });
const availablePeople = computed(() => {
  const instant = hoveredInstant.value;
  if (instant === undefined) return [];
  return residents.value.filter(({ person }) => effectiveByPerson.value.get(person)?.some(
    ({ start, end }) => Date.parse(start) <= instant && instant < Date.parse(end),
  ));
});

watch([household, () => me.value?.user, showingHousehold, week, refreshVersion], async (_, __, onCleanup) => {
  const version = ++loadVersion;
  const home = household.value;
  const user = me.value;
  if (!home || !user) return;
  let current = true;
  onCleanup(() => { current = false; });
  loading.value = true;
  hoveredInstant.value = undefined;
  effectiveByPerson.value = new Map();
  failed.value = false;
  error.value = "";
  try {
    const everyone = showingHousehold.value;
    const [from, until] = [days.value[0]!, days.value[7]!];
    const residentRows = everyone
      ? (await getPeople()).map(({ id, name }) => ({ person: id, name }))
      : [{ person: user.user, name: "You" }];
    if (current && version === loadVersion) residents.value = residentRows;
    const rows = await Promise.all(residentRows.map(async (resident) => {
      const [window, effective] = await Promise.all([
        readAvailabilityWindow(home, resident.person, from, until),
        everyone ? readEffectiveAvailability(home, resident.person, from, until) : Promise.resolve([]),
      ]);
      const rules: AvailabilityEntry[] = window.rules.map((row) => ({
        id: `${row.rule}:${row.occurrenceDate}`,
        rule: row.rule,
        occurrenceDate: row.occurrenceDate,
        person: resident.person,
        name: resident.name,
        kind: row.kind,
        interval: row.interval,
        recurrence: row.recurrence,
        firstDate: row.firstDate,
        throughDate: row.throughDate,
        startTime: row.startTime,
        endTime: row.endTime,
        endDayOffset: row.endDayOffset,
        timeZone: row.timeZone,
      }));
      const ruleOccurrences = new Set(rules.map(({ id }) => id));
      const oldRows: AvailabilityEntry[] = window.availability
        .filter(({ availability }) => !ruleOccurrences.has(availability))
        .map(({ availability, interval, kind }) => ({
          id: availability, person: resident.person, name: resident.name, kind, interval, legacyId: availability,
        }));
      return { person: resident.person, effective, entries: [...rules, ...oldRows] };
    }));
    if (current && version === loadVersion) {
      entries.value = rows.flatMap((row) => row.entries);
      effectiveByPerson.value = new Map(rows.map((row) => [row.person, row.effective]));
    }
  } catch {
    if (current && version === loadVersion) failed.value = true;
  } finally {
    if (current && version === loadVersion) loading.value = false;
  }
}, { immediate: true });

function moveWeek(offset: number) {
  const date = week.value;
  week.value = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset * 7);
}

watch(showingHousehold, () => {
  activeMode.value = null;
  draft.value = undefined;
  choosingField.value = undefined;
});

function timeFields(value: string | Date, timeZone?: string) {
  if (timeZone) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
      timeZone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date(value)).map(({ type, value }) => [type, value]));
    return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
  }
  const date = new Date(value);
  return {
    date: dateInputValue(date),
    time: `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`,
  };
}

function selected(selection: { kind: "deadline" | "time" | "interval"; start: string; end?: string }) {
  if (draft.value && choosingField.value) {
    const zone = draft.value.timeZone;
    const selectedTime = timeFields(selection.start, zone);
    if (selection.kind === "interval" && selection.end) {
      const selectedEnd = timeFields(selection.end, zone);
      if (draft.value.throughDate === draft.value.firstDate) draft.value.throughDate = selectedTime.date;
      draft.value.firstDate = selectedTime.date;
      draft.value.startTime = selectedTime.time;
      draft.value.endTime = selectedEnd.time;
      draft.value.endDayOffset = selectedEnd.date === selectedTime.date ? 0 : 1;
      choosingField.value = undefined;
      error.value = "";
      return;
    }
    if (choosingField.value === "start") {
      if (draft.value.throughDate === draft.value.firstDate) draft.value.throughDate = selectedTime.date;
      draft.value.firstDate = selectedTime.date;
      draft.value.startTime = selectedTime.time;
    } else {
      const startDate = new Date(`${draft.value.firstDate}T12:00:00`);
      const endDate = new Date(`${selectedTime.date}T12:00:00`);
      const dayOffset = Math.round((+endDate - +startDate) / 86_400_000);
      if (dayOffset < 0 || dayOffset > 1) {
        error.value = "Availability must end on the selected day or the following day.";
        choosingField.value = undefined;
        return;
      }
      draft.value.endTime = selectedTime.time;
      draft.value.endDayOffset = dayOffset as 0 | 1;
    }
    choosingField.value = undefined;
    error.value = "";
    return;
  }
  if (selection.kind !== "interval" || !selection.end || !activeMode.value) return;
  const start = timeFields(selection.start);
  const end = timeFields(selection.end);
  const endDayOffset = end.date === start.date ? 0 : 1;
  draft.value = {
    kind: activeMode.value,
    recurrence: "ONCE",
    firstDate: start.date,
    throughDate: start.date,
    startTime: start.time,
    endTime: end.time,
    endDayOffset,
    allDay: false,
  };
  activeMode.value = null;
  notice.value = "";
  error.value = "";
}

function openEntry(id: string, occurrenceDate: string) {
  const entry = entries.value.find((row) => row.rule && `${row.rule}:${row.occurrenceDate}` === id);
  if (!entry) {
    openLegacy(id);
    return;
  }
  if (!entry || entry.person !== me.value?.user || showingHousehold.value) return;
  setEditScope(entry, entry.recurrence === "WEEKLY" ? "occurrence" : "series");
  activeMode.value = null;
}

function setEditScope(entry: AvailabilityEntry, scope: "occurrence" | "series") {
  const start = timeFields(entry.interval.start, entry.timeZone);
  const end = timeFields(entry.interval.end, entry.timeZone);
  const series = scope === "series";
  const firstDate = series ? entry.firstDate ?? start.date : start.date;
  const startTime = series ? entry.startTime ?? start.time : start.time;
  const endTime = series ? entry.endTime ?? end.time : end.time;
  const endDayOffset = series ? entry.endDayOffset ?? 0 : end.date === start.date ? 0 : 1;
  draft.value = {
    kind: entry.kind,
    recurrence: series ? entry.recurrence ?? "ONCE" : "ONCE",
    firstDate,
    throughDate: series ? entry.throughDate ?? firstDate : firstDate,
    startTime,
    endTime,
    endDayOffset,
    allDay: startTime === DAY_START && endTime === DAY_START && endDayOffset === 1,
    rule: entry.rule,
    occurrenceDate: entry.occurrenceDate,
    editScope: scope,
    timeZone: entry.timeZone,
    recurringRule: entry.recurrence === "WEEKLY",
  };
}

function changeEditScope(scope: "occurrence" | "series") {
  const entry = entries.value.find((entry) => entry.rule === draft.value?.rule && entry.occurrenceDate === draft.value?.occurrenceDate);
  if (entry) setEditScope(entry, scope);
}

function openLegacy(id: string) {
  const entry = entries.value.find((row) => row.legacyId === id);
  if (!entry || entry.person !== me.value?.user || showingHousehold.value) return;
  draft.value = {
    kind: "AVAILABLE", recurrence: "ONCE", firstDate: timeFields(entry.interval.start).date,
    throughDate: timeFields(entry.interval.start).date, startTime: timeFields(entry.interval.start).time,
    endTime: timeFields(entry.interval.end).time, endDayOffset: 0, allDay: false, legacyId: id,
  };
}

function editOccurrence(selection: { id: string; occurrenceDate: string; interval: { start: string; end: string } }) {
  openEntry(selection.id, selection.occurrenceDate);
  if (!draft.value) return;
  const start = timeFields(selection.interval.start, draft.value.timeZone);
  const end = timeFields(selection.interval.end, draft.value.timeZone);
  draft.value.firstDate = start.date;
  draft.value.throughDate = start.date;
  draft.value.startTime = start.time;
  draft.value.endTime = end.time;
  draft.value.endDayOffset = end.date === start.date ? 0 : 1;
  error.value = "";
}

function chooseTimeField(field: "start" | "end") {
  if (!draft.value || saving.value) return;
  choosingField.value = field;
  error.value = "";
}

function setAllDay(value: boolean) {
  const current = draft.value;
  if (!current) return;
  current.allDay = value;
  if (value) {
    current.partialDay = {
      startTime: current.startTime, endTime: current.endTime, endDayOffset: current.endDayOffset,
    };
    current.startTime = DAY_START;
    current.endTime = DAY_START;
    current.endDayOffset = 1;
  } else {
    Object.assign(current, current.partialDay ?? { startTime: "09:00", endTime: "17:00", endDayOffset: 0 });
  }
}

const timingFormat = new Intl.DateTimeFormat(undefined, {
  weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC",
});

function timingLabel(current: Draft, field: "start" | "end") {
  const clock = field === "start" ? current.startTime : current.endTime;
  const localTime = new Date(`${current.firstDate}T${clock}:00Z`);
  if (field === "end") localTime.setUTCDate(localTime.getUTCDate() + current.endDayOffset);
  return Number.isFinite(+localTime) ? timingFormat.format(localTime) : "Choose on calendar";
}

function recurrenceInput(current: Draft): AvailabilityRuleInput {
  if (current.recurrence === "WEEKLY" && (!current.throughDate || current.throughDate < current.firstDate)) {
    throw new Error("Choose a recurrence end date on or after the first date.");
  }
  if (current.endDayOffset === 0 && current.endTime <= current.startTime) {
    throw new Error("End time must be later than start time, or select that the end time is on the next day.");
  }
  return {
    household: household.value,
    person: me.value?.user ?? "",
    kind: current.kind,
    recurrence: current.recurrence,
    firstDate: current.firstDate,
    ...(current.recurrence === "WEEKLY" && { throughDate: current.throughDate }),
    startTime: current.startTime,
    endTime: current.endTime,
    endDayOffset: current.endDayOffset,
    timeZone: current.timeZone ?? householdTimezone,
  };
}

function localDraftInterval(current: Draft) {
  const start = new Date(`${current.firstDate}T${current.startTime}:00`);
  const endDate = new Date(`${current.firstDate}T12:00:00`);
  endDate.setDate(endDate.getDate() + current.endDayOffset);
  const end = new Date(`${dateInputValue(endDate)}T${current.endTime}:00`);
  if (!Number.isFinite(+start) || !Number.isFinite(+end) || start >= end) throw new Error("Choose a valid availability interval.");
  return { start, end };
}

async function removeEntryOccurrence(entry: AvailabilityEntry) {
  if (entry.rule) {
    if (entry.recurrence === "WEEKLY" && entry.occurrenceDate) {
      await removeAvailabilityOccurrence(household.value, entry.person, entry.rule, entry.occurrenceDate);
    } else {
      await removeAvailabilityRule(household.value, entry.person, entry.rule);
    }
  } else if (entry.legacyId) {
    await removeAvailability(household.value, entry.person, entry.legacyId);
  }
}

async function combineOverlapping(current: Draft): Promise<boolean | undefined> {
  const interval = localDraftInterval(current);
  const start = +interval.start;
  const end = +interval.end;
  const overlaps = entries.value.filter((entry) => entry.person === me.value?.user
    && entry.kind === current.kind
    && !(current.rule && entry.rule === current.rule && entry.occurrenceDate === current.occurrenceDate)
    && !(current.legacyId && entry.legacyId === current.legacyId)
    && Date.parse(entry.interval.start) < end && start < Date.parse(entry.interval.end));
  const edited = entries.value.find((entry) => (current.rule && entry.rule === current.rule && entry.occurrenceDate === current.occurrenceDate)
    || (current.legacyId && entry.legacyId === current.legacyId));
  if (!overlaps.length || current.recurrence === "WEEKLY" && current.editScope !== "occurrence") return undefined;
  const confirmed = await confirm.value?.ask({
    title: "Combine availability periods?",
    message: "These periods overlap. Save them as one period? The combined period will be one time, and recurrence will be removed for the affected occurrence.",
    action: "Combine",
  });
  if (!confirmed) return false;
  const combinedStart = new Date(Math.min(start, ...overlaps.map(({ interval: item }) => Date.parse(item.start))));
  const combinedEnd = new Date(Math.max(end, ...overlaps.map(({ interval: item }) => Date.parse(item.end))));
  const first = timeFields(combinedStart);
  const last = timeFields(combinedEnd);
  const firstNoon = new Date(`${first.date}T12:00:00`);
  const lastNoon = new Date(`${last.date}T12:00:00`);
  const dayOffset = Math.round((+lastNoon - +firstNoon) / 86_400_000);
  if (dayOffset < 0 || dayOffset > 1) throw new Error("Combined availability cannot be longer than one day.");
  const created = await createAvailabilityRule({
    household: household.value,
    person: me.value?.user ?? "",
    kind: current.kind,
    recurrence: "ONCE",
    firstDate: first.date,
    startTime: first.time,
    endTime: last.time,
    endDayOffset: dayOffset as 0 | 1,
    timeZone: householdTimezone,
  });
  const affected = [...overlaps, ...(edited && !overlaps.some(({ id }) => id === edited.id) ? [edited] : [])];
  for (const entry of affected) {
    try {
      await removeEntryOccurrence(entry);
    } catch {
      notice.value = "The combined period was saved, but an older period remains. Review the calendar and remove it if needed.";
    }
  }
  if (!created.rule) throw new Error("Could not save the combined availability period.");
  if (!notice.value) notice.value = "Availability periods combined. Recurrence was removed for this occurrence.";
  return true;
}

async function saveDraft() {
  const current = draft.value;
  if (!current || saving.value) return;
  saving.value = true;
  error.value = "";
  notice.value = "";
  try {
    const combined = await combineOverlapping(current);
    if (combined !== undefined) {
      if (combined) {
        draft.value = undefined;
        await refresh();
      }
      return;
    }
    const input = recurrenceInput(current);
    if (current.legacyId) {
      await createAvailabilityRule(input);
      try {
        await removeAvailability(household.value, me.value!.user, current.legacyId);
      } catch (reason) {
        notice.value = "New availability was saved, but the older entry could not be removed. It remains visible and can be removed separately.";
        draft.value = undefined;
        await refresh();
        return;
      }
      notice.value = "Availability converted to the new rule format.";
      draft.value = undefined;
      await refresh();
      return;
    }
    if (current.rule && current.editScope === "series") await updateAvailabilityRule({ ...input, rule: current.rule });
    else if (current.rule && current.occurrenceDate && current.firstDate !== current.occurrenceDate) {
      await createAvailabilityRule(input);
      try {
        await removeAvailabilityOccurrence(input.household, input.person, current.rule, current.occurrenceDate);
      } catch {
        notice.value = "The new time was saved, but the original occurrence remains.";
        draft.value = undefined;
        await refresh();
        return;
      }
    } else if (current.rule && current.occurrenceDate) await updateAvailabilityOccurrence({
      household: input.household, person: input.person, rule: current.rule, date: current.occurrenceDate,
      kind: current.kind, startTime: current.startTime, endTime: current.endTime, endDayOffset: current.endDayOffset,
    });
    else await createAvailabilityRule(input);
    notice.value = current.recurrence === "WEEKLY" ? "Weekly availability saved." : "Availability saved.";
    draft.value = undefined;
    await refresh();
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : "Could not save availability.";
  } finally {
    saving.value = false;
  }
}

async function removeDraft() {
  const current = draft.value;
  if (!current || saving.value) return;
  const message = current.rule
    ? current.editScope === "series" ? "Delete this availability series and all future occurrences?" : "Remove this availability occurrence?"
    : "Remove this availability time?";
  const confirmed = await confirm.value?.ask({ title: "Remove availability?", message, action: "Remove", destructive: true });
  if (!confirmed) return;
  saving.value = true;
  error.value = "";
  try {
    if (current.rule && current.editScope === "series") {
      await removeAvailabilityRule(household.value, me.value!.user, current.rule);
    } else if (current.rule && current.occurrenceDate) {
      await removeAvailabilityOccurrence(household.value, me.value!.user, current.rule, current.occurrenceDate);
    } else if (current.legacyId) {
      await removeAvailability(household.value, me.value!.user, current.legacyId);
    }
    notice.value = "Availability removed.";
    draft.value = undefined;
    await refresh();
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : "Could not remove availability.";
  } finally {
    saving.value = false;
  }
}

function cancelSelection() {
  activeMode.value = null;
  choosingField.value = undefined;
}

function dismissOnEscape(event: KeyboardEvent) {
  if (event.key !== "Escape" || event.defaultPrevented || saving.value) return;
  if (activeMode.value || choosingField.value) cancelSelection();
  else if (draft.value) draft.value = undefined;
}

onMounted(() => window.addEventListener("keydown", dismissOnEscape));
onUnmounted(() => window.removeEventListener("keydown", dismissOnEscape));

async function refresh() {
  refreshVersion.value++;
  await nextTick();
}
</script>

<template>
  <section class="rs-screen availability">
    <BackLink />
    <div class="availability-layout">
      <div class="availability-calendar-column">
        <header class="availability-calendar-heading cw-pin-paper" :style="{ '--pin-offset': '50%' }">
          <h1 class="rs-title rs-heading">Availability</h1>
          <div class="week-controls" role="group" aria-label="Choose a week">
            <button class="button button-secondary arrow" type="button" aria-label="Previous week" @click="moveWeek(-1)">‹</button>
            <strong class="week-range rs-heading" aria-live="polite">{{ rangeLabel }}</strong>
            <button class="button button-secondary arrow" type="button" aria-label="Next week" @click="moveWeek(1)">›</button>
          </div>
          <ScopeToggle v-if="canViewHousehold" v-model="onlyMe" what="availability" />
        </header>

        <!-- Add/remove availability here -->
        <div v-if="!showingHousehold" class="availability-actions" aria-label="Add availability">
          <button type="button" class="add-availability"
            :aria-pressed="activeMode === 'AVAILABLE'"
            :disabled="loading || saving || failed"
            @click="activeMode = activeMode === 'AVAILABLE' ? null : 'AVAILABLE'; choosingField = undefined">
            + Add availability
          </button>
          <button type="button" class="add-unavailability"
            :aria-pressed="activeMode === 'UNAVAILABLE'"
            :disabled="loading || saving || failed"
            @click="activeMode = activeMode === 'UNAVAILABLE' ? null : 'UNAVAILABLE'; choosingField = undefined">
            + Add unavailability
          </button>
        </div>
        
        <p v-if="activeMode || choosingField" class="selection-instructions" role="status">
          <template v-if="choosingField">Click the calendar to choose the {{ choosingField }} time.</template>
          <template v-else>Drag on a day to set {{ activeMode === "AVAILABLE" ? "available" : "unavailable" }} time.</template>
          <QuietAction label="Cancel" @click="cancelSelection" />
        </p>
        <div v-if="notice" class="cw-notice" role="status"><span>{{ notice }}</span><button type="button" aria-label="Dismiss notification" @click="notice = ''">×</button></div>
        <p v-if="error && !draft" class="cw-error" role="alert">{{ error }}</p>
        <div v-if="loading" class="panel message" role="status">Loading availability…</div>
        <div v-else-if="failed" class="panel message">
          <p role="alert">Could not load availability.</p>
          <button type="button" class="button button-secondary" @click="refresh">Try again</button>
        </div>
        <WeeklyBoard
          v-else
          :days="days"
          :now="now"
          :rows="[]"
          :selection-mode="showingHousehold ? 'normal' : selectionMode"
          :availability-notes="availabilityNotes"
          :show-deadlines="false"
          :show-banners="false"
          :inspect-availability="showingHousehold"
          @select-time="selected"
          @open-availability="openEntry"
          @edit-availability="editOccurrence"
          @hover-availability="hoveredInstant = $event"
          @open="openLegacy"
        />
      </div>
      <aside class="availability-controls">
        <div v-if="showingHousehold" class="availability-hover-panel cw-pin-paper" :style="{ '--pin-offset': '42%' }">
          <h2>Available people</h2>
          <p v-if="!hoveredInstant">Hover over a time to see who is available.</p>
          <ul v-else-if="availablePeople.length"><li v-for="resident in availablePeople" :key="resident.person">{{ resident.name }}</li></ul>
          <p v-else>No one is available at this time.</p>
        </div>
      </aside>
    </div>

    <div v-if="draft && !choosingField" class="cw-overlay" @click.self="!saving && (draft = undefined)">
      <section class="cw-dialog availability-dialog" role="dialog" aria-modal="true" aria-labelledby="availability-dialog-title">
        <header>
          <h2 id="availability-dialog-title">{{ draft.rule ? "Edit availability" : draft.kind === "AVAILABLE" ? "Set availability" : "Set unavailability" }}</h2>
          <button type="button" aria-label="Close" :disabled="saving" @click="draft = undefined">×</button>
        </header>
        <form id="availability-rule-form" class="cw-dialog-body" @submit.prevent="saveDraft">
          <fieldset class="availability-interval">
            <legend>Scheduled interval</legend>
            <div class="availability-times">
              <div v-for="field in (['start', 'end'] as const)" :key="field" class="availability-time-choice">
                <span>{{ field === "start" ? "Start" : "End" }}</span>
                <button
                  type="button"
                  class="cw-timing-row"
                  :aria-label="`Choose ${field} on calendar: ${timingLabel(draft, field)}`"
                  :disabled="saving || draft.allDay"
                  @click="chooseTimeField(field)"
                >{{ timingLabel(draft, field) }}</button>
              </div>
            </div>
          </fieldset>
          <label class="check-row"><input :checked="draft.allDay" type="checkbox" :disabled="saving" @change="setAllDay(($event.target as HTMLInputElement).checked)" /> All day</label>
          <fieldset v-if="draft.recurringRule" class="cw-edit-scope">
            <legend>Apply changes to</legend>
            <label><input :checked="draft.editScope === 'occurrence'" type="radio" name="availability-scope" @change="changeEditScope('occurrence')" /> This occurrence</label>
            <label><input :checked="draft.editScope === 'series'" type="radio" name="availability-scope" @change="changeEditScope('series')" /> Entire series</label>
          </fieldset>
          <WeeklyScheduleFields
            v-if="!draft.rule || draft.editScope === 'series'"
            v-model:once="availabilityOnce"
            v-model:from="draft.firstDate"
            v-model:through="draft.throughDate"
            :once-label="draft.kind === 'AVAILABLE' ? 'Set availability once' : 'Set unavailability once'"
            :disabled="saving"
          />
          <p v-if="error" class="cw-error" role="alert">{{ error }}</p>
          <p v-if="draft.legacyId" class="cw-error">Saving converts this older entry to an availability rule.</p>
        </form>
        <footer>
          <button v-if="draft.rule || draft.legacyId" class="cw-danger-icon" type="button" aria-label="Delete availability" :disabled="saving" @click="removeDraft">Remove</button>
          <QuietAction label="Cancel" :disabled="saving" @click="draft = undefined" />
          <button class="cw-primary" type="submit" form="availability-rule-form" :disabled="saving">{{ saving ? "Saving…" : draft.rule || draft.legacyId ? "Save" : "Create" }}</button>
        </footer>
      </section>
    </div>
    <ConfirmDialog ref="confirm" />
  </section>
</template>

<style scoped>
.arrow {
  min-width: 2.5rem;
  padding-inline: .45rem;
  font-size: 1.2rem;
}

.selection-instructions {
  display: flex;
  align-items: center;
  gap: .6rem;
  margin: .5rem 0;
  font-weight: 600;
}

.empty-state,
.message {
  margin-top: .6rem;
  padding: .8rem 1rem;
}

.availability-dialog {
  max-width: 34rem;
}

.availability-times {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: .7rem;
  margin-block: .75rem;
}

.availability-times label {
  display: grid;
  gap: .25rem;
}

.availability-times input {
  width: 100%;
}

.check-row {
  display: flex;
  align-items: center;
  gap: .45rem;
  margin-top: .55rem;
}

.availability-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 205px;
  align-items: start;
  gap: 1.2rem;
  margin-top: .8rem;
}

.availability-calendar-column {
  min-width: 0;
  transform: translateX(-.4rem);
}

.availability-calendar-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: .7rem;
  margin: .5rem .4rem .8rem;
  padding: .55rem .85rem;
}

.availability-calendar-heading h1 {
  margin: 0;
  font-size: 1.35rem;
}

.week-controls {
  display: flex;
  align-items: center;
  gap: .45rem;
}

.week-range {
  min-width: 13rem;
  text-align: center;
  font-size: .95rem;
}

.availability-controls {
  display: grid;
  gap: .8rem;
}

.availability-actions {
  display: grid;
  gap: .75rem;
  grid-template-columns: 1fr 1fr;
  margin-bottom: .9rem;
}

.availability-actions button {
  min-height: 3rem;
  border: 0;
  border-radius: 999px;
  padding: .7rem 1rem;
  font-weight: 700;
  box-shadow: 0 3px 7px #33231333;
}

.add-availability {
  background: #bce7bf;
  color: #165a2d;
}

.add-unavailability {
  background: #f2c2bd;
  color: #85251f;
}

.availability-hover-panel {
  min-height: 7rem;
  padding: 1rem;
}

.availability-hover-panel h2 {
  margin: 0 0 .5rem;
  font-family: "Patrick Hand", cursive;
}

.availability-hover-panel ul {
  margin: 0;
  padding-left: 1.2rem;
}

.availability-repeat {
  margin-top: .8rem;
  padding: .7rem .8rem;
  border-top: 1px solid #d7c3a6;
  text-align: center;
}

.availability-time-choice {
  display: grid;
  gap: .25rem;
}

.availability-interval {
  min-width: 0;
  margin: 0;
  padding: 8px 10px;
  border: 1px solid #d2b994;
  border-radius: 8px;
}

@media (max-width: 900px) {
  .availability-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .availability-calendar-column {
    transform: none;
  }

  .availability-controls {
    grid-row: 1;
    padding: 0;
  }

  .availability-actions {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 600px) {
  .availability-calendar-heading {
    flex-wrap: wrap;
    justify-content: center;
  }

  .week-range {
    min-width: 0;
  }

  .availability-actions {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 650px) {
  .week-controls {
    width: 100%;
  }

  .week-controls {
    justify-content: space-between;
  }

  .week-range {
    min-width: 0;
    flex: 1;
  }

  .availability-times {
    grid-template-columns: 1fr;
  }
}
</style>
