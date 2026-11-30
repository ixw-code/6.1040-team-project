<script setup lang="ts">
import { computed, ref } from "vue";
import { pinOffset, tilt } from "../../components/resident/display.ts";
import StickyNote from "../../components/ui/StickyNote.vue";
import {
  DAY_MS,
  HOUR_MS,
  dayFraction,
  compactNoteLines,
  deadlinesForWeek,
  layoutWeek,
  scrollNearNow,
  todayIndex,
} from "./weekLayout.ts";

type Row = {
  id: string;
  name: string;
  assigneeName: string;
  interval: { start: string; end: string } | null;
  deadline: string | null;
  color: string;
  state: { label: string; icon: string; muted: boolean; overdue: boolean };
};

const props = defineProps<{ days: Date[]; now: Date; rows: Row[] }>();
const emit = defineEmits<{ open: [id: string] }>();
const timeline = ref<HTMLElement>();
const hourHeight = 48;
const height = 24 * hourHeight;
const hour = new Intl.DateTimeFormat(undefined, { hour: "numeric" });
const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const date = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const due = new Intl.DateTimeFormat(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
const today = computed(() => todayIndex(props.days, props.now));
const segments = computed(() => layoutWeek(props.rows, props.days));
const pins = computed(() => deadlinesForWeek(props.rows, props.days));
const pinsByDay = computed(() =>
  props.days.slice(0, 7).map((_, day) => pins.value.filter((pin) => pin.day === day)),
);
const rowsById = computed(() => new Map(props.rows.map((row) => [row.id, row])));
const notesByDay = computed(() =>
  segments.value.map((daySegments, day) =>
    daySegments.flatMap((segment, index) => {
      const row = rowsById.value.get(segment.id);
      if (!row) return [];
      return [
        {
          id: segment.id,
          color: row.color,
          state: row.state,
          style: noteStyle(segment, day, index),
          tilt: calendarTilt(segment.id),
          label: [
            segment.name,
            timeLabel(segment.start, segment.end),
            row.assigneeName,
            row.state.label,
          ].join(", "),
          lines: noteLines(segment, day, row),
        },
      ];
    }),
  ),
);
const ticksByDay = computed(() => props.days.slice(0, 7).map((_, index) => unusualHours(index)));
const hours = computed(() =>
  Array.from({ length: 24 }, (_, index) => {
    const wall = new Date(2027, 0, 15, index);
    return hour.format(wall);
  }),
);

function fraction(value: Date | number, day: number) {
  return dayFraction(value, props.days[day], props.days[day + 1]);
}

function unusualHours(day: number) {
  const duration = +props.days[day + 1] - +props.days[day];
  if (duration === DAY_MS) return [];
  return Array.from({ length: Math.ceil(duration / HOUR_MS) }, (_, i) => {
    const instant = new Date(+props.days[day] + i * HOUR_MS);
    return { top: ((i * HOUR_MS) / duration) * 100, label: hour.format(instant) };
  });
}

function noteStyle(segment: (typeof segments.value)[number][number], day: number, index: number) {
  const overlap = segment.lanes === 1 ? 0 : 0.1;
  const step = 100 / (segment.lanes + overlap);
  return {
    top: `${fraction(segment.start, day) * 100}%`,
    height: `${(fraction(segment.end, day) - fraction(segment.start, day)) * 100}%`,
    left: `${segment.lane * step}%`,
    width: `${step * (1 + overlap)}%`,
    zIndex: index + 1,
  };
}

function calendarTilt(id: string) {
  return `${(Number.parseFloat(tilt(id)) || 0.6) * 2.5}deg`;
}

function noteLines(segment: (typeof segments.value)[number][number], day: number, row: Row) {
  const noteHeight = Math.max(18, (fraction(segment.end, day) - fraction(segment.start, day)) * height);
  const availableLines = Math.floor((noteHeight - 4) / 14);
  return compactNoteLines(
    [segment.name, timeLabel(segment.start, segment.end), row.assigneeName, row.state.label],
    availableLines,
  );
}

function pinStyle(pin: (typeof pins.value)[number]) {
  const maxSlot = Math.max(1, ...pinsByDay.value[pin.day].map(({ slot }) => slot));
  const proportion = pin.slot / maxSlot;
  return {
    top: `${fraction(pin.time, pin.day) * 100}%`,
    right: `min(${pin.slot * 25 + 2}px, calc(${proportion * 100}% + ${2 - proportion * 26}px))`,
    background: pin.task.color,
  };
}

function timeLabel(start: number, end: number) {
  return time.formatRange(start, end);
}

function scrollToNow() {
  if (!timeline.value || today.value < 0) return;
  const day = today.value;
  const hoursInDay = (+props.days[day + 1] - +props.days[day]) / HOUR_MS;
  timeline.value.scrollTop = scrollNearNow(fraction(props.now, day), height, hoursInDay);
}

function scrollToTop() {
  if (timeline.value) timeline.value.scrollTop = 0;
}

defineExpose({ scrollToNow, scrollToTop });
</script>

<template>
  <div class="week-board">
    <div ref="timeline" class="week-scroll" role="region" aria-label="Weekly schedule timeline" tabindex="0">
      <div class="week-grid" :style="{ '--day-height': `${height}px`, '--hour-height': `${hourHeight}px` }">
        <div class="time-heading">Time</div>
        <div
          v-for="(day, index) in days.slice(0, 7)"
          :key="day.getTime()"
          class="day-heading"
          :class="{ today: index === today }"
          :aria-current="index === today ? 'date' : undefined"
        >
          <span v-if="index === today" class="today-dot" aria-hidden="true"></span>
          <strong>{{ weekday.format(day) }}</strong>
          <span>{{ date.format(day) }}</span>
        </div>
        <div class="hour-rail" aria-hidden="true">
          <div v-for="label in hours" :key="label">{{ label }}</div>
        </div>
        <div
          v-for="(day, index) in days.slice(0, 7)"
          :key="`timeline-${day.getTime()}`"
          class="day-track"
          :class="{ today: index === today, 'dst-day': ticksByDay[index].length }"
        >
          <span
            v-for="tick in ticksByDay[index]"
            :key="tick.top"
            class="dst-tick"
            :style="{ top: `${tick.top}%` }"
            aria-hidden="true"
            >{{ tick.label }}</span
          >
          <div class="day-notes">
            <div v-for="note in notesByDay[index]" :key="note.id" class="note-slot" :style="note.style">
              <StickyNote
                clickable
                :color="note.color"
                class="week-note"
                :tilt="note.tilt"
                :pin-key="note.id"
                :class="{ muted: note.state.muted, overdue: note.state.overdue }"
                :label="note.label"
                @open="emit('open', note.id)"
              >
                <span class="status-mark" aria-hidden="true">{{ note.state.icon }}</span>
                <span
                  v-for="(line, lineIndex) in note.lines"
                  :key="lineIndex"
                  class="note-line"
                  :class="{ 'note-title': lineIndex === 0 }"
                  >{{ line }}</span
                >
              </StickyNote>
            </div>
          </div>
          <button
            v-for="pin in pinsByDay[index]"
            :key="pin.task.id"
            type="button"
            class="deadline-pin"
            :style="pinStyle(pin)"
            :aria-label="`Deadline ${pin.number}: ${pin.task.name}, ${due.format(pin.time)}`"
            @click="emit('open', pin.task.id)"
          >
            {{ pin.number }}
          </button>
          <div
            v-if="index === today"
            class="now-line"
            :style="{ top: `${fraction(now, index) * 100}%` }"
            aria-label="Current time"
          ></div>
        </div>
      </div>
    </div>
    <aside
      class="week-deadlines cw-pin-paper"
      :style="{ '--pin-offset': pinOffset('calendar-deadlines') }"
      aria-labelledby="calendar-deadlines"
    >
      <h2 id="calendar-deadlines">Deadlines</h2>
      <p v-if="!pins.length">No deadline-only tasks this week.</p>
      <ol v-else class="deadline-list">
        <li v-for="pin in pins" :key="pin.task.id">
          <button type="button" @click="emit('open', pin.task.id)">
            <span class="deadline-number" :style="{ background: pin.task.color }">{{ pin.number }}</span>
            <span>
              <strong>{{ pin.task.name }}</strong>
              <time :datetime="pin.task.deadline!">{{ due.format(pin.time) }}</time>
              <small
                >{{ pin.task.state.label
                }}<template v-if="pin.task.assigneeName === 'Unassigned'"> · Unassigned</template></small
              >
            </span>
          </button>
        </li>
      </ol>
    </aside>
  </div>
</template>

<style scoped>
.week-board {
  --timeline-height: clamp(400px, 67dvh, 760px);
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(155px, 15%);
  gap: 12px;
  min-width: 0;
}
.week-scroll {
  /* Keep weekday headers below dialogs and stop scroll chaining. */
  isolation: isolate;
  overscroll-behavior: none;
  min-width: 0;
  height: var(--timeline-height);
  overflow: auto;
  border: 1px solid #75542d;
  border-radius: 8px;
  background: #fff8e947;
}
.week-grid {
  display: grid;
  grid-template-columns: 52px repeat(7, minmax(104px, 1fr));
  grid-template-rows: 52px var(--day-height);
  min-width: 780px;
}
.time-heading,
.day-heading {
  position: sticky;
  top: 0;
  z-index: 30;
  display: grid;
  align-content: center;
  justify-items: center;
  border: 1px solid #dbc8aa;
  background: #fff4df;
}
.day-heading {
  font-family: "Patrick Hand", cursive;
  line-height: 1.1;
}
.day-heading.today {
  background: #f7e1b1;
}
.today-dot {
  position: absolute;
  top: 3px;
  left: 50%;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #b34233;
  transform: translateX(-50%);
}
.hour-rail {
  display: grid;
  grid-template-rows: repeat(24, 1fr);
  text-align: center;
  background: #fff4df;
}
.hour-rail div {
  border-block-start: 1px solid #dbc8aa;
  font-size: 0.82rem;
}
.day-track {
  position: relative;
  min-width: 0;
  isolation: isolate;
  border-inline-start: 1px solid #80603e55;
  background: repeating-linear-gradient(to bottom, #72533766 0 1px, transparent 1px var(--hour-height));
}
.day-track.today {
  background-color: #fff1b050;
}
.day-track.dst-day {
  background-image: none;
}
.dst-tick {
  position: absolute;
  inset-inline: 0;
  border-block-start: 1px solid #72533766;
  font-size: 0.7rem;
  color: #4b392b;
}
.day-notes {
  position: absolute;
  inset: 0 4px;
  z-index: 1;
}
.note-slot {
  position: absolute;
  min-height: 18px;
}
.note-slot:hover,
.note-slot:focus-within {
  z-index: 2000 !important;
}
.week-note {
  --rs-pin: #b34233;
  height: 100%;
  min-height: 0;
  gap: 0;
  padding: 2px 6px;
  color: #241b13;
  font-size: 0.88rem;
  line-height: 14px;
}
.week-note :deep(.pin) {
  top: -5px;
  margin-left: -5.5px;
  width: 11px;
  height: 11px;
}
.note-line {
  display: block;
  align-self: stretch;
  flex: none;
  overflow: hidden;
  white-space: nowrap;
}
.note-title {
  padding-right: 12px;
  font-weight: 700;
}
.status-mark {
  position: absolute;
  top: 2px;
  right: 4px;
  font-weight: 700;
}
.week-note.muted {
  filter: saturate(0.62);
}
.week-note.overdue {
  box-shadow:
    inset 3px 0 #9a3f38,
    0 3px 7px #0005;
}
.deadline-pin,
.deadline-number {
  display: inline-grid;
  place-items: center;
  min-width: 23px;
  height: 23px;
  padding: 0 3px;
  border: 1px solid #795e44;
  border-radius: 50%;
  color: #352519;
  font-size: 0.75rem;
  font-weight: 700;
}
.deadline-pin {
  position: absolute;
  z-index: 3;
  transform: translateY(-10%);
  box-shadow: 0 2px 3px #0005;
}
.deadline-pin:hover,
.deadline-pin:focus-visible {
  z-index: 4;
}
.now-line {
  position: absolute;
  z-index: 2;
  inset-inline: 0;
  height: 2px;
  background: #ad382d;
  pointer-events: none;
}
.week-deadlines {
  --paper-angle: 0.4deg;
  display: flex;
  flex-direction: column;
  max-height: var(--timeline-height);
  padding: 12px;
}
.deadline-list {
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
}
.week-deadlines h2 {
  margin-bottom: 8px;
  font-family: "Patrick Hand", cursive;
}
.week-deadlines li + li {
  border-top: 1px solid #e3d5c2;
}
.week-deadlines button {
  display: flex;
  align-items: flex-start;
  width: 100%;
  gap: 6px;
  border: 0;
  padding: 8px 0;
  background: none;
  color: #352519;
  text-align: left;
}
.week-deadlines button:hover strong {
  text-decoration: underline;
}
.week-deadlines time,
.week-deadlines small {
  display: block;
}
@media (max-width: 760px) {
  .week-grid {
    grid-template-columns: 52px repeat(7, minmax(132px, 1fr));
    min-width: 976px;
  }
  .week-board {
    grid-template-columns: minmax(0, 1fr);
  }
  .week-deadlines {
    max-height: 320px;
  }
  .week-scroll {
    height: min(500px, 63dvh);
  }
}
</style>
