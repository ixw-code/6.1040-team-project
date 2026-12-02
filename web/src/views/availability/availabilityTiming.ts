import { formatDate, startOfDay } from "../../components/resident/display.ts";
import { readTaskTiming, toLocalInput, type Interval } from "../tasks/taskTiming.ts";

export const DAY_START = "00:00";
export const DAY_END = "23:59";

export type AvailabilityDraft = {
  date: string;
  start: string;
  end: string;
  repeat: "once" | "daily" | "weekly";
  through: string;
};

function shiftDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(date.getDate() + days);
  return next;
}

export function dateInputValue(date: Date): string {
  return toLocalInput(date.toISOString()).slice(0, 10);
}

function readDate(value: string): Date {
  const date = new Date(`${value}T12:00`);
  if (!Number.isFinite(+date) || dateInputValue(date) !== value) throw new Error("Choose a valid date.");
  return date;
}

export function defaultRepeatEnd(date: string): string {
  return dateInputValue(shiftDays(readDate(date), 27));
}

export function availabilityIntervals(draft: AvailabilityDraft): Interval[] {
  if (!draft.start || !draft.end || draft.end <= draft.start) {
    throw new Error("End time must be after start time.");
  }
  const first = readDate(draft.date);
  const last = draft.repeat === "once" ? first : readDate(draft.through);
  if (last < first) throw new Error("Repeat through must be on or after the start date.");

  const allDay = draft.start === DAY_START && draft.end === DAY_END;
  const step = draft.repeat === "weekly" ? 7 : 1;
  const intervals: Interval[] = [];
  for (let day = first; day <= last; day = shiftDays(day, step)) {
    const date = dateInputValue(day);
    const start = `${date}T${draft.start}`;
    // Scheduling uses an exclusive end, so a full day runs through the following midnight.
    const end = allDay ? `${dateInputValue(shiftDays(day, 1))}T${DAY_START}` : `${date}T${draft.end}`;
    try {
      const { interval } = readTaskTiming(start, end, "");
      if (interval) intervals.push(interval);
    } catch {
      throw new Error(`Choose a valid local time for ${formatDate(day)}.`);
    }
  }
  return intervals;
}

export function isAllDayAvailability(start: Date, end: Date): boolean {
  const midnight = startOfDay(start);
  return +start === +midnight && +end === +startOfDay(shiftDays(midnight, 1));
}
