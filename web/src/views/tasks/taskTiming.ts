export type Interval = { start: string; end: string };
export type TaskTiming = { interval: Interval | null; deadline: string | null };
export type TaskTimingDraft = { start: string; end: string; deadline: string };
export type CalendarTimingSelection =
  | { field: "start" | "end" | "deadline"; kind: "time"; value: string }
  | { field: "start" | "end"; kind: "interval"; start: string; end: string };

export type TaskSeriesTemplate = {
  firstDate: string;
  throughDate: string;
  interval?: { startTime: string; endTime: string; endDayOffset: 0 | 1 };
  deadline?: { time: string; dayOffset: number };
};

export function taskSeriesIntervals(timing: TaskTiming, firstDate: string, throughDate: string, timeZone: string) {
  const validDate = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === value;
  };
  if (!timing.interval || !validDate(firstDate) || !validDate(throughDate) || throughDate < firstDate) return [];
  const start = localDateTime(timing.interval.start);
  const end = localDateTime(timing.interval.end);
  const endDayOffset = daysBetween(start.date, end.date);
  if (endDayOffset < 0 || endDayOffset > 1 || throughDate < firstDate) return [];
  const dates: string[] = [];
  for (let date = firstDate; date <= throughDate; date = addDateDays(date, 7)) dates.push(date);
  return dates.map((date) => ({
    start: localInstant(date, start.time, timeZone).toISOString(),
    end: localInstant(addDateDays(date, endDayOffset), end.time, timeZone).toISOString(),
  }));
}

function datePart(value: string) {
  return value.slice(0, 10);
}

function timePart(value: string) {
  return value.slice(11, 16);
}

function inputAtDate(date: string, value: string) {
  return `${datePart(date)}T${timePart(value)}`;
}

export function applyTaskTimingSelection(
  current: TaskTimingDraft,
  selection: CalendarTimingSelection,
): TaskTimingDraft {
  const next = { ...current };
  if (selection.kind === "interval") {
    next.start = toLocalInput(selection.start);
    next.end = toLocalInput(selection.end);
  } else {
    next[selection.field] = toLocalInput(selection.value);
  }

  if (next.start && next.deadline && (selection.kind === "interval" || selection.field === "start" || selection.field === "deadline")) {
    next.deadline = inputAtDate(next.start, next.deadline);
  }
  return next;
}

export function updateRecurrenceDatesForTiming(
  previous: TaskTimingDraft,
  next: TaskTimingDraft,
  field: "start" | "end" | "deadline",
  firstDate: string,
  throughDate: string,
) {
  const previousBase = previous.start || previous.deadline;
  const nextBase = next.start || next.deadline;
  const changesWeekday = field === "start" && firstDate === datePart(previousBase);
  const deadlineChangedWithoutInterval = field === "deadline" && !next.start && Boolean(next.deadline);
  if ((!changesWeekday && !deadlineChangedWithoutInterval) || !nextBase) return { firstDate, throughDate };

  const updatedFirst = datePart(nextBase);
  return {
    firstDate: updatedFirst,
    throughDate: throughDate === firstDate ? updatedFirst : throughDate,
  };
}

export function recurrenceDateLabel(value: string) {
  if (!value) return "Choose date";
  const date = new Date(`${value}T12:00:00Z`);
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short", timeZone: "UTC" }).format(date);
  const rest = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(date);
  return `${weekday}, ${rest.replace(",", "")}`;
}

export function taskTimingError(start: string, end: string, deadline: string): string {
  if (Boolean(start) !== Boolean(end)) return "Please select a valid interval.";
  if (!start && !deadline) return "Please select an interval or a deadline.";
  if (start && deadline && new Date(start).getDay() !== new Date(deadline).getDay()) {
    return "Please select a deadline on the same weekday as the interval.";
  }
  try {
    readTaskTiming(start, end, deadline);
    return "";
  } catch (error) {
    const detail = error instanceof Error ? error.message : "";
    if (detail.includes("deadline")) return "The interval must end no later than the deadline.";
    return "Please select a valid interval.";
  }
}

function addDateDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function localInstant(date: string, time: string, timeZone: string) {
  if (Intl.DateTimeFormat().resolvedOptions().timeZone !== timeZone) throw new Error("Calendar timezone changed while editing the task.");
  const result = new Date(`${date}T${time}:00`);
  if (!Number.isFinite(+result)) throw new Error("Invalid recurrence date or time.");
  return result;
}


function localDateTime(value: string) {
  const date = new Date(value);
  return {
    date: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`,
    time: `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`,
  };
}

function daysBetween(from: string, until: string) {
  return (Date.parse(`${until}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;
}

export function taskSeriesTemplate(timing: TaskTiming, firstDate: string, throughDate: string): TaskSeriesTemplate {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(firstDate) || !/^\d{4}-\d{2}-\d{2}$/.test(throughDate) || throughDate < firstDate) {
    throw new Error("Choose a recurrence end date on or after its start date.");
  }
  const intervalStart = timing.interval ? localDateTime(timing.interval.start) : undefined;
  const intervalEnd = timing.interval ? localDateTime(timing.interval.end) : undefined;
  const baseDate = intervalStart?.date ?? (timing.deadline ? localDateTime(timing.deadline).date : firstDate);
  const intervalDayOffset = intervalStart && intervalEnd ? daysBetween(intervalStart.date, intervalEnd.date) : 0;
  if (intervalStart && intervalEnd && (intervalDayOffset < 0 || intervalDayOffset > 1)) {
    throw new Error("Recurring intervals can span one local day at most.");
  }
  const deadline = timing.deadline ? localDateTime(timing.deadline) : undefined;
  return {
    firstDate,
    throughDate,
    ...(intervalStart && intervalEnd && timing.interval && {
      interval: { startTime: intervalStart.time, endTime: intervalEnd.time, endDayOffset: intervalDayOffset as 0 | 1 },
    }),
    ...(deadline && { deadline: { time: deadline.time, dayOffset: daysBetween(baseDate, deadline.date) } }),
  };
}

function normalizeLocalInput(value: string) {
  return value
    .replace(/\.0+$/, "")
    .replace(/(T\d{2}:\d{2}):00$/, "$1")
    .replace(/(\.\d*?[1-9])0+$/, "$1");
}

export function toLocalInput(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return normalizeLocalInput(local.toISOString().slice(0, -1));
}

function toUtc(value: string, original?: string): string {
  // Keep the original instant when an unchanged local time occurs twice at the DST transition.
  if (original && normalizeLocalInput(value) === toLocalInput(original))
    return new Date(original).toISOString();
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || toLocalInput(date.toISOString()) !== normalizeLocalInput(value)) {
    throw new Error("Enter a valid local date and time.");
  }
  return date.toISOString();
}

export function readTaskTiming(start: string, end: string, due: string, original?: TaskTiming): TaskTiming {
  if (Boolean(start) !== Boolean(end)) throw new Error("Enter both an interval start and end.");
  const interval =
    start && end
      ? { start: toUtc(start, original?.interval?.start), end: toUtc(end, original?.interval?.end) }
      : null;
  const deadline = due ? toUtc(due, original?.deadline ?? undefined) : null;
  if (!interval && !deadline) throw new Error("Enter an interval or deadline.");
  if (interval && interval.end <= interval.start) throw new Error("The interval must end after it starts.");
  if (interval && deadline && interval.end > deadline)
    throw new Error("The interval must end by the deadline.");
  return { interval, deadline };
}

export function sameInterval(a: Interval | null, b: Interval | null): boolean {
  return a?.start === b?.start && a?.end === b?.end;
}

export function planTaskEdit(before: TaskTiming, after: TaskTiming): ("interval" | "deadline")[] {
  if (sameInterval(before.interval, after.interval))
    return before.deadline === after.deadline ? [] : ["deadline"];
  if (!after.interval && !before.deadline) return ["deadline", "interval"];
  if (after.interval && before.deadline && before.deadline < after.interval.end) {
    // Keep a deadline on a deadline-only task until its new interval exists.
    return !after.deadline && !before.interval
      ? ["deadline", "interval", "deadline"]
      : ["deadline", "interval"];
  }
  return before.deadline === after.deadline ? ["interval"] : ["interval", "deadline"];
}

export function coversInterval(windows: Interval[], interval: Interval): boolean {
  let coveredUntil = Date.parse(interval.start);
  const end = Date.parse(interval.end);

  for (const window of [...windows].sort((a, b) => Date.parse(a.start) - Date.parse(b.start))) {
    if (Date.parse(window.start) > coveredUntil) break;
    coveredUntil = Math.max(coveredUntil, Date.parse(window.end));
    if (coveredUntil >= end) return true;
  }
  return false;
}

export function assignmentWarning(current: string, requested: string, invalidated: boolean): string {
  if (invalidated) return "Removing the interval will clear the current assignment. Continue?";
  if (current && requested !== current) return requested ? "Reassign this task?" : "Unassign this task?";
  return "";
}

export function confirmDiscard(dirty: boolean, confirm: (message: string) => boolean | Promise<boolean>) {
  return !dirty || confirm("Discard your unsaved task changes?");
}

export function canSubmitTaskPhoto(
  record: {
    task: { active: boolean; completed: boolean; assignee: string; household: string };
    current: { status: string }[];
  },
  household: string,
  person: string,
): boolean {
  const { task, current } = record;
  return (
    task.household === household &&
    task.active &&
    !task.completed &&
    task.assignee === person &&
    !current.some(({ status }) => status === "PENDING" || status === "APPROVED")
  );
}
