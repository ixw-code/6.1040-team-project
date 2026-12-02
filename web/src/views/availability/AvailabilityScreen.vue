<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import BackLink from "../../components/navigation/BackLink.vue";
import ConfirmDialog from "../../components/ui/ConfirmDialog.vue";
import StickyNote from "../../components/ui/StickyNote.vue";
import { formatDate, formatDateTime, startOfDay } from "../../components/resident/display.ts";
import { addAvailability, getAvailability, getPeople, removeAvailability } from "../../api/resident.ts";
import { useSession } from "../../composables/useSession.ts";
import type { AvailabilityBlock } from "../../types/resident.ts";
import { localDays, startOfWeek } from "../schedule/weekLayout.ts";
import {
  availabilityIntervals, dateInputValue, DAY_END, DAY_START, defaultRepeatEnd, isAllDayAvailability, type AvailabilityDraft,
} from "./availabilityTiming.ts";

const props = defineProps<{ canViewHousehold?: boolean }>();
const { household, me } = useSession();
const today = startOfDay(new Date());
const thisWeek = startOfWeek(today);
const week = ref(thisWeek);
const days = computed(() => localDays(week.value));
const householdView = ref(false);
const showingHousehold = computed(() => Boolean(props.canViewHousehold && householdView.value));

type Entry = AvailabilityBlock & { name: string };
const entries = ref<Entry[]>([]);
const loading = ref(true);
const loadFailed = ref(false);
const reload = ref(0);
const saving = ref(false);
const progress = ref("");
const announcement = ref("");
const changeError = ref("");
const formError = ref("");
const draft = ref<AvailabilityDraft>();
const addButton = ref<InstanceType<typeof StickyNote>>();
const dateInput = ref<HTMLInputElement>();
const confirmation = ref<InstanceType<typeof ConfirmDialog>>();
let mounted = true;
onBeforeUnmount(() => { mounted = false; });

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long" });
const weekFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
const clock = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const weeklyLabel = computed(() => {
  const date = new Date(`${draft.value?.date}T12:00`);
  return Number.isFinite(+date) ? `Weekly on ${weekday.format(date)}` : "Weekly";
});
const agenda = computed(() => {
  const sorted = [...entries.value].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  return days.value.slice(0, 7).map((day, index) => ({
    day,
    entries: sorted.filter((entry) => {
      const start = Date.parse(entry.start);
      return (start >= +day || index === 0) && start < +days.value[index + 1]! && Date.parse(entry.end) > +day;
    }),
  })).filter((group) => group.entries.length);
});

watch([showingHousehold, reload], async ([showAll], _, onCleanup) => {
  const home = household.value;
  const user = me.value;
  if (!home || !user) return;

  let current = true;
  onCleanup(() => { current = false; });
  loading.value = true;
  loadFailed.value = false;
  try {
    const members = showAll ? await getPeople() : [{ id: user.user, name: user.username }];
    if (!current) return;
    const results = await Promise.all(members.map(async ({ id, name }) => {
      const availability = await getAvailability(home, id);
      return availability.map(block => ({ ...block, name: id === user.user ? "You" : name }));
    }));
    if (current) entries.value = results.flat();
  } catch {
    if (current) loadFailed.value = true;
  } finally {
    if (current) loading.value = false;
  }
}, { immediate: true });

watch([() => draft.value?.date, () => draft.value?.repeat], () => {
  const input = draft.value;
  if (input?.date && input.repeat !== "once" && input.through < input.date) {
    input.through = defaultRepeatEnd(input.date);
  }
});

function showHousehold(show: boolean) {
  if (showingHousehold.value === show) return;
  householdView.value = show;
  draft.value = undefined;
  announcement.value = "";
  changeError.value = "";
}

function moveWeek(amount: number) {
  const date = week.value;
  week.value = new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount * 7);
}

function timeLabel(entry: AvailabilityBlock) {
  const start = new Date(entry.start);
  const end = new Date(entry.end);
  if (isAllDayAvailability(start, end)) return "All day";
  return +startOfDay(start) === +startOfDay(end)
    ? clock.formatRange(start, end)
    : `${formatDateTime(entry.start)} – ${formatDateTime(entry.end)}`;
}

function openForm() {
  const day = +week.value === +thisWeek ? today : week.value;
  draft.value = { date: dateInputValue(day), start: DAY_START, end: DAY_END, repeat: "once", through: "" };
  formError.value = "";
  changeError.value = "";
  announcement.value = "";
  void nextTick(() => dateInput.value?.focus());
}

function closeForm() {
  draft.value = undefined;
  void nextTick(() => addButton.value?.focus());
}

async function save() {
  const input = draft.value;
  const user = me.value;
  const home = household.value;
  if (!input || !user || !home || saving.value) return;

  formError.value = "";
  let intervals;
  try {
    intervals = availabilityIntervals(input);
  } catch (error) {
    formError.value = error instanceof Error ? error.message : "Enter a valid date and times.";
    return;
  }

  saving.value = true;
  let saved = 0;
  try {
    const existing = await getAvailability(home, user.user);
    const key = (interval: { start: string; end: string }) => `${Date.parse(interval.start)}/${Date.parse(interval.end)}`;
    const known = new Set(existing.map(key));
    const pending = intervals.filter(interval => !known.has(key(interval)));
    if (mounted) entries.value = existing.map(entry => ({ ...entry, name: "You" }));
    if (!pending.length) {
      formError.value = intervals.length === 1 ? "You already saved this time." : "You already saved these times.";
      return;
    }
    for (const interval of pending) {
      progress.value = pending.length === 1 ? "" : `Saving ${saved + 1} of ${pending.length}…`;
      const added = await addAvailability(home, user.user, interval);
      saved++;
      if (mounted) entries.value.push({ ...added, name: "You" });
    }
    if (!mounted) return;
    week.value = startOfWeek(new Date(pending[0]!.start));
    announcement.value = saved === 1 ? "Availability added." : `Availability added for ${saved} days.`;
    closeForm();
  } catch {
    formError.value = saved
      ? `Saved ${saved} of the new times. Save again to add the remaining dates.`
      : "Couldn't save availability. Try again.";
  } finally {
    progress.value = "";
    saving.value = false;
  }
}

async function remove(entry: Entry) {
  if (saving.value || showingHousehold.value || entry.personId !== me.value?.user) return;
  const confirmed = await confirmation.value?.ask({
    title: "Remove this time?",
    message: `${weekday.format(new Date(entry.start))}, ${formatDate(entry.start)} · ${timeLabel(entry)}. Chores that were automatically assigned during this time may become unassigned.`,
    action: "Remove time",
    destructive: true,
  });
  if (!confirmed || !mounted) return;

  saving.value = true;
  announcement.value = "";
  changeError.value = "";
  try {
    const freed = await removeAvailability(household.value, entry.personId, entry.id);
    if (!mounted) return;
    entries.value = entries.value.filter(item => item.id !== entry.id);
    announcement.value = freed
      ? `Availability removed. ${freed} ${freed === 1 ? "chore was" : "chores were"} unassigned.`
      : "Availability removed.";
    void nextTick(() => addButton.value?.focus());
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      entries.value = entries.value.filter(item => item.id !== entry.id);
      announcement.value = "That time is already gone.";
      void nextTick(() => addButton.value?.focus());
    } else {
      changeError.value = "Couldn't remove that time. Try again.";
    }
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <section class="rs-screen availability">
    <BackLink />
    <header class="heading">
      <div>
        <h1 class="rs-title rs-heading">Availability</h1>
        <p v-if="!showingHousehold" class="description">Add the times you’re free for chores.</p>
      </div>
      <StickyNote
        v-if="!showingHousehold"
        ref="addButton"
        compact
        clickable
        color="var(--rs-submitted)"
        tilt="-0.8deg"
        pin-key="availability-add"
        :disabled="loading || loadFailed || saving"
        :aria-expanded="Boolean(draft)"
        @open="draft ? closeForm() : openForm()"
      >+ Add time</StickyNote>
    </header>

    <form v-if="draft" class="panel add-form" @input="formError = ''" @submit.prevent="save">
      <h2 class="rs-heading">Add available time</h2>
      <div class="fields">
        <label>Date <input ref="dateInput" v-model="draft.date" type="date" class="paper-input" required :disabled="saving" /></label>
        <div class="repeat-field">
          <label for="availability-repeat">Repeat</label>
          <select id="availability-repeat" class="paper-input" v-model="draft.repeat" :disabled="saving">
            <option value="once">One time</option>
            <option value="daily">Every day</option>
            <option value="weekly">{{ weeklyLabel }}</option>
          </select>
        </div>
        <label v-if="draft.repeat !== 'once'">
          Repeat through
          <input v-model="draft.through" type="date" class="paper-input" :min="draft.date" required :disabled="saving" />
        </label>
      </div>
      <fieldset class="time-window">
        <legend>Time window <span v-if="draft.start === DAY_START && draft.end === DAY_END">All day</span></legend>
        <div class="fields time-fields">
          <label>Start time <input v-model="draft.start" type="time" class="paper-input" required :disabled="saving" /></label>
          <label>End time <input v-model="draft.end" type="time" class="paper-input" required :disabled="saving" /></label>
        </div>
      </fieldset>
      <p v-if="formError" class="field-error" role="alert">{{ formError }}</p>
      <div class="actions">
        <button class="button button-secondary" type="button" :disabled="saving" @click="closeForm">Cancel</button>
        <button class="button button-primary" type="submit" :disabled="saving">{{ saving ? progress || "Saving…" : "Save time" }}</button>
      </div>
    </form>

    <div class="panel week-toolbar">
      <div class="week-controls" role="group" aria-label="Choose a week">
        <button class="button button-secondary arrow" type="button" aria-label="Previous week" @click="moveWeek(-1)">‹</button>
        <strong class="week-range rs-heading" aria-live="polite">{{ weekFormat.formatRange(days[0]!, days[6]!) }}</strong>
        <button class="button button-secondary arrow" type="button" aria-label="Next week" @click="moveWeek(1)">›</button>
        <button v-if="+week !== +thisWeek" class="button button-secondary" type="button" @click="week = thisWeek">This week</button>
      </div>
      <div v-if="canViewHousehold" class="scope" role="group" aria-label="Show availability for">
        <button type="button" class="button" :aria-pressed="!showingHousehold" :disabled="saving" @click="showHousehold(false)">My availability</button>
        <button type="button" class="button" :aria-pressed="Boolean(showingHousehold)" :disabled="saving" @click="showHousehold(true)">Household</button>
      </div>
    </div>

    <p class="feedback" :class="{ 'visually-hidden': !announcement }" role="status">{{ announcement }}</p>
    <p v-if="changeError" class="panel message field-error" role="alert">{{ changeError }}</p>
    <p v-if="loading" class="panel message" role="status">Loading availability…</p>
    <div v-else-if="loadFailed" class="panel message">
      <p role="alert">Couldn't load availability.</p>
      <button type="button" class="button button-secondary" @click="reload++">Try again</button>
    </div>
    <div v-else-if="!agenda.length" class="panel message empty">
      <h2 class="rs-heading">No availability this week</h2>
    </div>

    <section v-for="group in !loading && !loadFailed ? agenda : []" :key="+group.day" class="panel day-card">
      <h2 class="rs-heading">{{ weekday.format(group.day) }} <span>{{ formatDate(group.day) }}</span></h2>
      <ul>
        <li v-for="entry in group.entries" :key="entry.id" class="entry">
          <div>
            <span v-if="showingHousehold" class="person">{{ entry.name }}</span>
            <strong>{{ timeLabel(entry) }}</strong>
          </div>
          <StickyNote
            v-if="!showingHousehold"
            class="remove-note"
            compact
            clickable
            color="var(--rs-redo)"
            tilt="0.65deg"
            :pin-key="entry.id"
            :label="`Remove ${weekday.format(group.day)}, ${timeLabel(entry)}`"
            :disabled="saving"
            @open="remove(entry)"
          >Remove</StickyNote>
        </li>
      </ul>
    </section>
    <ConfirmDialog ref="confirmation" />
  </section>
</template>

<style scoped>
.heading, .week-toolbar, .week-controls, .actions, .entry { display: flex; align-items: center; gap: .65rem; }
.heading, .week-toolbar, .entry { justify-content: space-between; }
.heading, .week-toolbar, .week-controls { flex-wrap: wrap; }
.description { margin-top: .35rem; }
.week-toolbar { padding: .65rem .75rem; }
.week-range { font-size: 1.1rem; }
.arrow { min-width: 2.5rem; padding-inline: .45rem; font-size: 1.25rem; }
.scope { display: flex; flex-wrap: wrap; gap: .2rem; padding: .2rem; border-radius: .65rem; background: var(--paper-wash); }
.scope .button { color: var(--rs-ink); background: transparent; }
.scope .button[aria-pressed="true"] { color: var(--rs-tab); background: var(--rs-ink); }
.add-form, .message, .day-card { padding: 1rem; min-width: 0; }
.add-form h2, .day-card h2, .empty h2 { font-size: 1.35rem; }
.fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr)); gap: .65rem; margin: .65rem 0; }
.fields label, .repeat-field { display: grid; align-items: start; gap: .25rem; min-width: 0; font-weight: 500; }
.fields .paper-input { width: 100%; }
.time-window { border: 0; padding: 0; margin: .85rem 0 0; min-width: 0; }
.time-window legend { padding: 0; font-weight: 500; }
.time-window legend span { margin-left: .35rem; padding: .15rem .5rem; border-radius: 1rem; background: var(--paper-wash); color: var(--rs-cork-ink); font-size: .9rem; }
.time-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); max-width: 32rem; margin-top: .45rem; }
.actions { justify-content: flex-end; margin-top: .65rem; }
.feedback:not(:empty) { padding: .55rem .85rem; background: var(--paper-wash); color: var(--rs-cork-ink); border-radius: .35rem; font-weight: 500; }
.message .button { margin-top: .45rem; }
.day-card h2 span { margin-left: .3rem; color: var(--muted); font-size: .9rem; font-variant-caps: normal; letter-spacing: 0; }
.entry { padding: .5rem 0; }
.entry .remove-note { flex-shrink: 0; color: var(--red); }
.entry + .entry { border-top: 1px solid var(--rule); }
.day-card ul { margin-top: .55rem; }
.person { display: block; color: var(--muted); font-size: .92rem; }
</style>
