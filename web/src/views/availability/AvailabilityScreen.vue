<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import BackLink from "../../components/navigation/BackLink.vue";
import ConfirmDialog from "../../components/ui/ConfirmDialog.vue";
import QuietAction from "../../components/ui/QuietAction.vue";
import { getAvailability, getPeople, removeAvailability } from "../../api/resident.ts";
import {
  createAvailabilityRule,
  readAvailabilityWindow,
  removeAvailabilityOccurrence,
  removeAvailabilityRule,
  updateAvailabilityOccurrence,
  updateAvailabilityRule,
  type AvailabilityRuleInput,
} from "../../api/availability.ts";
import { useSession } from "../../composables/useSession.ts";
import { dateInputValue, DAY_END, DAY_START } from "./availabilityTiming.ts";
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
};

const props = defineProps<{ canViewHousehold?: boolean }>();
const { household, me } = useSession();
const now = new Date();
const week = ref(startOfWeek(now));
const days = computed(() => localDays(week.value));
const householdView = ref(false);
const showingHousehold = computed(() => Boolean(props.canViewHousehold && householdView.value));
const activeMode = ref<"AVAILABLE" | "UNAVAILABLE" | null>(null);
const selectionMode = computed(() => activeMode.value === "AVAILABLE" ? "availability-available" : activeMode.value === "UNAVAILABLE" ? "availability-unavailable" : "normal");
const entries = ref<AvailabilityEntry[]>([]);
const draft = ref<Draft>();
const loading = ref(false);
const saving = ref(false);
const failed = ref(false);
const notice = ref("");
const error = ref("");
const confirm = ref<InstanceType<typeof ConfirmDialog>>();
let loadVersion = 0;
const refreshVersion = ref(0);

const householdTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "long" });
const dateLabel = new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric", year: "numeric" });
const rangeLabel = computed(() => new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).formatRange(days.value[0]!, days.value[6]!));
const availabilityNotes = computed(() => entries.value.map((entry) => ({
  id: entry.rule ? `${entry.rule}:${entry.occurrenceDate}` : entry.id,
  kind: entry.kind,
  interval: entry.interval,
  occurrenceDate: entry.occurrenceDate,
  label: `${entry.name}${showingHousehold.value ? ` · ${entry.kind === "AVAILABLE" ? "Available" : "Unavailable"}` : entry.kind === "AVAILABLE" ? "Available" : "Unavailable"}`,
})));

watch([household, () => me.value?.user, showingHousehold, week, refreshVersion], async (_, __, onCleanup) => {
  const version = ++loadVersion;
  const home = household.value;
  const user = me.value;
  if (!home || !user) return;
  let current = true;
  onCleanup(() => { current = false; });
  loading.value = true;
  failed.value = false;
  error.value = "";
  try {
    const residents = showingHousehold.value
      ? (await getPeople()).map(({ id, name }) => ({ person: id, name }))
      : [{ person: user.user, name: "You" }];
    const rows = await Promise.all(residents.map(async (resident) => {
      const [window, legacy] = await Promise.all([
        readAvailabilityWindow(home, resident.person, days.value[0]!, days.value[7]!),
        getAvailability(home, resident.person),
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
      const oldRows: AvailabilityEntry[] = legacy
        .filter((entry) => Date.parse(entry.start) < +days.value[7]! && +days.value[0]! < Date.parse(entry.end))
        .map((entry) => ({
          id: entry.id, person: resident.person, name: resident.name, kind: "AVAILABLE",
          interval: { start: entry.start, end: entry.end }, legacyId: entry.id,
        } as AvailabilityEntry));
      return [...rules, ...oldRows];
    }));
    if (current && version === loadVersion) entries.value = rows.flat();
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

function switchHousehold(show: boolean) {
  householdView.value = show;
  activeMode.value = null;
  draft.value = undefined;
}

function timeFields(value: string) {
  const date = new Date(value);
  return {
    date: dateInputValue(date),
    time: `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`,
  };
}

function selected(selection: { kind: "deadline" | "time" | "interval"; start: string; end?: string }) {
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
  draft.value = {
    kind: entry.kind,
    recurrence: entry.recurrence ?? "ONCE",
    firstDate: entry.firstDate ?? occurrenceDate,
    throughDate: entry.throughDate ?? entry.firstDate ?? occurrenceDate,
    startTime: entry.startTime ?? timeFields(entry.interval.start).time,
    endTime: entry.endTime ?? timeFields(entry.interval.end).time,
    endDayOffset: entry.endDayOffset ?? 0,
    allDay: false,
    rule: entry.rule,
    occurrenceDate,
    editScope: entry.recurrence === "WEEKLY" ? "occurrence" : "series",
  };
  activeMode.value = null;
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

function setAllDay(value: boolean) {
  const current = draft.value;
  if (!current) return;
  current.allDay = value;
  if (value) {
    current.startTime = DAY_START;
    current.endTime = DAY_START;
    current.endDayOffset = 1;
  } else {
    current.endDayOffset = 0;
  }
}

function defaultThrough(date: string) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + 28);
  return value.toISOString().slice(0, 10);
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
    timeZone: householdTimezone,
  };
}

async function saveDraft() {
  const current = draft.value;
  if (!current || saving.value) return;
  saving.value = true;
  error.value = "";
  notice.value = "";
  try {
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
    else if (current.rule && current.occurrenceDate) await updateAvailabilityOccurrence({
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

async function refresh() {
  refreshVersion.value++;
  await nextTick();
}
</script>

<template>
  <section class="rs-screen availability">
    <BackLink />
    <header class="heading">
      <div>
        <h1 class="rs-title rs-heading">Availability</h1>
        <p v-if="!showingHousehold" class="description">Choose when you are available for chores.</p>
      </div>
    </header>

    <div class="availability-toolbar panel">
      <div class="week-controls" role="group" aria-label="Choose a week">
        <button class="button button-secondary arrow" type="button" aria-label="Previous week" @click="moveWeek(-1)">‹</button>
        <strong class="week-range rs-heading" aria-live="polite">{{ rangeLabel }}</strong>
        <button class="button button-secondary arrow" type="button" aria-label="Next week" @click="moveWeek(1)">›</button>
      </div>
      <div v-if="canViewHousehold" class="scope" role="group" aria-label="Availability owner">
        <button type="button" class="button" :aria-pressed="!showingHousehold" :disabled="saving" @click="switchHousehold(false)">My availability</button>
        <button type="button" class="button" :aria-pressed="showingHousehold" :disabled="saving" @click="switchHousehold(true)">Household</button>
      </div>
      <div v-if="!showingHousehold" class="availability-modes" role="group" aria-label="Availability editing mode">
        <button type="button" class="mode-available" :aria-pressed="activeMode === 'AVAILABLE'" :disabled="loading || saving || failed" @click="activeMode = activeMode === 'AVAILABLE' ? null : 'AVAILABLE'">Set Availability</button>
        <button type="button" class="mode-unavailable" :aria-pressed="activeMode === 'UNAVAILABLE'" :disabled="loading || saving || failed" @click="activeMode = activeMode === 'UNAVAILABLE' ? null : 'UNAVAILABLE'">Set Unavailability</button>
      </div>
    </div>

    <p v-if="activeMode" class="selection-instructions" role="status">
      Drag on a day to draw {{ activeMode === "AVAILABLE" ? "available" : "unavailable" }} time. On a touch screen, tap to add one hour. Press Escape to stop.
      <QuietAction label="Cancel" @click="activeMode = null" />
    </p>
    <div v-if="notice" class="cw-notice" role="status"><span>{{ notice }}</span><button type="button" aria-label="Dismiss notification" @click="notice = ''">×</button></div>
    <p v-if="error" class="cw-error" role="alert">{{ error }}</p>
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
      @select-time="selected"
      @open-availability="openEntry"
      @open="openLegacy"
    />

    <p v-if="!loading && !entries.length" class="empty-state">No availability has been saved for this week.</p>

    <div v-if="draft" class="cw-overlay" @click.self="draft = undefined">
      <section class="cw-dialog availability-dialog" role="dialog" aria-modal="true" aria-labelledby="availability-dialog-title">
        <header>
          <h2 id="availability-dialog-title">{{ draft.rule ? "Edit availability" : draft.kind === "AVAILABLE" ? "Set availability" : "Set unavailability" }}</h2>
          <button type="button" aria-label="Close" :disabled="saving" @click="draft = undefined">×</button>
        </header>
        <form id="availability-rule-form" class="cw-dialog-body" @submit.prevent="saveDraft">
          <p><strong>{{ weekday.format(new Date(`${draft.firstDate}T12:00:00`)) }}, {{ dateLabel.format(new Date(`${draft.firstDate}T12:00:00`)) }}</strong></p>
          <div class="availability-times">
            <label>Start <input v-model="draft.startTime" type="time" step="900" required :disabled="saving || draft.allDay" /></label>
            <label>End <input v-model="draft.endTime" type="time" step="900" required :disabled="saving || draft.allDay" /></label>
          </div>
          <label v-if="!draft.allDay" class="check-row"><input :checked="draft.endDayOffset === 1" type="checkbox" :disabled="saving" @change="draft.endDayOffset = ($event.target as HTMLInputElement).checked ? 1 : 0" /> End time is on the next day</label>
          <label class="check-row"><input :checked="draft.allDay" type="checkbox" :disabled="saving" @change="setAllDay(($event.target as HTMLInputElement).checked)" /> All day</label>
          <fieldset v-if="draft.rule && draft.recurrence === 'WEEKLY'" class="edit-scope">
            <legend>Apply changes to</legend>
            <label><input v-model="draft.editScope" type="radio" value="occurrence" /> This occurrence</label>
            <label><input v-model="draft.editScope" type="radio" value="series" /> Entire series</label>
          </fieldset>
          <template v-else-if="!draft.rule">
            <label class="check-row"><input v-model="draft.recurrence" type="checkbox" true-value="WEEKLY" false-value="ONCE" /> Repeat this availability every week?</label>
            <div v-if="draft.recurrence === 'WEEKLY'" class="recurrence-fields">
              <p>Repeats every {{ weekday.format(new Date(`${draft.firstDate}T12:00:00`)) }}</p>
              <label>Start date <input v-model="draft.firstDate" type="date" required :disabled="saving" /></label>
              <label>End date <input v-model="draft.throughDate" type="date" :min="draft.firstDate" required :disabled="saving" /></label>
            </div>
          </template>
          <p v-if="draft.legacyId" class="cw-error">This older entry can be removed. Add a new rule to replace it.</p>
        </form>
        <footer>
          <button v-if="draft.rule || draft.legacyId" class="cw-danger-icon" type="button" aria-label="Delete availability" :disabled="saving" @click="removeDraft">Remove</button>
          <QuietAction label="Cancel" :disabled="saving" @click="draft = undefined" />
          <button class="cw-primary" type="submit" form="availability-rule-form" :disabled="saving || Boolean(draft.legacyId)">{{ saving ? "Saving…" : draft.rule ? "Save" : "Create" }}</button>
        </footer>
      </section>
    </div>
    <ConfirmDialog ref="confirm" />
  </section>
</template>

<style scoped>
.heading,
.availability-toolbar,
.week-controls,
.availability-modes,
.scope {
  display: flex;
  align-items: center;
  gap: .6rem;
}

.heading,
.availability-toolbar {
  justify-content: space-between;
}

.availability-toolbar {
  flex-wrap: wrap;
  padding: .65rem .75rem;
}

.week-range {
  min-width: 15rem;
  text-align: center;
  font-size: 1rem;
}

.arrow {
  min-width: 2.5rem;
  padding-inline: .45rem;
  font-size: 1.2rem;
}

.scope,
.availability-modes {
  flex-wrap: wrap;
}

.scope .button,
.availability-modes button {
  border: 0;
  border-radius: 1.2rem;
  padding: .45rem .8rem;
  background: var(--paper-wash);
  color: var(--rs-ink);
}

.availability-modes .mode-available[aria-pressed="true"] {
  background: #cdebd0;
  color: #185c2b;
}

.availability-modes .mode-unavailable[aria-pressed="true"] {
  background: #f4d0cc;
  color: #8c241e;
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

.availability-times,
.recurrence-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: .7rem;
  margin-block: .75rem;
}

.availability-times label,
.recurrence-fields label {
  display: grid;
  gap: .25rem;
}

.availability-times input,
.recurrence-fields input {
  width: 100%;
}

.check-row,
.edit-scope label {
  display: flex;
  align-items: center;
  gap: .45rem;
  margin-top: .55rem;
}

.edit-scope {
  border: 1px solid #d2b994;
  margin: .75rem 0 0;
  padding: .5rem .75rem;
}

@media (max-width: 650px) {
  .availability-toolbar,
  .week-controls,
  .availability-modes {
    width: 100%;
  }

  .week-controls {
    justify-content: space-between;
  }

  .week-range {
    min-width: 0;
    flex: 1;
  }

  .availability-modes button {
    flex: 1;
  }

  .availability-times,
  .recurrence-fields {
    grid-template-columns: 1fr;
  }
}
</style>
