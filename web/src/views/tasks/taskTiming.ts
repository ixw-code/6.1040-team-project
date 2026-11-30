export type Interval = { start: string; end: string };
export type TaskTiming = { interval: Interval | null; deadline: string | null };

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
  let covered = Date.parse(interval.start);
  for (const window of [...windows].sort((a, b) => Date.parse(a.start) - Date.parse(b.start))) {
    if (Date.parse(window.start) > covered) break;
    covered = Math.max(covered, Date.parse(window.end));
    if (covered >= Date.parse(interval.end)) return true;
  }
  return false;
}

export function assignmentWarning(current: string, requested: string, invalidated: boolean): string {
  if (invalidated)
    return requested && requested !== current
      ? "The current assignee is unavailable for this interval. Clear their assignment and assign the selected person?"
      : "The current assignment cannot be kept for this interval. Continue and clear it?";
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
