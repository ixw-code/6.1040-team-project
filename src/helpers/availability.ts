import { clampInterval, subtractIntervals, unionIntervals, type TimedInterval } from "./recurrence.ts";

type AvailabilityPeriod = { kind: "AVAILABLE" | "UNAVAILABLE"; interval: TimedInterval };

function effective({ legacyPeriods, trackedPeriods, from, until }: {
  legacyPeriods: AvailabilityPeriod[];
  trackedPeriods: AvailabilityPeriod[];
  from: Date;
  until: Date;
}): { interval: TimedInterval }[] {
  const window = { start: from, end: until };
  const available: TimedInterval[] = [];
  const unavailable: TimedInterval[] = [];
  for (const { kind, interval } of [...legacyPeriods, ...trackedPeriods]) {
    const clipped = clampInterval(interval, window);
    if (!clipped) continue;
    (kind === "AVAILABLE" ? available : unavailable).push(clipped);
  }
  return subtractIntervals(unionIntervals(available), unavailable).map((interval) => ({ interval }));
}

function covered({ start, end, legacyPeriods, trackedPeriods }: {
  start: Date;
  end: Date;
  legacyPeriods: AvailabilityPeriod[];
  trackedPeriods: AvailabilityPeriod[];
}): { available: boolean } {
  const interval = { start, end };
  let coveredUntil = interval.start;
  for (const window of effective({ legacyPeriods, trackedPeriods, from: interval.start, until: interval.end })) {
    if (window.interval.start > coveredUntil) return { available: false };
    if (window.interval.end > coveredUntil) coveredUntil = window.interval.end;
    if (coveredUntil >= interval.end) return { available: true };
  }
  return { available: false };
}

function eligibleAssignmentRows({ entries, tasks, legacyPeriods, trackedPeriods, from, until }: {
  entries: { task: string; assignee?: string }[];
  tasks: { task: string; start?: Date; end?: Date }[];
  legacyPeriods: (AvailabilityPeriod & { person: string })[];
  trackedPeriods: (AvailabilityPeriod & { person: string })[];
  from: Date;
  until: Date;
}): { task: string; person: string; start: Date; end: Date }[] {
  return entries.flatMap(({ task, assignee }) => {
    if (!assignee) return [];
    const row = tasks.find((candidate) => candidate.task === task);
    if (!row?.start || !row.end || row.start < from || row.end > until) return [];
    const personLegacy = legacyPeriods.filter((period) => period.person === assignee);
    const personTracked = trackedPeriods.filter((period) => period.person === assignee);
    return covered({ start: row.start, end: row.end, legacyPeriods: personLegacy, trackedPeriods: personTracked }).available
      ? [{ task, person: assignee, start: row.start, end: row.end }]
      : [];
  });
}

function assignmentWindow({ entries, tasks }: {
  entries: { task: string; assignee?: string }[];
  tasks: { task: string; start?: Date; end?: Date }[];
}): { from: Date; until: Date } {
  const assigned = new Set(entries.filter(({ assignee }) => assignee !== undefined).map(({ task }) => task));
  const intervals = tasks.filter(({ task, start, end }) => assigned.has(task) && start && end);
  if (!intervals.length) return { from: new Date(0), until: new Date(1) };
  return {
    from: new Date(Math.min(...intervals.map(({ start }) => +start!))),
    until: new Date(Math.max(...intervals.map(({ end }) => +end!))),
  };
}

function scheduleCoverage({ people, legacyPeriods, trackedPeriods, from, until }: {
  people: { person: string }[];
  legacyPeriods: (AvailabilityPeriod & { person: string })[];
  trackedPeriods: (AvailabilityPeriod & { person: string })[];
  from: Date;
  until: Date;
}) {
  return people.flatMap(({ person }) => effective({
    legacyPeriods: legacyPeriods.filter((period) => period.person === person),
    trackedPeriods: trackedPeriods.filter((period) => period.person === person),
    from, until,
  }).map(({ interval }) => ({ person, interval })));
}

type AvailabilityWindowRow = AvailabilityPeriod & {
  availability: string;
  person: string;
};

type AvailabilityRuleWindowRow = AvailabilityPeriod & {
  rule: string;
  recurrence: "ONCE" | "WEEKLY";
  firstDate: string;
  throughDate?: string;
  startTime: string;
  endTime: string;
  endDayOffset: 0 | 1;
  timeZone: string;
  exceptions: {
    date: string;
    removed?: boolean;
    kind?: AvailabilityPeriod["kind"];
    startTime?: string;
    endTime?: string;
    endDayOffset?: 0 | 1;
  }[];
  occurrenceDate: string;
};

function combineAvailabilityWindow({ legacyAvailability, legacyRules, trackedRules }: {
  legacyAvailability: AvailabilityWindowRow[];
  legacyRules: AvailabilityRuleWindowRow[];
  trackedRules: (AvailabilityWindowRow & AvailabilityRuleWindowRow)[];
}) {
  const order = (a: AvailabilityPeriod, b: AvailabilityPeriod) => +a.interval.start - +b.interval.start;
  return {
    availability: [...legacyAvailability, ...trackedRules].sort(order)
      .map(({ availability, person, kind, interval }) => ({ availability, person, kind, interval })),
    rules: [...legacyRules, ...trackedRules].sort(order).map(({
      rule, recurrence, firstDate, throughDate, startTime, endTime, endDayOffset, timeZone,
      exceptions, occurrenceDate, kind, interval,
    }) => ({ rule, recurrence, firstDate, throughDate, startTime, endTime, endDayOffset, timeZone, exceptions, occurrenceDate, kind, interval })),
  };
}

function intervalBounds({ interval }: { interval: TimedInterval }) {
  return interval;
}

function optionalLocalDate({ value }: { value: string | null }): string | undefined {
  return value ?? undefined;
}

function optionalAssignee({ person }: { person: string | null }): string[] {
  return person === null ? [] : [person];
}

type ScheduledAssignment = { task: string; start?: Date; end?: Date; assignee?: string; source?: string; completedAt?: Date };

function autoAssignmentWindow({ tasks, person }: { tasks: ScheduledAssignment[]; person: string }) {
  return assignmentWindow({
    entries: tasks.filter((task) => task.assignee === person && task.source === "AUTO" && !task.completedAt)
      .map(({ task }) => ({ task, assignee: person })),
    tasks,
  });
}

function intervalCheckWindow({ interval }: { interval?: TimedInterval }) {
  return interval && interval.start < interval.end
    ? { from: interval.start, until: interval.end }
    : { from: new Date(0), until: new Date(1) };
}

function automaticCoverageWindow({ from, until, tasks }: { from: Date; until: Date; tasks: ScheduledAssignment[] }): Date {
  return tasks.reduce((end, task) => task.start && task.end && !task.completedAt
    && from <= task.start && task.start < until && end < task.end ? task.end : end, until);
}

export const availabilityComputations = {
  automaticCoverageWindow,
  intervalCheckWindow,
  autoAssignmentWindow,
  optionalAssignee,
  optionalLocalDate,
  intervalBounds,
  effectiveAvailability: effective,
  availabilityCovers: covered,
  eligibleAssignmentRows,
  assignmentWindow,
  scheduleCoverage,
  combineAvailabilityWindow,
};
