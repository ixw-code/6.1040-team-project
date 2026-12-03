import type { ReviewStatus } from "../../api/completion.ts";

export const HOUR_MS = 3_600_000;
export const DAY_MS = 24 * HOUR_MS;

export function startOfWeek(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - date.getDay());
}

// The eighth boundary closes Saturday. Local date arithmetic keeps DST days intact.
export function localDays(sunday: Date) {
  return Array.from(
    { length: 8 },
    (_, day) => new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + day),
  );
}

export function todayIndex(days: Date[], now: Date) {
  return days.slice(0, 7).findIndex((day, index) => now >= day && now < days[index + 1]);
}

export function dayFraction(value: Date | number, day: Date, next: Date) {
  return (+value - +day) / (+next - +day);
}

export function scrollNearNow(fraction: number, height: number, hours = 24) {
  return Math.max(0, (fraction - 1 / hours) * height);
}

type TimedTask = { id: string; name: string; interval: { start: string; end: string } | null };
type Segment = { id: string; name: string; start: number; end: number; lane: number; lanes: number };

function compareId(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function layoutWeek(tasks: TimedTask[], days: Date[]): Segment[][] {
  return days.slice(0, 7).map((day, index) => {
    const next = +days[index + 1];
    const segments = tasks
      .flatMap(({ id, name, interval }) => {
        if (!interval) return [];
        const start = Math.max(+day, Date.parse(interval.start));
        const end = Math.min(next, Date.parse(interval.end));
        return start < end ? [{ id, name, start, end, lane: 0, lanes: 1 }] : [];
      })
      .sort((a, b) => a.start - b.start || a.name.localeCompare(b.name) || compareId(a.id, b.id));

    let groupStart = 0;
    let groupEnd = -Infinity;
    let laneEnds: number[] = [];
    function finishGroup(endIndex: number) {
      for (let i = groupStart; i < endIndex; i++) segments[i].lanes = laneEnds.length;
    }
    for (const [i, segment] of segments.entries()) {
      if (segment.start >= groupEnd) {
        finishGroup(i);
        groupStart = i;
        groupEnd = -Infinity;
        laneEnds = [];
      }
      const free = laneEnds.findIndex((end) => end <= segment.start);
      segment.lane = free < 0 ? laneEnds.length : free;
      laneEnds[segment.lane] = segment.end;
      groupEnd = Math.max(groupEnd, segment.end);
    }
    finishGroup(segments.length);
    return segments;
  });
}

export function layoutBanners<T extends { id: string; interval: { start: string; end: string } | null }>(
  tasks: T[],
  days: Date[],
) {
  const candidates = tasks.flatMap((task) => {
    if (!task.interval) return [];
    const start = Date.parse(task.interval.start);
    const end = Date.parse(task.interval.end);
    const occupied = days
      .slice(0, 7)
      .map((day, index) => ({ index, start: +day, end: +days[index + 1] }))
      .filter((day) => start < day.end && end > day.start);
    if (occupied.length < 2) return [];
    const firstDay = occupied[0];
    const lastDay = occupied.at(-1);
    if (!firstDay || !lastDay) return [];
    return [{
      task,
      start,
      end,
      startDay: firstDay.index,
      endDay: lastDay.index + 1,
      lane: 0,
    }];
  }).sort((a, b) =>
    a.startDay - b.startDay ||
    a.start - b.start ||
    a.task.id.localeCompare(b.task.id)
  );

  const laneEnds: number[] = [];
  for (const banner of candidates) {
    let lane = laneEnds.findIndex((end) => end <= banner.startDay);
    if (lane < 0) lane = laneEnds.length;
    laneEnds[lane] = banner.endDay;
    banner.lane = lane;
  }
  return candidates;
}

export function deadlinesForWeek<
  T extends { id: string; deadline: string | null; interval?: TimedTask["interval"] },
>(tasks: T[], days: Date[]) {
  const sorted = tasks
    .flatMap((task) => {
      if (!task.deadline || task.interval) return [];
      const time = new Date(task.deadline);
      const day = todayIndex(days, time);
      return day < 0 ? [] : [{ task, time, day }];
    })
    .sort((a, b) => +a.time - +b.time || compareId(a.task.id, b.task.id));

  const laneEnds: number[][] = Array.from({ length: 7 }, () => []);
  return sorted.map((pin, index) => {
    const lanes = laneEnds[pin.day];
    const free = lanes.findIndex((end) => end <= +pin.time);
    const slot = free < 0 ? lanes.length : free;
    lanes[slot] = +pin.time + 25 * 60_000;
    return { ...pin, slot, number: index + 1 };
  });
}

const palette = ["#f9e397", "#bce8ae", "#ace0f4", "#ffd0c8", "#dbc6f4", "#f6cda5", "#b7eadc"];

export function calendarColor(id: string | null) {
  if (!id) return "#e7dfcf";
  let hash = 0;
  for (const letter of id) hash = (Math.imul(hash, 31) + letter.charCodeAt(0)) >>> 0;
  return palette[hash % palette.length];
}

export function scopedTasks<T extends { assignee: string | null }>(
  tasks: T[],
  onlyMine: boolean,
  person?: string,
) {
  return onlyMine ? tasks.filter((task) => task.assignee === person) : tasks;
}

export function calendarStatus(schedule: string, review: ReviewStatus | null | undefined) {
  const overdue = schedule === "OVERDUE";
  if (schedule === "COMPLETED_LATE")
    return { label: "Completed late", icon: "✓", muted: true, overdue: false };
  if (schedule === "COMPLETED" || review === "APPROVED") {
    return { label: "Completed", icon: "✓", muted: true, overdue: false };
  }
  if (review === "PENDING") return { label: "Awaiting review", icon: "◷", muted: true, overdue };
  if (review === "REJECTED") return { label: "Redo", icon: "↻", muted: false, overdue };
  return { label: overdue ? "Overdue" : "Pending", icon: overdue ? "!" : "○", muted: false, overdue };
}

// Keep the first fields on separate lines and append the rest to the last line.
export function compactNoteLines(fields: readonly string[], availableLines: number) {
  const count = Math.max(1, Math.min(fields.length, availableLines));
  if (fields.length <= count) return [...fields];
  return [...fields.slice(0, count - 1), fields.slice(count - 1).join(", ")];
}


export function snapToQuarterHour(timestamp: number) {
  const step = 15 * 60_000;
  return Math.round(timestamp / step) * step;
}

export function selectionTimeAtPosition(day: Date, next: Date, ratio: number): number {
  const position = Math.max(0, Math.min(1, ratio));
  return snapToQuarterHour(+day + position * (+next - +day));
}

export function selectedInterval(first: number, last: number): { start: string; end: string } | null {
  const start = Math.min(first, last);
  const end = Math.max(first, last);
  if (end - start < 15 * 60_000) return null;
  return { start: new Date(start).toISOString(), end: new Date(end).toISOString() };
}

export function proposeInterval(
  original: { start: string; end: string },
  targetDay: Date,
  snappedStart: number,
) {
  const duration = Date.parse(original.end) - Date.parse(original.start);
  const dayStart = new Date(targetDay.getFullYear(), targetDay.getMonth(), targetDay.getDate());
  const dayEnd = new Date(targetDay.getFullYear(), targetDay.getMonth(), targetDay.getDate() + 1);
  const start = Math.min(Math.max(snappedStart, +dayStart), +dayEnd - 15 * 60_000);
  return {
    start: new Date(start).toISOString(),
    end: new Date(start + duration).toISOString(),
  };
}

export function sameInterval(a: { start: string; end: string }, b: { start: string; end: string }) {
  return Date.parse(a.start) === Date.parse(b.start) && Date.parse(a.end) === Date.parse(b.end);
}

export function dragThresholdPassed(startX: number, startY: number, x: number, y: number, threshold = 6) {
  return Math.hypot(x - startX, y - startY) >= threshold;
}

export function resizeInterval(
  original: { start: string; end: string },
  edge: "start" | "end",
  snappedTime: number,
) {
  const start = Date.parse(original.start);
  const end = Date.parse(original.end);
  const minimumDuration = 15 * 60_000;
  return edge === "start"
    ? { start: new Date(Math.min(snappedTime, end - minimumDuration)).toISOString(), end: original.end }
    : { start: original.start, end: new Date(Math.max(snappedTime, start + minimumDuration)).toISOString() };
}
