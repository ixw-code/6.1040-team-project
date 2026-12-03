export type TimedInterval = { start: Date; end: Date };

const minuteMs = 60_000;

function validLocalDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === value;
}

function validLocalTime(value: string): boolean {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function addLocalDays(date: string, amount: number): string {
  if (!validLocalDate(date) || !Number.isInteger(amount)) throw new Error("Invalid local date.");
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}

export function weeklyDates(from: string, through: string): string[] {
  if (!validLocalDate(from) || !validLocalDate(through) || from > through) {
    throw new Error("Invalid weekly recurrence bounds.");
  }
  const result: string[] = [];
  for (let date = from; date <= through; date = addLocalDays(date, 7)) result.push(date);
  return result;
}

function partsAt(instant: Date, timeZone: string): { date: string; time: string } {
  const values = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const get = (type: string) => values.find((part) => part.type === type)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

export function localDateAt(instant: Date, timeZone: string): string {
  if (!Number.isFinite(+instant)) throw new Error("Invalid instant.");
  return partsAt(instant, timeZone).date;
}

/** Convert local wall time to UTC. Ambiguous fall-back times use the earlier instant.
 * A nonexistent spring-forward time advances to the first valid minute.
 */
export function localDateTimeToInstant(date: string, time: string, timeZone: string): Date {
  if (!validLocalDate(date) || !validLocalTime(time)) throw new Error("Invalid local date or time.");
  // Validate the IANA timezone before scanning candidate instants.
  new Intl.DateTimeFormat("en-US", { timeZone }).format(0);
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const localAsUtc = Date.UTC(year!, month! - 1, day!, hour!, minute!);
  const requestedMinute = hour! * 60 + minute!;
  for (let shift = 0; shift <= 180; shift++) {
    const total = requestedMinute + shift;
    const candidateDate = addLocalDays(date, Math.floor(total / 1440));
    const minuteOfDay = total % 1440;
    const target = `${String(Math.floor(minuteOfDay / 60)).padStart(2, "0")}:${String(minuteOfDay % 60).padStart(2, "0")}`;
    const center = localAsUtc + shift * minuteMs;
    const offsets = new Set<number>();
    for (const sample of [-6, 0, 6]) {
      const instant = new Date(center + sample * 60 * minuteMs);
      const local = partsAt(instant, timeZone);
      const [localYear, localMonth, localDay] = local.date.split("-").map(Number);
      const [localHour, localMinute] = local.time.split(":").map(Number);
      offsets.add(Date.UTC(localYear!, localMonth! - 1, localDay!, localHour!, localMinute!) - +instant);
    }
    for (const offset of offsets) {
      const candidate = new Date(center - offset);
      const parts = partsAt(candidate, timeZone);
      if (parts.date === candidateDate && parts.time === target) return candidate;
    }
  }
  throw new Error("Local date and time cannot be resolved in this timezone.");
}

export function unionIntervals(intervals: TimedInterval[]): TimedInterval[] {
  const ordered = intervals.filter(({ start, end }) => start < end)
    .map(({ start, end }) => ({ start: new Date(+start), end: new Date(+end) }))
    .sort((left, right) => +left.start - +right.start || +left.end - +right.end);
  const result: TimedInterval[] = [];
  for (const current of ordered) {
    const previous = result.at(-1);
    if (!previous || current.start > previous.end) result.push(current);
    else if (current.end > previous.end) previous.end = current.end;
  }
  return result;
}

export function subtractIntervals(available: TimedInterval[], blocked: TimedInterval[]): TimedInterval[] {
  const exclusions = unionIntervals(blocked);
  const result: TimedInterval[] = [];
  for (const source of unionIntervals(available)) {
    let cursor = source.start;
    for (const exclusion of exclusions) {
      if (exclusion.end <= cursor) continue;
      if (exclusion.start >= source.end) break;
      if (exclusion.start > cursor) result.push({ start: cursor, end: new Date(Math.min(+exclusion.start, +source.end)) });
      if (exclusion.end > cursor) cursor = exclusion.end;
      if (cursor >= source.end) break;
    }
    if (cursor < source.end) result.push({ start: cursor, end: source.end });
  }
  return result;
}

export function clampInterval(interval: TimedInterval, window: TimedInterval): TimedInterval | undefined {
  const start = new Date(Math.max(+interval.start, +window.start));
  const end = new Date(Math.min(+interval.end, +window.end));
  return start < end ? { start, end } : undefined;
}

export function dateWindow(from: Date, until: Date, timeZone: string): { fromDate: string; untilDate: string } {
  if (!(from < until)) throw new Error("Invalid date window.");
  return {
    fromDate: addLocalDays(localDateAt(from, timeZone), -1),
    untilDate: addLocalDays(localDateAt(until, timeZone), 1),
  };
}

