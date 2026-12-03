import { MongoServerError, type Db } from "mongodb";
import { addLocalDays, clampInterval, localDateAt, localDateTimeToInstant, subtractIntervals, unionIntervals, type TimedInterval } from "../../helpers/recurrence.ts";

export class TaskNotFound extends Error {}
export class TaskWeightInvalid extends Error {}
export class TaskIntervalInvalid extends Error {}
export class TaskStatusConflict extends Error {}
export class AvailabilityNotFound extends Error {}
export class PersonNotAvailable extends Error {}
export class ScheduleEntriesInvalid extends Error {}
export class ScheduleWindowInvalid extends Error {}
export class PreferencesInvalid extends Error {}
export class CompletionTimeInvalid extends Error {}

type Interval = { start: Date; end: Date };
type Source = "AUTO" | "MANUAL";
type Status = "PENDING" | "OVERDUE" | "COMPLETED" | "COMPLETED_LATE";
type PreferenceLevel = "PREFER" | "NEUTRAL" | "AVOID";
type TaskRef = { task: string };
type GroupRef = { group: string };
type PersonRef = { person: string };
type AvailabilityRef = { availability: string };
type AvailabilityKind = "AVAILABLE" | "UNAVAILABLE";
type AvailabilityRuleRef = { rule: string };
type AvailabilityException = { date: string; removed?: boolean; kind?: AvailabilityKind; startTime?: string; endTime?: string; endDayOffset?: 0 | 1 };
type AvailabilityRule = AvailabilityRuleRef & PersonRef & {
  kind: AvailabilityKind;
  recurrence: "ONCE" | "WEEKLY";
  firstDate: string;
  throughDate?: string;
  startTime: string;
  endTime: string;
  endDayOffset: 0 | 1;
  timeZone: string;
  exceptions: AvailabilityException[];
};
type Window = { from: Date; until: Date };
type ScheduleEntry = TaskRef & { assignee?: string };
type Preference = PersonRef & { item: string; preferenceLevel: PreferenceLevel };
type Completion = { completedBy: string; completedAt: Date };
type TaskDefinition = {
  item: string;
  category: string;
  weight: number;
  deadline?: Date;
  interval?: Interval;
};
type TaskSeriesRef = { rule: string };
type TaskSeriesDeleteScope = "FOLLOWING" | "ALL";
type TaskSeries = TaskSeriesRef & {
  item: string; category: string; weight: number; firstDate: string; throughDate: string; timeZone: string;
  interval?: { startTime: string; endTime: string; endDayOffset: 0 | 1 };
  deadline?: { time: string; dayOffset: number };
  defaultAssignee?: string;
  skippedDates: string[];
  active: boolean;
};
type Task = TaskRef & TaskDefinition & Partial<Completion> & { assignee?: string; source?: Source; series?: { rule: string; occurrenceDate: string } };
type TaskRow = Omit<Task, "interval"> & { start?: Date; end?: Date };
type ScheduledTaskRow = TaskRow & { seriesDetails: (TaskSeries & { occurrenceDate: string }) | null };
type Availability = AvailabilityRef & PersonRef & { interval: Interval };
type GroupState = {
  _id: string; version: number; tasks: Task[]; availabilities: Availability[];
  availabilityRules?: AvailabilityRule[]; taskSeries?: TaskSeries[];
};

const taskMissing = "This task doesn't exist in the schedule.";
const availabilityMissing = "There is no such availability.";
const costMultiplier: Record<PreferenceLevel, number> = { PREFER: 0.5, NEUTRAL: 1, AVOID: 2 };

function validLocalDateString(value: string): boolean {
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

function validDate(value: Date): boolean {
  return value instanceof Date && Number.isFinite(value.getTime());
}

function validInterval(start: Date, end: Date): boolean {
  return validDate(start) && validDate(end) && start < end;
}

function validTiming(deadline?: Date, interval?: Interval): boolean {
  return (deadline !== undefined || interval !== undefined)
    && (deadline === undefined || validDate(deadline))
    && (interval === undefined || (validInterval(interval.start, interval.end)
      && (deadline === undefined || interval.end <= deadline)));
}

function requireWindow({ from, until }: Window): void {
  if (!validInterval(from, until)) throw new ScheduleWindowInvalid("The period must end after it starts.");
}

function clearAssignment(task: Task): void {
  delete task.assignee;
  delete task.source;
}

function isCompleted<T extends Partial<Completion>>(task: T): task is T & Completion {
  return task.completedAt !== undefined && task.completedBy !== undefined;
}

function localInterval(date: string, startTime: string, endTime: string, endDayOffset: 0 | 1, timeZone: string): Interval {
  const endDate = endDayOffset ? addLocalDays(date, 1) : date;
  const start = localDateTimeToInstant(date, startTime, timeZone);
  const end = localDateTimeToInstant(endDate, endTime, timeZone);
  if (!validInterval(start, end)) throw new Error("Availability rule has an invalid time interval.");
  return { start, end };
}

function remapSeriesDate(date: string, oldFirstDate: string, newFirstDate: string): string | undefined {
  const difference = (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${oldFirstDate}T00:00:00Z`)) / 86_400_000;
  if (!Number.isInteger(difference) || difference < 0 || difference % 7 !== 0) return undefined;
  return addLocalDays(newFirstDate, difference);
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

function occurrences(rule: AvailabilityRule, from: Date, until: Date): { date: string; kind: AvailabilityKind; interval: Interval }[] {
  const fromDate = addLocalDays(localDateAt(from, rule.timeZone), -1);
  const untilDate = addLocalDays(localDateAt(until, rule.timeZone), 1);
  const dates = rule.recurrence === "ONCE"
    ? [rule.firstDate]
    : dateSpan(rule.firstDate, rule.throughDate, fromDate, untilDate);
  const result = [];
  for (const date of dates) {
    const exception = rule.exceptions.find((entry) => entry.date === date);
    if (exception?.removed) continue;
    const interval = localInterval(
      date,
      exception?.startTime ?? rule.startTime,
      exception?.endTime ?? rule.endTime,
      exception?.endDayOffset ?? rule.endDayOffset,
      rule.timeZone,
    );
    if (interval.start < until && from < interval.end) {
      result.push({ date, kind: exception?.kind ?? rule.kind, interval });
    }
  }
  return result;
}

function effectiveAvailability(state: GroupState, person: string, interval: Interval): TimedInterval[] {
  const positive = state.availabilities.filter((entry) => entry.person === person).map((entry) => entry.interval);
  const negative: Interval[] = [];
  for (const rule of state.availabilityRules ?? []) {
    if (rule.person !== person) continue;
    for (const occurrence of occurrences(rule, interval.start, interval.end)) {
      const clipped = clampInterval(occurrence.interval, interval);
      if (!clipped) continue;
      (occurrence.kind === "AVAILABLE" ? positive : negative).push(clipped);
    }
  }
  return subtractIntervals(unionIntervals(positive), negative);
}

function availableFor(state: GroupState, person: string, interval: Interval): boolean {
  let coveredUntil = interval.start;
  for (const window of effectiveAvailability(state, person, interval).sort((a, b) => +a.start - +b.start)) {
    if (window.start > coveredUntil) break;
    if (window.end > coveredUntil) coveredUntil = window.end;
    if (coveredUntil >= interval.end) return true;
  }
  return false;
}

function coversIntervals(intervals: Interval[], target: Interval): boolean {
  let coveredUntil = target.start;
  for (const window of unionIntervals(intervals).sort((a, b) => +a.start - +b.start)) {
    if (window.start > coveredUntil) return false;
    if (window.end > coveredUntil) coveredUntil = window.end;
    if (coveredUntil >= target.end) return true;
  }
  return false;
}

function availabilityRows(value: unknown): { person: string; interval: Interval }[] {
  if (!Array.isArray(value) || !value.every((entry) => entry && typeof entry.person === "string"
    && entry.interval && validInterval(entry.interval.start, entry.interval.end))) {
    throw new PersonNotAvailable("Availability data is invalid.");
  }
  return value;
}

function eligibleRows(value: unknown): (TaskRef & PersonRef & Interval)[] {
  if (!Array.isArray(value) || !value.every((entry) => entry && typeof entry.task === "string"
    && typeof entry.person === "string" && validInterval(entry.start, entry.end))) {
    throw new PersonNotAvailable("Availability eligibility data is invalid.");
  }
  return value;
}

function clearAssignments(tasks: Task[], matches: (task: Task) => boolean): TaskRef[] {
  const cleared: TaskRef[] = [];
  for (const task of tasks) {
    if (task.assignee !== undefined && !isCompleted(task) && matches(task)) {
      clearAssignment(task);
      cleared.push({ task: task.task });
    }
  }
  return cleared;
}

function workloadByPerson(tasks: Task[]): Map<string, number> {
  const workloads = new Map<string, number>();
  for (const { assignee, weight } of tasks) {
    if (assignee !== undefined) workloads.set(assignee, (workloads.get(assignee) ?? 0) + weight);
  }
  return workloads;
}

// Timing validation guarantees that at least one of the interval and deadline exists.
function taskStart(task: Task): Date {
  return task.interval?.start ?? task.deadline!;
}

function statusAt(task: Pick<Task, "interval" | "deadline" | "completedAt">, now: Date): Status {
  const cutoff = task.interval?.end ?? task.deadline!;
  if (task.completedAt) return task.completedAt > cutoff ? "COMPLETED_LATE" : "COMPLETED";
  return now > cutoff ? "OVERDUE" : "PENDING";
}

function taskOrder(a: Task, b: Task): number {
  return taskStart(a).getTime() - taskStart(b).getTime() || a.task.localeCompare(b.task);
}

function completionOrder(a: Task & Completion, b: Task & Completion): number {
  return a.completedAt.getTime() - b.completedAt.getTime() || a.task.localeCompare(b.task);
}

function inWindow(value: Date | undefined, { from, until }: Window): boolean {
  return value !== undefined && value >= from && value < until;
}

function taskRow({ interval, ...task }: Task): TaskRow {
  return interval ? { ...task, start: interval.start, end: interval.end } : task;
}

export class TaskSchedulingConcept {
  constructor(private readonly getDb: () => Db, private readonly now = () => new Date()) {}

  #groups() {
    return this.getDb().collection<GroupState>("task_scheduling_groups");
  }

  // Match the version read so all changes in a group, including multi-task batches,
  // commit together. A competing writer causes validation to run again on fresh state.
  async #update<Result>(group: string, change: (state: GroupState) => Result, create = false): Promise<Result> {
    const groups = this.#groups();
    while (true) {
      const existing = await groups.findOne({ _id: group });
      const state = existing ?? { _id: group, version: 0, tasks: [], availabilities: [], availabilityRules: [] };
      state.availabilityRules ??= [];
      state.taskSeries ??= [];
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

  async #updateTask<Result>(task: string, change: (entry: Task, state: GroupState) => Result): Promise<Result> {
    const group = await this.#groups().findOne({ "tasks.task": task }, { projection: { _id: 1 } });
    if (!group) throw new TaskNotFound(taskMissing);
    return this.#update(group._id, (state) => {
      const entry = state.tasks.find((candidate) => candidate.task === task);
      if (!entry) throw new TaskNotFound(taskMissing);
      return change(entry, state);
    });
  }

  async #tasks(group: string): Promise<Task[]> {
    const state = await this.#groups().findOne({ _id: group }, { projection: { tasks: 1 } });
    return state?.tasks ?? [];
  }

  async add({ group, item, category, weight, deadline, interval }: GroupRef & TaskDefinition): Promise<TaskRef> {
    if (!Number.isFinite(weight) || weight < 1 || weight > 10) {
      throw new TaskWeightInvalid("Task weight must be between 1 and 10.");
    }
    if (!validTiming(deadline, interval)) {
      throw new TaskIntervalInvalid("Provide a deadline or a valid interval that ends by the deadline when both are given.");
    }
    const task = crypto.randomUUID();
    return this.#update(group, (state) => {
      state.tasks.push({ task, item, category, weight, ...(deadline && { deadline }), ...(interval && { interval }) });
      return { task };
    }, true);
  }

  async remove({ task }: TaskRef): Promise<TaskRef> {
    return this.#updateTask(task, (entry, state) => {
      if (isCompleted(entry)) throw new TaskStatusConflict("A completed task cannot be removed.");
      if (entry.series) {
        const rule = state.taskSeries!.find((candidate) => candidate.rule === entry.series!.rule);
        if (rule && !rule.skippedDates.includes(entry.series.occurrenceDate)) rule.skippedDates.push(entry.series.occurrenceDate);
      }
      state.tasks.splice(state.tasks.indexOf(entry), 1);
      return { task };
    });
  }

  async createTaskSeries(input: Omit<TaskSeries, "rule" | "skippedDates" | "active"> & GroupRef): Promise<TaskSeriesRef & TaskRef> {
    const { group, ...fields } = input;
    if (!validLocalDateString(fields.firstDate) || !validLocalDateString(fields.throughDate) || fields.firstDate > fields.throughDate
      || !validTimezone(fields.timeZone) || !Number.isFinite(fields.weight) || fields.weight < 1 || fields.weight > 10
      || (!fields.interval && !fields.deadline)
      || (fields.interval && (!validClock(fields.interval.startTime) || !validClock(fields.interval.endTime)
        || (fields.interval.endDayOffset !== 0 && fields.interval.endDayOffset !== 1)))
      || (fields.deadline && (!validClock(fields.deadline.time) || !Number.isInteger(fields.deadline.dayOffset) || fields.deadline.dayOffset < 0 || fields.deadline.dayOffset > 1))
      || (fields.defaultAssignee && !fields.interval)) {
      throw new TaskIntervalInvalid("Task series fields are invalid.");
    }
    const firstInterval = fields.interval != null
      ? localInterval(fields.firstDate, fields.interval.startTime, fields.interval.endTime, fields.interval.endDayOffset, fields.timeZone)
      : undefined;
    const firstDeadline = fields.deadline != null
      ? localDateTimeToInstant(addLocalDays(fields.firstDate, fields.deadline.dayOffset), fields.deadline.time, fields.timeZone)
      : undefined;
    if (!validTiming(firstDeadline, firstInterval)) throw new TaskIntervalInvalid("Task series timing is invalid.");
    const rule = crypto.randomUUID();
    const { interval: intervalTemplate, deadline: deadlineTemplate, defaultAssignee, ...requiredFields } = fields;
    return this.#update(group, (state) => {
      state.taskSeries!.push({
        ...requiredFields, rule, skippedDates: [], active: true,
        ...(intervalTemplate != null && { interval: intervalTemplate }),
        ...(deadlineTemplate != null && { deadline: deadlineTemplate }),
        ...(defaultAssignee != null && { defaultAssignee }),
      });
      const task = crypto.randomUUID();
      state.tasks.push({
        task, item: fields.item, category: fields.category, weight: fields.weight,
        ...(firstInterval && { interval: firstInterval }), ...(firstDeadline && { deadline: firstDeadline }),
        ...(defaultAssignee != null && firstInterval && { assignee: defaultAssignee, source: "MANUAL" as const }),
        series: { rule, occurrenceDate: fields.firstDate },
      });
      return { rule, task };
    }, true);
  }

  async updateTaskSeries(input: Omit<TaskSeries, "skippedDates" | "active" | "interval" | "deadline" | "defaultAssignee"> & GroupRef & {
    interval?: TaskSeries["interval"] | null;
    deadline?: TaskSeries["deadline"] | null;
    defaultAssignee?: string | null;
  }): Promise<TaskSeriesRef> {
    const { group, rule, ...fields } = input;
    const interval = fields.interval ?? undefined;
    const deadline = fields.deadline ?? undefined;
    if (!validLocalDateString(fields.firstDate) || !validLocalDateString(fields.throughDate) || fields.firstDate > fields.throughDate
      || !validTimezone(fields.timeZone) || !Number.isFinite(fields.weight) || fields.weight < 1 || fields.weight > 10
      || (!interval && !deadline)
      || (interval && (!validClock(interval.startTime) || !validClock(interval.endTime)
        || (interval.endDayOffset !== 0 && interval.endDayOffset !== 1)))
      || (deadline && (!validClock(deadline.time) || !Number.isInteger(deadline.dayOffset)
        || deadline.dayOffset < 0 || deadline.dayOffset > 1))
      || (fields.defaultAssignee && !interval)) {
      throw new TaskIntervalInvalid("Task series fields are invalid.");
    }
    const firstInterval = interval
      ? localInterval(fields.firstDate, interval.startTime, interval.endTime, interval.endDayOffset, fields.timeZone)
      : undefined;
    const firstDeadline = deadline
      ? localDateTimeToInstant(addLocalDays(fields.firstDate, deadline.dayOffset), deadline.time, fields.timeZone)
      : undefined;
    if (!validTiming(firstDeadline, firstInterval)) throw new TaskIntervalInvalid("Task series timing is invalid.");
    return this.#update(group, (state) => {
      const existing = state.taskSeries!.find((entry) => entry.rule === rule);
      if (!existing) throw new TaskNotFound(taskMissing);
      const oldFirstDate = existing.firstDate;
      const { interval: _interval, deadline: _deadline, defaultAssignee, ...updatedFields } = fields;
      Object.assign(existing, updatedFields);
      if (interval === undefined) delete existing.interval;
      else existing.interval = interval;
      if (deadline === undefined) delete existing.deadline;
      else existing.deadline = deadline;
      if (defaultAssignee === null) delete existing.defaultAssignee;
      else if (defaultAssignee !== undefined) existing.defaultAssignee = defaultAssignee;

      existing.skippedDates = existing.skippedDates
        .map((date) => remapSeriesDate(date, oldFirstDate, existing.firstDate))
        .filter((date): date is string => Boolean(date && date <= existing.throughDate));

      for (const task of [...state.tasks]) {
        if (task.series?.rule !== rule || isCompleted(task)) continue;
        const occurrenceDate = remapSeriesDate(task.series.occurrenceDate, oldFirstDate, existing.firstDate);
        if (!occurrenceDate) continue;
        if (occurrenceDate > existing.throughDate) {
          state.tasks.splice(state.tasks.indexOf(task), 1);
          existing.skippedDates.push(occurrenceDate);
          continue;
        }
        const occurrenceInterval = interval
          ? localInterval(occurrenceDate, interval.startTime, interval.endTime, interval.endDayOffset, existing.timeZone)
          : undefined;
        const occurrenceDeadline = deadline
          ? localDateTimeToInstant(addLocalDays(occurrenceDate, deadline.dayOffset), deadline.time, existing.timeZone)
          : undefined;
        if (!validTiming(occurrenceDeadline, occurrenceInterval)) {
          throw new TaskIntervalInvalid("Updated task series timing is invalid for an existing occurrence.");
        }
        task.item = existing.item;
        task.category = existing.category;
        task.weight = existing.weight;
        task.series.occurrenceDate = occurrenceDate;
        if (occurrenceInterval) task.interval = occurrenceInterval;
        else {
          delete task.interval;
          clearAssignment(task);
        }
        if (occurrenceDeadline) task.deadline = occurrenceDeadline;
        else delete task.deadline;
        if (task.source === "AUTO" && task.assignee && occurrenceInterval && !availableFor(state, task.assignee, occurrenceInterval)) {
          clearAssignment(task);
        }
      }
      return { rule };
    });
  }

  async deleteTaskSeriesOccurrences(input: GroupRef & TaskSeriesRef & { scope: TaskSeriesDeleteScope; date?: string }): Promise<{ deleted: TaskRef[] }> {
    const { group, rule, scope, date } = input;
    if ((scope === "FOLLOWING" && (!date || !validLocalDateString(date)))) {
      throw new TaskNotFound(taskMissing);
    }
    return this.#update(group, (state) => {
      const series = state.taskSeries!.find((entry) => entry.rule === rule);
      if (!series) throw new TaskNotFound(taskMissing);
      if (scope === "FOLLOWING") {
        if (date! < series.firstDate || date! > series.throughDate
          || new Date(`${date}T00:00:00Z`).getUTCDay() !== new Date(`${series.firstDate}T00:00:00Z`).getUTCDay()) {
          throw new TaskNotFound(taskMissing);
        }
        const previous = addLocalDays(date!, -7);
        if (previous < series.firstDate) series.active = false;
        else series.throughDate = previous;
      } else if (scope === "ALL") {
        series.active = false;
      } else {
        throw new TaskNotFound(taskMissing);
      }

      const deleted: TaskRef[] = [];
      for (const task of [...state.tasks]) {
        if (task.series?.rule !== rule || isCompleted(task)) continue;
        if (scope === "FOLLOWING" && task.series.occurrenceDate < date!) continue;
        state.tasks.splice(state.tasks.indexOf(task), 1);
        if (!series.skippedDates.includes(task.series.occurrenceDate)) series.skippedDates.push(task.series.occurrenceDate);
        deleted.push({ task: task.task });
      }
      return { deleted };
    });
  }

  async removeTaskSeries({ group, rule }: GroupRef & TaskSeriesRef): Promise<TaskSeriesRef> {
    return this.#update(group, (state) => {
      const existing = state.taskSeries!.find((entry) => entry.rule === rule);
      if (!existing) throw new TaskNotFound(taskMissing);
      existing.active = false;
      return { rule };
    });
  }

  async skipTaskOccurrence({ group, rule, date }: GroupRef & TaskSeriesRef & { date: string }): Promise<TaskSeriesRef & { date: string }> {
    return this.#update(group, (state) => {
      const series = state.taskSeries!.find((entry) => entry.rule === rule);
      if (!series || !validLocalDateString(date) || date < series.firstDate || date > series.throughDate
        || new Date(`${date}T00:00:00Z`).getUTCDay() !== new Date(`${series.firstDate}T00:00:00Z`).getUTCDay()) {
        throw new TaskNotFound(taskMissing);
      }
      const generated = state.tasks.find((task) => task.series?.rule === rule && task.series.occurrenceDate === date);
      if (generated && isCompleted(generated)) throw new TaskStatusConflict("A completed occurrence cannot be skipped.");
      if (generated) state.tasks.splice(state.tasks.indexOf(generated), 1);
      if (!series.skippedDates.includes(date)) series.skippedDates.push(date);
      return { rule, date };
    });
  }

  async generateTaskOccurrences({ group, from, until }: GroupRef & Window): Promise<{ created: TaskRef[]; existing: TaskRef[]; skipped: string[] }> {
    if (!validInterval(from, until)) throw new ScheduleWindowInvalid("The period must end after it starts.");
    return this.#update(group, (state) => {
      const created: TaskRef[] = [];
      const existing: TaskRef[] = [];
      const skipped: string[] = [];
      for (const series of state.taskSeries!) {
        if (!series.active) continue;
        const fromDate = addLocalDays(localDateAt(from, series.timeZone), -1);
        const untilDate = addLocalDays(localDateAt(until, series.timeZone), 1);
        for (const date of dateSpan(series.firstDate, series.throughDate, fromDate, untilDate)) {
          const occurrenceKey = `${series.rule}:${date}`;
          if (series.skippedDates.includes(date)) { skipped.push(occurrenceKey); continue; }
          const present = state.tasks.find((task) => task.series?.rule === series.rule && task.series.occurrenceDate === date);
          if (present) { existing.push({ task: present.task }); continue; }
          const interval = series.interval
            ? localInterval(date, series.interval.startTime, series.interval.endTime, series.interval.endDayOffset, series.timeZone)
            : undefined;
          const deadline = series.deadline
            ? localDateTimeToInstant(addLocalDays(date, series.deadline.dayOffset), series.deadline.time, series.timeZone)
            : undefined;
          if (!validTiming(deadline, interval)) throw new TaskIntervalInvalid("Generated occurrence timing is invalid.");
          const task = crypto.randomUUID();
          state.tasks.push({
            task, item: series.item, category: series.category, weight: series.weight,
            ...(interval && { interval }), ...(deadline && { deadline }),
            ...(series.defaultAssignee && interval && { assignee: series.defaultAssignee, source: "MANUAL" as const }),
            series: { rule: series.rule, occurrenceDate: date },
          });
          created.push({ task });
        }
      }
      return { created, existing, skipped };
    }, true);
  }

  async _taskSeries({ group }: GroupRef): Promise<TaskSeries[]> {
    const state = await this.#groups().findOne({ _id: group }, { projection: { taskSeries: 1 } });
    return state?.taskSeries ?? [];
  }

  async _allTaskSeries(): Promise<(GroupRef & TaskSeries)[]> {
    const groups = await this.#groups().find({ taskSeries: { $elemMatch: { active: true } } }).toArray();
    return groups.flatMap((state) => (state.taskSeries ?? []).filter((series) => series.active).map((series) => ({ group: state._id, ...series })));
  }

  async updateDeadline({ task, deadline }: TaskRef & { deadline?: Date }): Promise<TaskRef> {
    return this.#updateTask(task, (entry) => {
      if (isCompleted(entry)) throw new TaskStatusConflict("A completed task's deadline cannot be changed.");
      if (!validTiming(deadline, entry.interval)) {
        throw new TaskIntervalInvalid("A task needs a deadline or an interval, and the deadline cannot precede the interval end.");
      }
      if (deadline === undefined) delete entry.deadline;
      else entry.deadline = deadline;
      return { task };
    });
  }

  async updateInterval({ task, interval, availability }: TaskRef & { interval?: Interval; availability?: unknown }): Promise<TaskRef> {
    const coverage = availability === undefined ? undefined : availabilityRows(availability);
    return this.#updateTask(task, (entry, state) => {
      if (isCompleted(entry)) throw new TaskStatusConflict("A completed task cannot be rescheduled.");
      if (!validTiming(entry.deadline, interval)) {
        throw new TaskIntervalInvalid("Provide a valid interval that ends by the deadline, or keep a deadline when clearing the interval.");
      }
      if (interval === undefined) {
        delete entry.interval;
        clearAssignment(entry);
      } else {
        if (entry.assignee) {
          const available = coverage === undefined
            ? availableFor(state, entry.assignee, interval)
            : coversIntervals(coverage.filter(({ person }) => person === entry.assignee).map((row) => row.interval), interval);
          if (!available && entry.source === "MANUAL" && coverage !== undefined) {
            throw new PersonNotAvailable("The current assignee is not available for the new interval.");
          }
          if (!available && entry.source === "AUTO") clearAssignment(entry);
        }
        entry.interval = interval;
      }
      return { task };
    });
  }

  async addAvailability({ group, person, start, end }: GroupRef & PersonRef & Interval): Promise<AvailabilityRef> {
    if (!validInterval(start, end)) throw new TaskIntervalInvalid("Availability interval must end after it starts.");
    const availability = crypto.randomUUID();
    return this.#update(group, (state) => {
      state.availabilities.push({ availability, person, interval: { start, end } });
      return { availability };
    }, true);
  }

  async addAvailabilityRule(input: GroupRef & PersonRef & Omit<AvailabilityRule, "rule" | "person" | "exceptions">): Promise<AvailabilityRuleRef & { freed: TaskRef[] }> {
    const { group, person, ...fields } = input;
    if (!validLocalDateString(fields.firstDate)
      || !["AVAILABLE", "UNAVAILABLE"].includes(fields.kind)
      || !["ONCE", "WEEKLY"].includes(fields.recurrence)
      || (fields.recurrence === "WEEKLY" && (!fields.throughDate || !validLocalDateString(fields.throughDate) || fields.throughDate < fields.firstDate))
      || (fields.recurrence === "ONCE" && fields.throughDate !== undefined)
      || !validClock(fields.startTime) || !validClock(fields.endTime)
      || (fields.endDayOffset !== 0 && fields.endDayOffset !== 1)
      || !validTimezone(fields.timeZone)) {
      throw new TaskIntervalInvalid("Availability rule fields are invalid.");
    }
    localInterval(fields.firstDate, fields.startTime, fields.endTime, fields.endDayOffset, fields.timeZone);
    const rule = crypto.randomUUID();
    return this.#update(group, (state) => {
      state.availabilityRules!.push({ rule, person, ...fields, exceptions: [] });
      const freed = fields.kind === "UNAVAILABLE"
        ? clearAssignments(state.tasks, (task) => task.source === "AUTO" && task.assignee === person
          && task.interval !== undefined && !availableFor(state, person, task.interval))
        : [];
      return { rule, freed };
    }, true);
  }

  async updateAvailabilityRule(input: GroupRef & AvailabilityRuleRef & PersonRef & Omit<AvailabilityRule, "rule" | "person" | "exceptions">): Promise<AvailabilityRuleRef & { freed: TaskRef[] }> {
    const { group, rule, person, ...fields } = input;
    if (!validLocalDateString(fields.firstDate)
      || !["AVAILABLE", "UNAVAILABLE"].includes(fields.kind)
      || !["ONCE", "WEEKLY"].includes(fields.recurrence)
      || (fields.recurrence === "WEEKLY" && (!fields.throughDate || !validLocalDateString(fields.throughDate) || fields.throughDate < fields.firstDate))
      || (fields.recurrence === "ONCE" && fields.throughDate !== undefined)
      || !validClock(fields.startTime) || !validClock(fields.endTime)
      || (fields.endDayOffset !== 0 && fields.endDayOffset !== 1)
      || !validTimezone(fields.timeZone)) throw new TaskIntervalInvalid("Availability rule fields are invalid.");
    localInterval(fields.firstDate, fields.startTime, fields.endTime, fields.endDayOffset, fields.timeZone);
    return this.#update(group, (state) => {
      const entry = state.availabilityRules!.find((candidate) => candidate.rule === rule && candidate.person === person);
      if (!entry) throw new AvailabilityNotFound(availabilityMissing);
      Object.assign(entry, fields);
      if (fields.recurrence === "ONCE") delete entry.throughDate;
      const freed = clearAssignments(state.tasks, (task) => task.source === "AUTO" && task.assignee === entry.person
        && task.interval !== undefined && !availableFor(state, entry.person, task.interval));
      return { rule, freed };
    });
  }

  async removeAvailabilityRule({ group, rule, person }: GroupRef & AvailabilityRuleRef & PersonRef): Promise<{ rule: string; freed: TaskRef[] }> {
    return this.#update(group, (state) => {
      const index = state.availabilityRules!.findIndex((entry) => entry.rule === rule && entry.person === person);
      if (index < 0) throw new AvailabilityNotFound(availabilityMissing);
      state.availabilityRules!.splice(index, 1);
      const freed = clearAssignments(state.tasks, (task) => task.source === "AUTO" && task.assignee === person
        && task.interval !== undefined && !availableFor(state, person, task.interval));
      return { rule, freed };
    });
  }

  async setAvailabilityException(input: GroupRef & AvailabilityRuleRef & PersonRef & AvailabilityException): Promise<AvailabilityRuleRef & { date: string; freed: TaskRef[] }> {
    const { group, rule, person, date, removed = false, kind, startTime, endTime, endDayOffset } = input;
    if (!validLocalDateString(date) || (startTime != null && !validClock(startTime))
      || (endTime != null && !validClock(endTime))
      || (endDayOffset != null && endDayOffset !== 0 && endDayOffset !== 1)) {
      throw new TaskIntervalInvalid("Availability exception fields are invalid.");
    }
    return this.#update(group, (state) => {
      const entry = state.availabilityRules!.find((candidate) => candidate.rule === rule && candidate.person === person);
      if (!entry || date < entry.firstDate || (entry.recurrence === "ONCE" && date !== entry.firstDate)
        || (entry.throughDate !== undefined && date > entry.throughDate)
        || (entry.recurrence === "WEEKLY" && (new Date(`${date}T00:00:00Z`).getUTCDay() !== new Date(`${entry.firstDate}T00:00:00Z`).getUTCDay()))) {
        throw new AvailabilityNotFound(availabilityMissing);
      }
      entry.exceptions = entry.exceptions.filter((exception) => exception.date !== date);
      if (removed || kind != null || startTime != null || endTime != null || endDayOffset != null) {
        entry.exceptions.push({ date, removed, ...(kind != null && { kind }), ...(startTime != null && { startTime }), ...(endTime != null && { endTime }), ...(endDayOffset != null && { endDayOffset }) });
      }
      const freed = clearAssignments(state.tasks, (task) => task.source === "AUTO" && task.assignee === entry.person
        && task.interval !== undefined && !availableFor(state, entry.person, task.interval));
      return { rule, date, freed };
    });
  }

  async _availabilityRead(input: GroupRef & PersonRef & Window) {
    const [availability, rules] = await Promise.all([this._availabilityWindow(input), this._availabilityRules(input)]);
    return { availability, rules };
  }

  async _availabilityRules({ group, person, from, until }: GroupRef & PersonRef & Window): Promise<
    (AvailabilityRule & { occurrenceDate: string; interval: Interval })[]
  > {
    if (!validInterval(from, until)) throw new ScheduleWindowInvalid("The period must end after it starts.");
    const state = await this.#groups().findOne({ _id: group }, { projection: { availabilityRules: 1 } });
    return (state?.availabilityRules ?? []).filter((rule) => rule.person === person)
      .flatMap((rule) => occurrences(rule, from, until).map((entry) => ({ ...rule, occurrenceDate: entry.date, interval: entry.interval })))
      .sort((left, right) => +left.interval.start - +right.interval.start || left.rule.localeCompare(right.rule));
  }

  async _availabilityWindow({ group, person, from, until }: GroupRef & PersonRef & Window): Promise<
    (AvailabilityRef & { person: string; kind: AvailabilityKind; interval: Interval; rule?: string; occurrenceDate?: string })[]
  > {
    if (!validInterval(from, until)) throw new ScheduleWindowInvalid("The period must end after it starts.");
    const state = await this.#groups().findOne({ _id: group }, { projection: { availabilities: 1, availabilityRules: 1 } });
    if (!state) return [];
    const legacy = state.availabilities.filter((entry) => entry.person === person && entry.interval.start < until && from < entry.interval.end)
      .map((entry) => ({ availability: entry.availability, person, kind: "AVAILABLE" as const, interval: entry.interval }));
    const rules = (state.availabilityRules ?? []).filter((rule) => rule.person === person)
      .flatMap((rule) => occurrences(rule, from, until).map(({ date, kind, interval }) => ({
        availability: `${rule.rule}:${date}`, person, kind, interval, rule: rule.rule, occurrenceDate: date,
      })));
    return [...legacy, ...rules].sort((left, right) => +left.interval.start - +right.interval.start || left.availability.localeCompare(right.availability));
  }

  async _effectiveAvailability({ group, person, from, until }: GroupRef & PersonRef & Window): Promise<{ interval: Interval }[]> {
    if (!validInterval(from, until)) throw new ScheduleWindowInvalid("The period must end after it starts.");
    const state = await this.#groups().findOne({ _id: group }, { projection: { availabilities: 1, availabilityRules: 1 } });
    if (!state) return [];
    return effectiveAvailability(state, person, { start: from, end: until })
      .map((interval) => clampInterval(interval, { start: from, end: until }))
      .filter((interval): interval is TimedInterval => interval !== null)
      .map((interval) => ({ interval }));
  }

  async removeAvailability({ availability }: AvailabilityRef): Promise<{ freed: TaskRef[] }> {
    const group = await this.#groups().findOne({ "availabilities.availability": availability }, { projection: { _id: 1 } });
    if (!group) throw new AvailabilityNotFound(availabilityMissing);
    return this.#update(group._id, (state) => {
      const index = state.availabilities.findIndex((entry) => entry.availability === availability);
      if (index < 0) throw new AvailabilityNotFound(availabilityMissing);
      const [{ person }] = state.availabilities.splice(index, 1);
      return { freed: clearAssignments(state.tasks, (task) =>
        task.source === "AUTO" && task.assignee === person && task.interval !== undefined && !availableFor(state, person, task.interval),
      ) };
    });
  }

  async removePerson({ group, person }: GroupRef & PersonRef): Promise<{ freed: TaskRef[] }> {
    return this.#update(group, (state) => {
      state.availabilities = state.availabilities.filter((entry) => entry.person !== person);
      state.availabilityRules = (state.availabilityRules ?? []).filter((entry) => entry.person !== person);
      for (const series of state.taskSeries ?? []) {
        if (series.defaultAssignee === person) delete series.defaultAssignee;
      }
      return { freed: clearAssignments(state.tasks, (task) => task.assignee === person) };
    });
  }

  async deactivateTaskSeriesForItem({ group, item }: GroupRef & { item: string }): Promise<{ deactivated: TaskSeriesRef[] }> {
    return this.#update(group, (state) => {
      const deactivated: TaskSeriesRef[] = [];
      for (const series of state.taskSeries ?? []) {
        if (series.item === item && series.active) {
          series.active = false;
          deactivated.push({ rule: series.rule });
        }
      }
      return { deactivated };
    });
  }

  async setSchedule({ group, entries, eligible }: GroupRef & {
    entries: ScheduleEntry[];
    eligible?: unknown;
  }): Promise<{ entries: ScheduleEntry[] }> {
    const allowedRows = eligible === undefined ? undefined : eligibleRows(eligible);
    return this.#update(group, (state) => {
      const tasks = new Map(state.tasks.map((task) => [task.task, task]));
      const selected = new Map<Task, string | undefined>();
      for (const entry of entries) {
        const task = tasks.get(entry.task);
        if (!task) throw new TaskNotFound("One of these tasks is not on this schedule.");
        if (isCompleted(task)) throw new TaskStatusConflict("A completed task cannot be reassigned.");
        if (!task.interval) throw new TaskIntervalInvalid("Task must have a scheduled interval before assignment.");
        if (selected.has(task) && selected.get(task) !== entry.assignee) {
          throw new ScheduleEntriesInvalid("A task cannot have conflicting assignments in one batch.");
        }
        selected.set(task, entry.assignee);
      }
      if (allowedRows !== undefined) {
        const allowed = new Map(allowedRows.map((row) => [row.task, row]));
        for (const [task, assignee] of selected) {
          if (assignee === undefined) continue;
          const coverage = allowed.get(task.task);
          if (coverage?.person !== assignee || !task.interval
            || +coverage.start !== +task.interval.start || +coverage.end !== +task.interval.end) {
            throw new PersonNotAvailable("This person is not available for the task interval.");
          }
        }
      }
      for (const [task, assignee] of selected) {
        if (assignee === undefined) clearAssignment(task);
        else {
          task.assignee = assignee;
          task.source = "MANUAL";
        }
      }
      return { entries };
    });
  }

  async recheckAutoAssignments({ group, person, from, until, availability }: GroupRef & PersonRef & Window & {
    availability: { interval: Interval }[];
  }): Promise<{ freed: TaskRef[] }> {
    requireWindow({ from, until });
    const coverage = availability.map(({ interval }) => interval);
    return this.#update(group, (state) => ({
      freed: clearAssignments(state.tasks, (task) => task.source === "AUTO" && task.assignee === person
        && task.interval !== undefined && from <= task.interval.start && task.interval.end <= until
        && !coversIntervals(coverage, task.interval)),
    }));
  }

  async autoSchedule({ group, from, until, people, preferences, onlyUnassigned, availability }: GroupRef & Window & {
    people: PersonRef[];
    preferences: Preference[];
    onlyUnassigned: boolean;
    availability?: unknown;
  }): Promise<{ scheduled: (TaskRef & PersonRef)[]; unassigned: TaskRef[] }> {
    const window = { from, until };
    requireWindow(window);
    const suppliedAvailability = availability === undefined ? undefined : availabilityRows(availability);
    const candidates = new Map(people.map(({ person }) => [person, new Map<string, PreferenceLevel>()]));
    for (const { person, item, preferenceLevel } of preferences) {
      const levels = candidates.get(person);
      const previous = levels?.get(item);
      if (!levels || !Object.hasOwn(costMultiplier, preferenceLevel)
        || (previous !== undefined && previous !== preferenceLevel)) {
        throw new PreferencesInvalid("The supplied preferences are invalid.");
      }
      levels.set(item, preferenceLevel);
    }

    return this.#update(group, (state) => {
      const tasks = state.tasks.filter((task) => !isCompleted(task) && inWindow(task.interval?.start, window))
        .sort(taskOrder);
      if (!onlyUnassigned) clearAssignments(tasks, (task) => task.source === "AUTO");

      const workloads = workloadByPerson(state.tasks);
      const scheduled: (TaskRef & PersonRef)[] = [];
      const unassigned: TaskRef[] = [];
      for (const task of tasks) {
        if (task.assignee !== undefined) continue;
        let lowestCost = Infinity;
        let tied: string[] = [];
        for (const [person, levels] of candidates) {
          const periods = suppliedAvailability?.filter((entry) => entry.person === person).map(({ interval }) => interval);
          if (suppliedAvailability === undefined
            ? !availableFor(state, person, task.interval!)
            : !coversIntervals(periods ?? [], task.interval!)) continue;
          const multiplier = costMultiplier[levels.get(task.item) ?? "NEUTRAL"];
          const cost = (workloads.get(person) ?? 0) + task.weight * multiplier;
          if (cost < lowestCost) {
            lowestCost = cost;
            tied = [person];
          } else if (cost === lowestCost) tied.push(person);
        }
        if (tied.length === 0) {
          unassigned.push({ task: task.task });
          continue;
        }
        const person = tied[Math.floor(Math.random() * tied.length)];
        task.assignee = person;
        task.source = "AUTO";
        workloads.set(person, (workloads.get(person) ?? 0) + task.weight);
        scheduled.push({ task: task.task, person });
      }
      return { scheduled, unassigned };
    });
  }

  async reset({ group, from, until }: GroupRef & Window): Promise<{ cleared: TaskRef[] }> {
    const window = { from, until };
    requireWindow(window);
    return this.#update(group, (state) => ({
      cleared: clearAssignments(state.tasks, (task) => task.source === "AUTO" && inWindow(task.interval?.start, window)),
    }));
  }

  async complete({ task, completedBy, completedAt }: TaskRef & Completion): Promise<TaskRef & Completion> {
    return this.#updateTask(task, (entry) => {
      if (isCompleted(entry)) throw new TaskStatusConflict("Task has already been completed.");
      if (!validDate(completedAt)) throw new CompletionTimeInvalid("Provide a valid completion time.");
      entry.completedBy = completedBy;
      entry.completedAt = completedAt;
      return { task, completedBy, completedAt };
    });
  }

  async uncomplete({ task }: TaskRef): Promise<TaskRef & { lastCompletedBy: string; lastCompletedAt: Date }> {
    return this.#updateTask(task, (entry, state) => {
      if (!isCompleted(entry)) throw new TaskStatusConflict("This task is not completed.");
      const { completedBy: lastCompletedBy, completedAt: lastCompletedAt } = entry;
      const reopened: Task = entry;
      delete reopened.completedBy;
      delete reopened.completedAt;
      if (entry.assignee !== undefined && !availableFor(state, entry.assignee, entry.interval!)) clearAssignment(entry);
      return { task, lastCompletedBy, lastCompletedAt };
    });
  }

  async _get({ task }: TaskRef): Promise<(GroupRef & Omit<Task, "task">)[]> {
    const state = await this.#groups().findOne({ "tasks.task": task }, { projection: { "tasks.$": 1 } });
    if (!state) return [];
    const [{ task: _task, ...details }] = state.tasks;
    return [{ group: state._id, ...details }];
  }

  async _completionContext({ task }: TaskRef): Promise<
    (GroupRef & { item: string; assignee?: string; dueAt: Date; completion: "INCOMPLETE" | "COMPLETED" })[]
  > {
    const [details] = await this._get({ task });
    if (!details) return [];
    const { group, item, assignee, deadline, interval } = details;
    return [{
      group, item, ...(assignee !== undefined && { assignee }),
      dueAt: deadline ?? interval!.end,
      completion: isCompleted(details) ? "COMPLETED" : "INCOMPLETE",
    }];
  }

  async _status({ task, asOf }: TaskRef & { asOf: Date }): Promise<{ status: Status }[]> {
    const [details] = await this._get({ task });
    return details ? [{ status: statusAt(details, asOf) }] : [];
  }

  async _incomplete({ task }: TaskRef): Promise<GroupRef[]> {
    const [details] = await this._get({ task });
    return details && !isCompleted(details) ? [{ group: details.group }] : [];
  }

  async _tasks({ group }: GroupRef): Promise<TaskRow[]> {
    return (await this.#tasks(group)).sort(taskOrder).map(taskRow);
  }

  async _schedule({ group, from, until }: GroupRef & Window): Promise<ScheduledTaskRow[]> {
    const window = { from, until };
    const state = await this.#groups().findOne({ _id: group }, { projection: { tasks: 1, taskSeries: 1 } });
    if (!state) return [];
    return state.tasks.filter((task) => inWindow(task.interval?.start, window)
      || inWindow(task.deadline, window)).sort(taskOrder).map((task) => {
        const details = task.series && (state.taskSeries ?? []).find(({ rule }) => rule === task.series?.rule);
        return {
          ...taskRow(task),
          seriesDetails: details && task.series ? { ...details, occurrenceDate: task.series.occurrenceDate } : null,
        };
      });
  }

  async _pending({ group, asOf }: GroupRef & { asOf: Date }): Promise<
    (TaskRef & Pick<Task, "item" | "assignee" | "interval" | "deadline"> & { status: Status })[]
  > {
    const tasks = await this.#tasks(group);
    const now = this.now();
    return tasks.filter((task) => !isCompleted(task) && startsOrDueAfter(task, asOf)).sort(taskOrder)
      .map((task) => ({
        task: task.task,
        item: task.item,
        ...(task.assignee !== undefined && { assignee: task.assignee }),
        ...(task.interval && { interval: task.interval }),
        ...(task.deadline && { deadline: task.deadline }),
        status: statusAt(task, now),
      }));
  }

  async _completed({ group, asOf }: GroupRef & { asOf: Date }): Promise<
    (TaskRef & Completion & { item: string; status: Status })[]
  > {
    return (await this.#tasks(group)).filter(isCompleted).filter((task) => startsOrDueAfter(task, asOf))
      .sort(taskOrder).map((task) => ({ ...completionRow(task), item: task.item }));
  }

  async _completedByPerson({ group, person }: GroupRef & PersonRef): Promise<
    (TaskRef & { completedAt: Date; status: Status })[]
  > {
    return (await this.#tasks(group)).filter(isCompleted).filter((task) => task.completedBy === person)
      .sort(completionOrder).map((task) => ({
        task: task.task, completedAt: task.completedAt,
        status: statusAt(task, task.completedAt),
      }));
  }

  async _completedInInterval({ group, from, until }: GroupRef & Window): Promise<
    (TaskRef & Completion & { status: Status })[]
  > {
    const window = { from, until };
    return (await this.#tasks(group)).filter(isCompleted).filter((task) => inWindow(task.completedAt, window))
      .sort(completionOrder).map(completionRow);
  }

  async _availability({ group, person }: GroupRef & PersonRef): Promise<(AvailabilityRef & { interval: Interval })[]> {
    const state = await this.#groups().findOne({ _id: group }, { projection: { availabilities: 1 } });
    return (state?.availabilities ?? []).filter((entry) => entry.person === person)
      .sort((a, b) => a.interval.start.getTime() - b.interval.start.getTime() || a.availability.localeCompare(b.availability))
      .map(({ availability, interval }) => ({ availability, interval }));
  }

  async _availabilityPeriods({ group, person, from, until }: GroupRef & PersonRef & Window): Promise<{
    periods: { kind: AvailabilityKind; interval: Interval }[];
  }> {
    if (!validInterval(from, until)) throw new ScheduleWindowInvalid("The period must end after it starts.");
    const state = await this.#groups().findOne({ _id: group }, { projection: { availabilities: 1, availabilityRules: 1 } });
    if (!state) return { periods: [] };
    const legacy = state.availabilities.filter((entry) => entry.person === person && entry.interval.start < until && from < entry.interval.end)
      .map(({ interval }) => ({ kind: "AVAILABLE" as const, interval }));
    const rules = (state.availabilityRules ?? []).filter((rule) => rule.person === person)
      .flatMap((rule) => occurrences(rule, from, until).map(({ kind, interval }) => ({ kind, interval })));
    return { periods: [...legacy, ...rules] };
  }

  async _assignmentTasks({ group }: GroupRef): Promise<{ tasks: TaskRow[] }> {
    return { tasks: (await this.#tasks(group)).map(taskRow) };
  }

  async _availabilityPeriodsForGroup({ group, from, until }: GroupRef & Window): Promise<{
    periods: { person: string; kind: AvailabilityKind; interval: Interval }[];
  }> {
    if (!validInterval(from, until)) throw new ScheduleWindowInvalid("The period must end after it starts.");
    const state = await this.#groups().findOne({ _id: group }, { projection: { availabilities: 1, availabilityRules: 1 } });
    if (!state) return { periods: [] };
    const periods: { person: string; kind: AvailabilityKind; interval: Interval }[] = state.availabilities
      .filter((entry) => entry.interval.start < until && from < entry.interval.end)
      .map(({ person, interval }) => ({ person, kind: "AVAILABLE" as const, interval }));
    for (const rule of state.availabilityRules ?? []) {
      periods.push(...occurrences(rule, from, until).map(({ kind, interval }) => ({ person: rule.person, kind, interval })));
    }
    return { periods };
  }

  async _isAvailable({ task, person }: TaskRef & PersonRef): Promise<{ available: boolean }> {
    const state = await this.#groups().findOne({ "tasks.task": task }, { projection: { "tasks.$": 1, availabilities: 1, availabilityRules: 1 } });
    const interval = state?.tasks[0]?.interval;
    return { available: state !== null && interval !== undefined && availableFor(state, person, interval) };
  }

  async _hasAvailability({ group }: GroupRef): Promise<{ available: boolean }> {
    const found = await this.#groups().findOne({ _id: group, $or: [
      { "availabilities.0": { $exists: true } }, { "availabilityRules.0": { $exists: true } },
    ] }, {
      projection: { _id: 1 },
    });
    return { available: found !== null };
  }

  async _workload({ group, person }: GroupRef & PersonRef): Promise<{ workload: number }> {
    return { workload: workloadByPerson(await this.#tasks(group)).get(person) ?? 0 };
  }
}

function startsOrDueAfter(task: Task, cutoff: Date): boolean {
  return (task.interval !== undefined && task.interval.start > cutoff)
    || (task.deadline !== undefined && task.deadline > cutoff);
}

function completionRow(task: Task & Completion): TaskRef & Completion & { status: Status } {
  return {
    task: task.task,
    completedBy: task.completedBy,
    completedAt: task.completedAt,
    status: statusAt(task, task.completedAt),
  };
}
