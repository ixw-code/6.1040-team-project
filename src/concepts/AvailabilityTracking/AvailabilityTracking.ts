import { MongoServerError, type Db } from "mongodb";
import {
  addLocalDays,
  clampInterval,
  localDateAt,
  localDateTimeToInstant,
  subtractIntervals,
  unionIntervals,
  type TimedInterval,
} from "../../helpers/recurrence.ts";

export class AvailabilityRuleInvalid extends Error {}
export class AvailabilityNotFound extends Error {}

type GroupRef = { group: string };
type PersonRef = { person: string };
type RuleRef = { rule: string };
type Window = { from: Date; until: Date };
type AvailabilityKind = "AVAILABLE" | "UNAVAILABLE";
type Recurrence = "ONCE" | "WEEKLY";
type RuleFields = {
  kind: AvailabilityKind;
  recurrence: Recurrence;
  firstDate: string;
  throughDate?: string;
  startTime: string;
  endTime: string;
  endDayOffset: 0 | 1;
  timeZone: string;
};
type Exception = {
  date: string;
  removed?: boolean;
  kind?: AvailabilityKind;
  startTime?: string;
  endTime?: string;
  endDayOffset?: 0 | 1;
};
type AvailabilityRule = RuleRef & PersonRef & RuleFields & { exceptions: Exception[] };
type AvailabilityGroup = { _id: string; version: number; rules: AvailabilityRule[] };
type Interval = TimedInterval;

const invalidRuleMessage = "Availability rule fields are invalid.";
const missingRuleMessage = "There is no such availability rule.";

function validDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === value;
}

function validClock(value: string): boolean {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function validTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format(0);
    return true;
  } catch {
    return false;
  }
}

function validInterval(start: Date, end: Date): boolean {
  return Number.isFinite(+start) && Number.isFinite(+end) && start < end;
}

function requireWindow({ from, until }: Window): void {
  if (!validInterval(from, until)) throw new RangeError("The period must end after it starts.");
}

function localInterval(date: string, startTime: string, endTime: string, endDayOffset: 0 | 1, timeZone: string): Interval {
  const endDate = endDayOffset ? addLocalDays(date, 1) : date;
  const start = localDateTimeToInstant(date, startTime, timeZone);
  const end = localDateTimeToInstant(endDate, endTime, timeZone);
  if (!validInterval(start, end)) throw new AvailabilityRuleInvalid("Availability must end after it starts.");
  return { start, end };
}

function validateRule(fields: RuleFields): void {
  if (!validDateString(fields.firstDate)
    || !["AVAILABLE", "UNAVAILABLE"].includes(fields.kind)
    || !["ONCE", "WEEKLY"].includes(fields.recurrence)
    || (fields.recurrence === "WEEKLY" && (!fields.throughDate || !validDateString(fields.throughDate) || fields.throughDate < fields.firstDate))
    || (fields.recurrence === "ONCE" && fields.throughDate !== undefined)
    || !validClock(fields.startTime) || !validClock(fields.endTime)
    || (fields.endDayOffset !== 0 && fields.endDayOffset !== 1)
    || !validTimezone(fields.timeZone)
    || (fields.endDayOffset === 0 && fields.endTime <= fields.startTime)) {
    throw new AvailabilityRuleInvalid(invalidRuleMessage);
  }
  try {
    localInterval(fields.firstDate, fields.startTime, fields.endTime, fields.endDayOffset, fields.timeZone);
  } catch (cause) {
    if (cause instanceof AvailabilityRuleInvalid) throw cause;
    throw new AvailabilityRuleInvalid(invalidRuleMessage);
  }
}

function dateSpan(first: string, through: string | undefined, from: string, until: string): string[] {
  const last = through ?? first;
  const lower = first > from ? first : from;
  const upper = last < until ? last : until;
  if (lower > upper) return [];
  const firstDay = new Date(`${first}T00:00:00Z`).getTime();
  const lowerDay = new Date(`${lower}T00:00:00Z`).getTime();
  const offset = Math.max(0, Math.floor((lowerDay - firstDay) / (7 * 24 * 60 * 60 * 1000)));
  let date = addLocalDays(first, offset * 7);
  if (date < lower) date = addLocalDays(date, 7);
  const dates: string[] = [];
  while (date <= upper) {
    dates.push(date);
    date = addLocalDays(date, 7);
  }
  return dates;
}

function occurrences(rule: AvailabilityRule, from: Date, until: Date) {
  const fromDate = addLocalDays(localDateAt(from, rule.timeZone), -1);
  const untilDate = addLocalDays(localDateAt(until, rule.timeZone), 1);
  const dates = rule.recurrence === "ONCE"
    ? [rule.firstDate]
    : dateSpan(rule.firstDate, rule.throughDate, fromDate, untilDate);
  const result: { date: string; kind: AvailabilityKind; interval: Interval }[] = [];
  for (const date of dates) {
    const exception = rule.exceptions.find((entry) => entry.date === date);
    if (exception?.removed) continue;
    try {
      const interval = localInterval(
        date,
        exception?.startTime ?? rule.startTime,
        exception?.endTime ?? rule.endTime,
        exception?.endDayOffset ?? rule.endDayOffset,
        rule.timeZone,
      );
      if (interval.start < until && from < interval.end) result.push({ date, kind: exception?.kind ?? rule.kind, interval });
    } catch (error) {
      // A spring-forward gap can collapse a valid weekly template to zero length.
      if (!(error instanceof AvailabilityRuleInvalid) || rule.recurrence !== "WEEKLY") throw error;
    }
  }
  return result;
}

function effectiveFor(rules: AvailabilityRule[], person: string, window: Interval): Interval[] {
  const positive: Interval[] = [];
  const negative: Interval[] = [];
  for (const rule of rules) {
    if (rule.person !== person) continue;
    for (const occurrence of occurrences(rule, window.start, window.end)) {
      const clipped = clampInterval(occurrence.interval, window);
      if (!clipped) continue;
      (occurrence.kind === "AVAILABLE" ? positive : negative).push(clipped);
    }
  }
  return subtractIntervals(unionIntervals(positive), negative);
}

function covers(intervals: Interval[], target: Interval): boolean {
  let coveredUntil = target.start;
  for (const interval of unionIntervals(intervals)) {
    if (interval.start > coveredUntil) break;
    if (interval.end > coveredUntil) coveredUntil = interval.end;
    if (coveredUntil >= target.end) return true;
  }
  return false;
}

export class AvailabilityTrackingConcept {
  constructor(private readonly getDb: () => Db) {}

  #groups() {
    return this.getDb().collection<AvailabilityGroup>("availability_tracking_groups");
  }

  async #update<Result>(group: string, change: (state: AvailabilityGroup) => Result, create = false): Promise<Result> {
    const groups = this.#groups();
    while (true) {
      const existing = await groups.findOne({ _id: group });
      const state = existing ?? { _id: group, version: 0, rules: [] };
      const version = state.version;
      const result = change(state);
      if (!existing) {
        if (!create) return result;
        try {
          await groups.insertOne(state);
          return result;
        } catch (error) {
          if (!(error instanceof MongoServerError && error.code === 11000)) throw error;
          continue;
        }
      }
      state.version += 1;
      const write = await groups.replaceOne({ _id: group, version }, state);
      if (write.matchedCount === 1) return result;
    }
  }

  async add(input: GroupRef & PersonRef & RuleFields): Promise<RuleRef> {
    validateRule(input);
    const { group, person, ...fields } = input;
    const rule = crypto.randomUUID();
    return this.#update(group, (state) => {
      state.rules.push({ rule, person, ...fields, exceptions: [] });
      return { rule };
    }, true);
  }

  async update(input: GroupRef & PersonRef & RuleRef & RuleFields): Promise<RuleRef> {
    const { group, person, rule, ...fields } = input;
    validateRule(fields);
    return this.#update(group, (state) => {
      const current = state.rules.find((entry) => entry.rule === rule && entry.person === person);
      if (!current) throw new AvailabilityNotFound(missingRuleMessage);
      Object.assign(current, fields);
      if (fields.recurrence === "ONCE") {
        delete current.throughDate;
        current.exceptions = [];
      }
      return { rule };
    });
  }

  async remove({ group, person, rule }: GroupRef & PersonRef & RuleRef): Promise<RuleRef> {
    return this.#update(group, (state) => {
      const index = state.rules.findIndex((entry) => entry.rule === rule && entry.person === person);
      if (index < 0) throw new AvailabilityNotFound(missingRuleMessage);
      state.rules.splice(index, 1);
      return { rule };
    });
  }

  async setException(input: GroupRef & PersonRef & RuleRef & Exception): Promise<RuleRef & { date: string }> {
    const { group, person, rule, date, removed = false, kind, startTime, endTime, endDayOffset } = input;
    if (!validDateString(date) || (startTime != null && !validClock(startTime))
      || (endTime != null && !validClock(endTime))
      || (endDayOffset != null && endDayOffset !== 0 && endDayOffset !== 1)) {
      throw new AvailabilityRuleInvalid("Availability exception fields are invalid.");
    }
    return this.#update(group, (state) => {
      const entry = state.rules.find((candidate) => candidate.rule === rule && candidate.person === person);
      if (!entry || date < entry.firstDate || (entry.recurrence === "ONCE" && date !== entry.firstDate)
        || (entry.throughDate !== undefined && date > entry.throughDate)
        || (entry.recurrence === "WEEKLY" && new Date(`${date}T00:00:00Z`).getUTCDay() !== new Date(`${entry.firstDate}T00:00:00Z`).getUTCDay())) {
        throw new AvailabilityNotFound(missingRuleMessage);
      }
      if (!removed) {
        try {
          localInterval(date, startTime ?? entry.startTime, endTime ?? entry.endTime, endDayOffset ?? entry.endDayOffset, entry.timeZone);
        } catch {
          throw new AvailabilityRuleInvalid("Availability must end after it starts.");
        }
      }
      entry.exceptions = entry.exceptions.filter((exception) => exception.date !== date);
      if (removed || kind != null || startTime != null || endTime != null || endDayOffset != null) {
        entry.exceptions.push({ date, removed, ...(kind != null && { kind }), ...(startTime != null && { startTime }), ...(endTime != null && { endTime }), ...(endDayOffset != null && { endDayOffset }) });
      }
      return { rule, date };
    });
  }

  async removePerson({ group, person }: GroupRef & PersonRef): Promise<{ person: string; removed: number }> {
    return this.#update(group, (state) => {
      const before = state.rules.length;
      state.rules = state.rules.filter((entry) => entry.person !== person);
      return { person, removed: before - state.rules.length };
    });
  }

  async _windowRows(input: GroupRef & PersonRef & Window) {
    return { rows: await this._window(input) };
  }

  async _window({ group, person, from, until }: GroupRef & PersonRef & Window) {
    requireWindow({ from, until });
    const state = await this.#groups().findOne({ _id: group }, { projection: { rules: 1 } });
    if (!state) return [];
    return state.rules.filter((rule) => rule.person === person)
      .flatMap((rule) => occurrences(rule, from, until).map(({ date, kind, interval }) => ({
        availability: `${rule.rule}:${date}`,
        person,
        kind,
        interval,
        rule: rule.rule,
        occurrenceDate: date,
        recurrence: rule.recurrence,
        firstDate: rule.firstDate,
        throughDate: rule.throughDate,
        startTime: rule.startTime,
        endTime: rule.endTime,
        endDayOffset: rule.endDayOffset,
        timeZone: rule.timeZone,
        exceptions: rule.exceptions,
      })))
      .sort((left, right) => +left.interval.start - +right.interval.start || left.availability.localeCompare(right.availability));
  }

  async _availabilityPeriods(input: GroupRef & PersonRef & Window): Promise<{ periods: { kind: AvailabilityKind; interval: Interval }[] }> {
    const rows = await this._window(input);
    return { periods: rows.map(({ kind, interval }) => ({ kind, interval })) };
  }

  async _availabilityPeriodsForGroup({ group, from, until }: GroupRef & Window): Promise<{
    periods: { person: string; kind: AvailabilityKind; interval: Interval }[];
  }> {
    requireWindow({ from, until });
    const state = await this.#groups().findOne({ _id: group }, { projection: { rules: 1 } });
    return {
      periods: (state?.rules ?? []).flatMap((rule) => occurrences(rule, from, until)
        .map(({ kind, interval }) => ({ person: rule.person, kind, interval }))),
    };
  }

  async _rules({ group, person }: GroupRef & PersonRef) {
    const state = await this.#groups().findOne({ _id: group }, { projection: { rules: 1 } });
    return (state?.rules ?? []).filter((rule) => rule.person === person)
      .sort((left, right) => left.firstDate.localeCompare(right.firstDate) || left.rule.localeCompare(right.rule));
  }

  async _effectiveAvailability({ group, person, from, until }: GroupRef & PersonRef & Window) {
    requireWindow({ from, until });
    const state = await this.#groups().findOne({ _id: group }, { projection: { rules: 1 } });
    return effectiveFor(state?.rules ?? [], person, { start: from, end: until })
      .map((interval) => ({ interval }));
  }

  async _isAvailable({ group, person, interval }: GroupRef & PersonRef & { interval: Interval }) {
    if (!validInterval(interval.start, interval.end)) throw new RangeError("The period must end after it starts.");
    const state = await this.#groups().findOne({ _id: group }, { projection: { rules: 1 } });
    return { available: covers(effectiveFor(state?.rules ?? [], person, interval), interval) };
  }

  async _hasAvailability({ group }: GroupRef) {
    const state = await this.#groups().findOne({ _id: group, "rules.0": { $exists: true } }, { projection: { _id: 1 } });
    return { available: state !== null };
  }
}
