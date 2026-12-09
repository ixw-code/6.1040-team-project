<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import { pinOffset, tilt } from "../../components/resident/display.ts";
import StickyNote from "../../components/ui/StickyNote.vue";
import {
  DAY_MS,
  HOUR_MS,
  dayFraction,
  compactNoteLines,
  deadlinesForWeek,
  layoutWeek,
  layoutBanners,
  scrollNearNow,
  todayIndex,
  proposeInterval,
  snapToQuarterHour,
  dragThresholdPassed,
  resizeInterval,
  selectionTimeAtPosition,
  selectedInterval,
} from "./weekLayout.ts";

type Row = {
  id: string;
  name: string;
  assigneeName: string;
  assignmentLabel?: "Manual" | "Auto";
  interval: { start: string; end: string } | null;
  deadline: string | null;
  color: string;
  state: { label: string; icon: string; muted: boolean; overdue: boolean };
  editable: boolean;
};

type SelectionMode = "normal" | "task-create" | "task-edit-start" | "task-edit-end" | "task-edit-deadline" | "availability-available" | "availability-unavailable";
type AvailabilityNote = { id: string; kind: "AVAILABLE" | "UNAVAILABLE"; interval: { start: string; end: string }; label?: string; occurrenceDate?: string };
const props = withDefaults(defineProps<{
  days: Date[];
  now: Date;
  rows: Row[];
  selectionMode?: SelectionMode;
  availabilityNotes?: AvailabilityNote[];
  showDeadlines?: boolean;
  showBanners?: boolean;
  inspectAvailability?: boolean;
}>(), { selectionMode: "normal", availabilityNotes: () => [], showDeadlines: true, showBanners: true });
const emit = defineEmits<{
  open: [id: string];
  reschedule: [id: string, interval: { start: string; end: string }];
  selectTime: [selection: { kind: "deadline" | "time" | "interval"; start: string; end?: string }];
  openAvailability: [id: string, occurrenceDate: string];
  editAvailability: [selection: { id: string; occurrenceDate: string; interval: { start: string; end: string } }];
  hoverAvailability: [instant: number | undefined];
}>();
const timeline = ref<HTMLElement>();
const hourHeight = 48;
const height = 24 * hourHeight;
const drag = ref<{ id: string; pointerId: number; x: number; y: number; start: number; end: number; grabOffset: number; mode: "move" | "resize-start" | "resize-end"; sourceDay: number; day: number; moved: boolean; proposed?: { start: string; end: string } }>();
const dragThreshold = 6;
let suppressClick = false;
const selection = ref<{ pointerId: number; day: number; x: number; y: number; start: number; current: number; moved: boolean }>();
const availabilityDrag = ref<{ pointerId: number; id: string; kind: AvailabilityNote["kind"]; occurrenceDate: string; start: number; end: number; originalStart: number; originalEnd: number; mode: "move" | "resize-start" | "resize-end"; sourceDay: number; grabOffset: number; x: number; y: number; moved: boolean }>();
const hover = ref<{ day: number; time: number }>();
const hour = new Intl.DateTimeFormat(undefined, { hour: "numeric" });
const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const date = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const due = new Intl.DateTimeFormat(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
const selectionDateTime = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const selectionClock = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const today = computed(() => todayIndex(props.days, props.now));
const segments = computed(() => layoutWeek(props.rows, props.days));
const banners = computed(() =>
  layoutBanners(props.rows, props.days).map(({ task, start, end, startDay, endDay, lane }) => ({
    id: task.id,
    name: task.name,
    start,
    end,
    startDay,
    endDay,
    lane,
    color: task.color,
    state: task.state,
    status: prominentStatus(task.state, false),
    assignmentLabel: task.assignmentLabel,
    label: [task.name, timeLabel(start, end), task.assigneeName, task.state.label].join(", "),
    tilt: calendarTilt(task.id + ":" + (task.interval?.start ?? start)),
  })),
);
const bannerIds = computed(() => new Set(banners.value.map(({ id }) => id)));
const bannerLanes = computed(() => Math.max(1, ...banners.value.map(({ lane }) => lane + 1)));
const pins = computed(() => deadlinesForWeek(props.rows, props.days));
const pinsByDay = computed(() =>
  props.days.slice(0, 7).map((_, day) => pins.value.filter((pin) => pin.day === day)),
);
const rowsById = computed(() => new Map(props.rows.map((row) => [row.id, row])));
function prominentStatus(state: Row["state"], showSymbol = true) {
  if (state.icon === "✓") return { label: "Completed", symbol: showSymbol ? "✓" : "", kind: "complete" };
  if (state.icon === "◷") return { label: "Awaiting approval", symbol: showSymbol ? "◷" : "", kind: "awaiting" };
  if (state.icon === "↻") return { label: "Rejected / Redo", symbol: showSymbol ? "↻" : "", kind: "rejected" };
  return undefined;
}
const notesByDay = computed(() =>
  segments.value.map((daySegments, day) =>
    daySegments.flatMap((segment, index) => {
      if (bannerIds.value.has(segment.id)) return [];
      const row = rowsById.value.get(segment.id);
      if (!row) return [];
      return [
        {
          id: segment.id,
          color: row.color,
          state: row.state,
          status: prominentStatus(
            row.state,
            (fraction(segment.end, day) - fraction(segment.start, day)) * height >= 54,
          ),
          editable: row.editable,
          assignmentLabel: row.assignmentLabel,
          style: noteStyle(segment, day, index),
          tilt: calendarTilt(`${segment.id}:${row.interval?.start ?? segment.start}`),
          label: [
            segment.name,
            timeLabel(segment.start, segment.end),
            row.assigneeName,
            row.state.label,
            row.assignmentLabel,
          ].filter(Boolean).join(", "),
          lines: noteLines(segment, day, row),
        },
      ];
    }),
  ),
);
const availabilityByDay = computed(() => props.days.slice(0, 7).map((day, index) => {
  const next = props.days[index + 1]!;
  return props.availabilityNotes.flatMap((note) => {
    const start = Math.max(+day, Date.parse(note.interval.start));
    const end = Math.min(+next, Date.parse(note.interval.end));
    if (start >= end) return [];
    return [{
      ...note,
      occurrenceDate: note.occurrenceDate ?? localDateKey(new Date(note.interval.start)),
      style: {
        top: `${fraction(start, index) * 100}%`,
        height: `${(fraction(end, index) - fraction(start, index)) * 100}%`,
      },
      label: note.label ?? (note.kind === "AVAILABLE" ? "Available" : "Unavailable"),
    }];
  });
}));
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

function availabilityDragPreview(day: number) {
  const active = availabilityDrag.value;
  if (!active?.moved) return;
  const start = Math.max(+props.days[day]!, active.start);
  const end = Math.min(+props.days[day + 1]!, active.end);
  if (start >= end) return;
  return {
    top: `${fraction(start, day) * 100}%`,
    height: `${(fraction(end, day) - fraction(start, day)) * 100}%`,
  };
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
  return `${(Number.parseFloat(tilt(id)) || 0.5) * 2}deg`;
}

function localDateKey(value: Date) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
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

function startDrag(event: PointerEvent, note: (typeof notesByDay.value)[number][number]) {
  if (props.selectionMode !== "normal") return;
  if (event.pointerType !== "mouse" || event.button !== 0 || !note.editable) return;
  removeDragListeners();
  const task = rowsById.value.get(note.id);
  if (!task?.interval) return;
  const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const track = (event.currentTarget as HTMLElement).closest(".day-track") as HTMLElement;
  const trackBounds = track.getBoundingClientRect();
  const day = Number(track.dataset.day);
  const fractionAtPointer = (event.clientY - trackBounds.top) / trackBounds.height;
  const pointerTime = +props.days[day] + fractionAtPointer * (+props.days[day + 1] - +props.days[day]);
  const edge = event.clientY - bounds.top;
  const mode = edge < 10 ? "resize-start" : edge > bounds.height - 10 ? "resize-end" : "move";
  drag.value = {
    id: note.id, pointerId: event.pointerId, x: event.clientX, y: event.clientY,
    start: Date.parse(task.interval.start), end: Date.parse(task.interval.end),
    grabOffset: pointerTime - Date.parse(task.interval.start), mode, sourceDay: day, day,
    moved: false,
  };
  window.addEventListener("pointermove", moveDrag);
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", cancelDrag);
  window.addEventListener("blur", cancelDrag);
}

function selectionTime(event: PointerEvent, day: number) {
  const track = event.currentTarget as HTMLElement;
  const bounds = track.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
  const start = props.days[day]!;
  const end = props.days[day + 1]!;
  return selectionTimeAtPosition(start, end, ratio);
}

function hoverTrack(event: PointerEvent, day: number) {
  if (props.selectionMode === "normal" || selection.value) return;
  hover.value = { day, time: selectionTime(event, day) };
}

function startSelection(event: PointerEvent, day: number) {
  const target = event.target as Element;
  if (props.selectionMode === "normal" || event.button !== 0 || target.closest("button, .note-slot, .availability-slot, .sticky-note")) return;
  if (event.pointerType === "mouse" && event.button !== 0) return;
  const time = selectionTime(event, day);

  selection.value = {
    pointerId: event.pointerId, 
    day, 
    x: event.clientX, 
    y: event.clientY,
    start: time, 
    current: time, 
    moved: false
  };
  hover.value = { day, time };
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  event.preventDefault();
}

function moveSelection(event: PointerEvent, day: number) {
  if (props.inspectAvailability) {
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
    const start = +props.days[day]!;
    emit("hoverAvailability", start + ratio * (+props.days[day + 1]! - start));
  }
  if (props.selectionMode === "normal") return;
  const active = selection.value;
  if (!active) {
    hoverTrack(event, day);
    return;
  }
  if (event.pointerId !== active.pointerId || day !== active.day) return;
  if (props.selectionMode === "task-edit-deadline") return;
  if (!active.moved && dragThresholdPassed(active.x, active.y, event.clientX, event.clientY, dragThreshold)) active.moved = true;
  active.current = selectionTime(event, active.day);
  hover.value = { day: active.day, time: active.current };
}

function finishSelection(event: PointerEvent) {
  const active = selection.value;
  if (!active || event.pointerId !== active.pointerId) return;
  selection.value = undefined;
  const mode = props.selectionMode;
  if (mode === "task-create") {
    if (active.moved) {
      const interval = selectedInterval(active.start, active.current);
      if (interval) emit("selectTime", { kind: "interval", ...interval });
    } else emit("selectTime", { kind: "deadline", start: new Date(active.current).toISOString() });
    return;
  }
  if (mode.startsWith("task-edit-")) {
    if (mode !== "task-edit-deadline" && active.moved) {
      const interval = selectedInterval(active.start, active.current);
      if (interval) emit("selectTime", { kind: "interval", ...interval });
      return;
    }
    emit("selectTime", { kind: "time", start: new Date(active.current).toISOString() });
    return;
  }
  if (mode.startsWith("availability-") && active.moved) {
    const interval = selectedInterval(active.start, active.current);
    if (interval) emit("selectTime", { kind: "interval", ...interval });
  } else if (mode.startsWith("availability-") && event.pointerType === "touch") {
    const start = snapToQuarterHour(active.current);
    const end = Math.min(start + 60 * 60_000, +props.days[active.day + 1]!);
    if (end > start) emit("selectTime", { kind: "interval", start: new Date(start).toISOString(), end: new Date(end).toISOString() });
  }
}

function cancelSelection(event?: PointerEvent) {
  if (event && selection.value && event.pointerId !== selection.value.pointerId) return;
  selection.value = undefined;
}

function keySelect(event: KeyboardEvent, day: number) {
  if (props.selectionMode === "normal") return;
  if (!["Enter", " ", "ArrowUp", "ArrowDown"].includes(event.key)) return;
  event.preventDefault();
  const dayStart = props.days[day]!;
  const dayEnd = props.days[day + 1]!;
  const current = hover.value?.day === day ? hover.value.time : selectionTimeAtPosition(dayStart, dayEnd, 9 / 24);
  if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    const shift = event.key === "ArrowUp" ? -15 : 15;
    hover.value = { day, time: current + shift * 60_000 };
    return;
  }
  if (props.selectionMode.startsWith("availability-")) {
    const start = snapToQuarterHour(current);
    const end = Math.min(start + 60 * 60_000, +dayEnd);
    if (end > start) emit("selectTime", { kind: "interval", start: new Date(start).toISOString(), end: new Date(end).toISOString() });
    return;
  }
  emit("selectTime", { kind: props.selectionMode === "task-create" ? "deadline" : "time", start: new Date(current).toISOString() });
}

function selectionLabel() {
  if (!selection.value) return "";
  return `${selectionClock.format(new Date(Math.min(selection.value.start, selection.value.current)))}–${selectionClock.format(new Date(Math.max(selection.value.start, selection.value.current)))}`;
}

function selectionPreview(day: number) {
  const active = selection.value;
  if (props.selectionMode === "task-edit-deadline") return undefined;
  if (!active || active.day !== day || !active.moved) return undefined;
  const start = Math.min(active.start, active.current);
  const end = Math.max(active.start, active.current);
  return {
    top: `${fraction(start, day) * 100}%`,
    height: `${(fraction(end, day) - fraction(start, day)) * 100}%`,
  };
}

function hoverStyle(day: number) {
  if (props.selectionMode === "normal" || selection.value || hover.value?.day !== day) return undefined;
  return { top: `${fraction(hover.value.time, day) * 100}%` };
}

function dismissHover() {
  if (!selection.value) hover.value = undefined;
}

function moveDrag(event: PointerEvent) {
  const active = drag.value;
  if (!active || event.pointerId !== active.pointerId) return;
  if (!active.moved && !dragThresholdPassed(active.x, active.y, event.clientX, event.clientY, dragThreshold)) return;
  active.moved = true;
  const tracks = [...(timeline.value?.querySelectorAll<HTMLElement>(".day-track") ?? [])];
  const targetDay = active.mode === "move"
    ? tracks.findIndex((track) => {
        const rect = track.getBoundingClientRect();
        return event.clientX >= rect.left && event.clientX < rect.right;
      })
    : active.sourceDay;
  if (targetDay < 0) return;
  const targetTrack = tracks[targetDay];
  const targetDayStart = props.days[targetDay];
  const targetDayEnd = props.days[targetDay + 1];
  if (!targetTrack || !targetDayStart || !targetDayEnd) return;
  const rect = targetTrack.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(0.999, (event.clientY - rect.top) / rect.height));
  const dayStart = +targetDayStart;
  const dayDuration = +targetDayEnd - dayStart;
  const pointerTime = dayStart + ratio * dayDuration;
  const target = snapToQuarterHour(active.mode === "move" ? pointerTime - active.grabOffset : pointerTime);
  const task = rowsById.value.get(active.id);
  if (!task?.interval) {
    cancelDrag();
    return;
  }
  active.proposed = active.mode === "move"
    ? proposeInterval(task.interval, targetDayStart, target)
    : resizeInterval(
        { start: new Date(active.start).toISOString(), end: new Date(active.end).toISOString() },
        active.mode === "resize-start" ? "start" : "end",
        target,
      );
  active.day = targetDay;
}

function endDrag(event: PointerEvent) {
  const active = drag.value;
  if (!active || event.pointerId !== active.pointerId) return;
  removeDragListeners();
  drag.value = undefined;
  if (!active.moved || !active.proposed) return;
  suppressClick = true;
  setTimeout(() => { suppressClick = false; }, 0);
  emit("reschedule", active.id, active.proposed);
}

function openNote(id: string) {
  if (suppressClick) return;
  emit("open", id);
}

function cancelDrag(event?: Event) {
  const active = drag.value;
  if (event && "pointerId" in event && active && event.pointerId !== active.pointerId) return;
  removeDragListeners();
  drag.value = undefined;
}

function removeDragListeners() {
  window.removeEventListener("pointermove", moveDrag);
  window.removeEventListener("pointerup", endDrag);
  window.removeEventListener("pointercancel", cancelDrag);
  window.removeEventListener("blur", cancelDrag);
}

function startAvailabilityEdit(event: PointerEvent, note: (typeof availabilityByDay.value)[number][number]) {
  if (props.inspectAvailability || props.selectionMode !== "normal" || event.button !== 0 || event.pointerType !== "mouse") return;
  const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const edge = event.clientY - bounds.top;
  const mode = edge < 9 ? "resize-start" : edge > bounds.height - 9 ? "resize-end" : "move";
  const track = (event.currentTarget as HTMLElement).closest<HTMLElement>(".day-track");
  const sourceDay = Number(track?.dataset.day);
  if (!track || !Number.isInteger(sourceDay) || sourceDay < 0 || sourceDay > 6) return;
  const trackBounds = track?.getBoundingClientRect();
  const fractionAtPointer = trackBounds ? (event.clientY - trackBounds.top) / trackBounds.height : 0;
  const pointerTime = +props.days[sourceDay]! + fractionAtPointer * (+props.days[sourceDay + 1]! - +props.days[sourceDay]!);
  availabilityDrag.value = {
    pointerId: event.pointerId,
    id: note.id,
    kind: note.kind,
    occurrenceDate: note.occurrenceDate,
    start: Date.parse(note.interval.start),
    end: Date.parse(note.interval.end),
    originalStart: Date.parse(note.interval.start),
    originalEnd: Date.parse(note.interval.end),
    mode,
    sourceDay,
    grabOffset: pointerTime - Date.parse(note.interval.start),
    x: event.clientX,
    y: event.clientY,
    moved: false,
  };
  window.addEventListener("pointermove", moveAvailabilityEdit);
  window.addEventListener("pointerup", finishAvailabilityEdit);
  window.addEventListener("pointercancel", cancelAvailabilityEdit);
  window.addEventListener("blur", cancelAvailabilityEdit);
}

function moveAvailabilityEdit(event: PointerEvent) {
  const active = availabilityDrag.value;
  if (!active || event.pointerId !== active.pointerId) return;
  if (!active.moved && !dragThresholdPassed(active.x, active.y, event.clientX, event.clientY, dragThreshold)) return;
  active.moved = true;
  const track = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>(".day-track");
  if (!track) return;
  const day = Number(track.dataset.day);
  if (!Number.isInteger(day) || day < 0 || day > 6 || (active.mode !== "move" && day !== active.sourceDay)) return;
  const bounds = track.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
  const dayStart = +props.days[day]!;
  const target = snapToQuarterHour(dayStart + ratio * (+props.days[day + 1]! - dayStart));
  if (active.mode === "move") {
    active.start = snapToQuarterHour(dayStart + ratio * (+props.days[day + 1]! - dayStart) - active.grabOffset);
    active.end = active.start + active.originalEnd - active.originalStart;
  } else {
    if (day !== active.sourceDay) return;
    if (active.mode === "resize-start") active.start = Math.min(target, active.end - 15 * 60_000);
    else active.end = Math.max(target, active.start + 15 * 60_000);
  }
}

function finishAvailabilityEdit(event: PointerEvent) {
  const active = availabilityDrag.value;
  if (!active || event.pointerId !== active.pointerId) return;
  removeAvailabilityEditListeners();
  availabilityDrag.value = undefined;
  if (!active.moved || (active.start === active.originalStart && active.end === active.originalEnd)) return;
  suppressClick = true;
  setTimeout(() => { suppressClick = false; }, 0);
  emit("editAvailability", {
    id: active.id,
    occurrenceDate: active.occurrenceDate,
    interval: { start: new Date(active.start).toISOString(), end: new Date(active.end).toISOString() },
  });
}

function cancelAvailabilityEdit() {
  availabilityDrag.value = undefined;
  removeAvailabilityEditListeners();
}

function removeAvailabilityEditListeners() {
  window.removeEventListener("pointermove", moveAvailabilityEdit);
  window.removeEventListener("pointerup", finishAvailabilityEdit);
  window.removeEventListener("pointercancel", cancelAvailabilityEdit);
  window.removeEventListener("blur", cancelAvailabilityEdit);
}

onBeforeUnmount(() => {
  removeDragListeners();
  removeAvailabilityEditListeners();
  cancelSelection();
  drag.value = undefined;
});

function scrollToNow() {
  if (!timeline.value || today.value < 0) return;
  const day = today.value;
  const hoursInDay = (+props.days[day + 1] - +props.days[day]) / HOUR_MS;
  timeline.value.scrollTop = scrollNearNow(fraction(props.now, day), height, hoursInDay);
}

function scrollToTop() {
  if (timeline.value) timeline.value.scrollTop = 0;
}

function scrollPosition() {
  return timeline.value ? { left: timeline.value.scrollLeft, top: timeline.value.scrollTop } : { left: 0, top: 0 };
}

function restoreScroll(position: { left: number; top: number }) {
  if (!timeline.value) return;
  timeline.value.scrollLeft = position.left;
  timeline.value.scrollTop = position.top;
}

defineExpose({ scrollToNow, scrollToTop, scrollPosition, restoreScroll });
</script>

<template>
  <div class="week-board" :class="{ 'without-deadlines': !showDeadlines }">
    <div ref="timeline" class="week-scroll" role="region" aria-label="Weekly schedule timeline" tabindex="0">
      <div class="week-grid" :style="{ '--day-height': `${height}px`, '--hour-height': `${hourHeight}px`, gridTemplateRows: showBanners ? `52px auto ${height}px` : `52px ${height}px` }">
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
        <div v-if="showBanners" class="banner-spacer" aria-hidden="true"></div>
        <div v-if="showBanners" class="banner-area" :style="{ '--banner-lanes': bannerLanes }">
          <StickyNote
            v-for="banner in banners"
            :key="banner.id"
            clickable
            class="week-banner"
            :color="banner.color"
            :tilt="banner.tilt"
            :pin-key="banner.id"
            :label="[banner.label, banner.assignmentLabel].filter(Boolean).join(', ')"
            :class="[
              { muted: banner.state.muted, overdue: banner.state.overdue },
              banner.status ? `status-${banner.status.kind} status-dim` : undefined,
            ]"
            :style="{
              gridColumn: `${banner.startDay + 1} / ${banner.endDay + 1}`,
              top: `${banner.lane * 40 + 8}px`,
            }"
            @open="openNote(banner.id)"
          >
            <span class="banner-fields">
              <span v-if="banner.assignmentLabel" class="assignment-label">{{ banner.assignmentLabel }}</span>
              {{ banner.label }}
            </span>
            <span v-if="banner.status" class="status-overlay" aria-hidden="true">
              <span>{{ banner.status.label }}</span>
            </span>
            <span v-else class="status-mark" aria-hidden="true">{{ banner.state.icon }}</span>
          </StickyNote>
        </div>
        <div class="hour-rail" aria-hidden="true">
          <div v-for="label in hours" :key="label">{{ label }}</div>
        </div>
        <div
          v-for="(day, index) in days.slice(0, 7)"
          :key="`timeline-${day.getTime()}`"
          class="day-track"
          :data-day="index"
          :class="{ today: index === today, 'dst-day': ticksByDay[index].length, 'selection-active': props.selectionMode !== 'normal' }"
          :tabindex="props.selectionMode !== 'normal' ? 0 : undefined"
          :aria-label="`${weekday.format(day)} ${date.format(day)} calendar selection area`"
          @pointerdown="startSelection($event, index)"
          @pointermove="moveSelection($event, index)"
          @pointerup="finishSelection"
          @pointercancel="cancelSelection"
          @pointerleave="dismissHover(); emit('hoverAvailability', undefined)"
          @keydown="keySelect($event, index)"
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
            <div
              v-for="note in availabilityByDay[index]"
              :key="note.id + note.occurrenceDate"
              class="availability-slot"
              :class="[note.kind === 'AVAILABLE' ? 'availability-available' : 'availability-unavailable', { 'availability-dragging': availabilityDrag?.moved && availabilityDrag.id === note.id, 'availability-readonly': inspectAvailability }]"
              :style="note.style"
              :role="inspectAvailability ? undefined : 'button'"
              :tabindex="inspectAvailability ? undefined : 0"
              :aria-label="`${note.label}, ${due.format(Date.parse(note.interval.start))} to ${due.format(Date.parse(note.interval.end))}`"
              @pointerdown.stop="startAvailabilityEdit($event, note)"
              @click="!suppressClick && !availabilityDrag?.moved && emit('openAvailability', note.id, note.occurrenceDate)"
              @keydown.enter="emit('openAvailability', note.id, note.occurrenceDate)"
              @keydown.space.prevent="emit('openAvailability', note.id, note.occurrenceDate)"
            >
              <span>{{ note.label }}</span>
            </div>
            <div v-for="note in notesByDay[index]" :key="note.id" class="note-slot" :style="note.style" :class="{ dragging: drag?.id === note.id, resizable: note.editable }" @pointerdown.stop="startDrag($event, note)">
              <StickyNote
                clickable
                :color="note.color"
                class="week-note"
                :tilt="note.tilt"
                :pin-key="note.id"
                :class="[
                  { muted: note.state.muted, overdue: note.state.overdue },
                  note.status ? `status-${note.status.kind} status-dim` : undefined,
                ]"
                :label="note.label"
                :style="drag?.id === note.id ? { opacity: 0.45 } : undefined"
                @open="openNote(note.id)"
              >
                <span v-if="note.status" class="status-overlay" aria-hidden="true">
                  <span>{{ note.status.label }}</span>
                  <strong v-if="note.status.symbol">{{ note.status.symbol }}</strong>
                </span>
                <span v-else class="status-mark" aria-hidden="true">{{ note.state.icon }}</span>
                <span
                  v-for="(line, lineIndex) in note.lines"
                  :key="lineIndex"
                  class="note-line"
                  :class="{ 'note-title': lineIndex === 0 }"
                >
                  <span v-if="lineIndex === 0 && note.assignmentLabel" class="assignment-label">{{ note.assignmentLabel }}</span>
                  {{ line }}
                </span>
              </StickyNote>
            </div>
          </div>
          <div
            v-if="availabilityDrag && availabilityDragPreview(index)"
            class="selection-preview"
            :class="availabilityDrag.kind === 'AVAILABLE' ? 'selection-available' : 'selection-unavailable'"
            :style="availabilityDragPreview(index)"
            aria-hidden="true"
          >
            {{ selectionClock.format(availabilityDrag.start) }}–{{ selectionClock.format(availabilityDrag.end) }}
          </div>
          <div v-if="selectionPreview(index)" class="selection-preview" :class="props.selectionMode.startsWith('availability-unavailable') ? 'selection-unavailable' : props.selectionMode.startsWith('availability-available') ? 'selection-available' : 'selection-task'" :style="selectionPreview(index)" aria-live="polite">
            {{ selectionLabel() }}
          </div>
          <div v-if="hoverStyle(index)" class="deadline-hover-preview" :class="{ 'hover-available': props.selectionMode === 'availability-available', 'hover-unavailable': props.selectionMode === 'availability-unavailable' }" :style="hoverStyle(index)" aria-live="polite">
            {{ selectionDateTime.format(hover!.time) }}
          </div>
          <div
            v-if="drag?.proposed && drag.day === index"
            class="drag-preview"
            :style="{
              top: `${fraction(new Date(drag.proposed.start), index) * 100}%`,
              height: `${(Date.parse(drag.proposed.end) - Date.parse(drag.proposed.start)) / (+props.days[index + 1] - +props.days[index]) * 100}%`,
            }"
            aria-live="polite"
          >{{ due.format(new Date(drag.proposed.start)) }}–{{ due.format(new Date(drag.proposed.end)) }}</div>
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
      v-if="showDeadlines"
      class="week-deadlines cw-pin-paper"
      :class="{ 'selection-active': props.selectionMode !== 'normal' }"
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
                }}<template v-if="pin.task.assigneeName === 'Unassigned'"> · Unassigned</template
                ><template v-else-if="pin.task.assignmentLabel"> · {{ pin.task.assignmentLabel }}</template></small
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
.week-board.without-deadlines {
  grid-template-columns: minmax(0, 1fr);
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
  grid-template-rows: 52px auto var(--day-height);
  min-width: 780px;
}
.banner-spacer {
  grid-column: 1;
  background: #fff4df;
  position: sticky;
  left: 0;
  z-index: 20;
}
.banner-area {
  position: relative;
  display: grid;
  grid-template-columns: repeat(7, minmax(104px, 1fr));
  grid-column: 2 / -1;
  height: calc(var(--banner-lanes) * 40px);
  min-height: 40px;
  border-bottom: 1px solid #dbc8aa;
  background: #fff8e9a6;
}
.week-banner {
  position: absolute;
  z-index: 2;
  display: flex;
  flex-direction: row;
  align-items: center;
  width: 100%;
  height: 30px;
  min-height: 30px;
  margin: 0;
  padding: 3px 9px;
  box-sizing: border-box;
  font-size: 0.8rem;
  line-height: 1;
  white-space: nowrap;
}
.week-banner :deep(.pin) {
  top: -5px;
  width: 11px;
  height: 11px;
  margin-left: -5.5px;
}
.banner-fields {
  display: block;
  position: relative;
  z-index: 2;
  overflow: hidden;
  padding-right: 14px;
  text-overflow: clip;
  white-space: nowrap;
}
.time-heading {
  left: 0;                /* already sticky to the top; this keeps the corner pinned in both directions */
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
  touch-action: pan-y;
  position: sticky;
  left: 0;
  z-index: 20;            /* above the day tracks, which create their own stacking context */
  box-shadow: 4px 0 6px -4px rgb(0 0 0 / 25%);  /* separates the rail from scrolled content */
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
.day-track.selection-active {
  cursor: crosshair;
  touch-action: none;
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
}
.day-track.selection-active .note-slot,
.day-track.selection-active .availability-slot,
.day-track.selection-active .deadline-pin {
  pointer-events: none;
}
.availability-slot {
  position: absolute;
  inset-inline: 3px;
  z-index: 2;
  display: flex;
  align-items: flex-start;
  overflow: hidden;
  min-height: 18px;
  border: 1px solid currentColor;
  border-radius: 3px;
  padding: 3px 6px;
  font-size: .78rem;
  line-height: 1.15;
  touch-action: pan-y;
  cursor: grab;
  pointer-events: auto;
}
.availability-slot:hover,
.availability-slot:focus-visible {
  z-index: 20;
  outline: 2px solid currentColor;
  outline-offset: 1px;
}
.availability-slot:not(.availability-readonly)::before,
.availability-slot:not(.availability-readonly)::after {
  position: absolute;
  inset-inline: 0;
  height: 8px;
  content: "";
  cursor: ns-resize;
}
.availability-slot::before {
  top: 0;
}
.availability-slot::after {
  bottom: 0;
}
.availability-readonly {
  cursor: default;
}
.availability-available {
  color: #165a2d;
  background: rgb(104 193 122 / 68%);
}
.availability-unavailable {
  color: #85251f;
  background: rgb(223 91 78 / 62%);
}
.availability-dragging {
  opacity: .7;
  cursor: grabbing;
}
.selection-preview {
  position: absolute;
  z-index: 10;
  inset-inline: 4px;
  display: grid;
  place-items: center;
  overflow: hidden;
  border: 2px solid currentColor;
  background: rgb(255 255 255 / 30%);
  pointer-events: none;
  font-size: .8rem;
  font-weight: 700;
}
.selection-available { color: #1e7039; background: rgb(103 190 121 / 24%); }
.selection-unavailable { color: #a3312b; background: rgb(222 75 65 / 20%); }
.selection-task { color: #8a6d0b; background: rgb(244 220 93 / 30%); }
.deadline-hover-preview {
  position: absolute;
  z-index: 12;
  right: 0;
  left: 0;
  border-top: 2px solid #d7b625;
  color: #50420f;
  font-size: .78rem;
  text-align: center;
  pointer-events: none;
}
.deadline-hover-preview.hover-available { border-color: #398d4f; color: #1e7039; }
.deadline-hover-preview.hover-unavailable { border-color: #b34233; color: #8f241e; }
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
.note-slot.resizable:hover {
  cursor: grab;
}
.note-slot.resizable .week-note {
  cursor: grab;
}
.note-slot.resizable:hover::before,
.note-slot.resizable:hover::after {
  position: absolute;
  z-index: 5;
  right: 0;
  left: 0;
  height: 10px;
  content: "";
  cursor: ns-resize;
}
.note-slot.resizable:hover::before { top: 0; }
.note-slot.resizable:hover::after { bottom: 0; }
.note-slot.dragging .week-note { cursor: grabbing; }
.drag-preview {
  position: absolute;
  z-index: 2100;
  right: 7px;
  left: 7px;
  overflow: hidden;
  border: 2px dashed var(--muted);
  border-radius: 5px;
  display: grid;
  place-items: center;
  background: rgb(255 255 255 / 12%);
  color: var(--ink);
  font-size: 0.75rem;
  font-weight: 700;
  text-align: center;
  pointer-events: none;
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
  position: relative;
  z-index: 2;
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
.assignment-label {
  display: inline-block;
  padding: 0 4px;
  border-radius: 3px;
  background: rgb(255 255 255 / 72%);
  color: #241b13;
  font-size: 0.67rem;
  font-weight: 700;
  vertical-align: top;
}
.status-mark {
  position: absolute;
  top: 2px;
  right: 4px;
  font-weight: 700;
}
.week-note.status-dim::before,
.week-banner.status-dim::before {
  position: absolute;
  z-index: 1;
  inset: 0;
  border-radius: inherit;
  background: rgb(12 10 8 / 42%);
  content: "";
  pointer-events: none;
}
.status-overlay {
  position: absolute;
  z-index: 4;
  top: 50%;
  left: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  max-width: calc(100% - 12px);
  color: #fff;
  font-size: clamp(0.82rem, 1vw, 1rem);
  font-weight: 700;
  line-height: 1;
  text-align: center;
  text-shadow: 0 1px 3px #000;
  transform: translate(-50%, -50%);
  pointer-events: none;
}
.status-overlay strong {
  font-size: clamp(2.4rem, 3vw, 3rem);
  line-height: 0.9;
}
.status-complete .status-overlay { color: #79f5a2; }
.status-awaiting .status-overlay { color: #fff; }
.status-rejected .status-overlay { color: #ff625c; }
.status-complete .status-overlay strong { color: #79f5a2; }
.status-awaiting .status-overlay strong { color: #fff; }
.status-rejected .status-overlay strong { color: #ff625c; }
.week-note.muted,
.week-banner.muted {
  filter: saturate(0.62);
}
.week-note.overdue,
.week-banner.overdue {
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
.week-deadlines.selection-active {
  opacity: 0.35;
  filter: brightness(0.82);
  pointer-events: none;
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
