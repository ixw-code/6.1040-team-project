import { describe, expect, test } from "bun:test";
import { MongoClient } from "mongodb";
import {
  TaskSchedulingConcept, TaskNotFound, TaskWeightInvalid, TaskIntervalInvalid,
  TaskStatusConflict, AvailabilityNotFound, ScheduleEntriesInvalid,
  ScheduleWindowInvalid, PreferencesInvalid, CompletionTimeInvalid,
} from "../../src/concepts/TaskScheduling/TaskScheduling.ts";
import { mongoConnectionString } from "../../src/db.ts";
import { useMongoTestDb } from "../helpers/mongo.ts";

const database = useMongoTestDb("scheduling");
const at = (hour: number) => new Date(Date.UTC(2026, 0, 1, hour));
const interval = (start: number, end: number) => ({ start: at(start), end: at(end) });
const intervalAt = (start: string, end: string) => ({ start: new Date(start), end: new Date(end) });
const definition = { item: "chore", category: "kitchen", weight: 3 };

describe("TaskScheduling task lifecycle", () => {
  test("stores snapshot fields, updates timing, and removes tasks", async () => {
    const concept = new TaskSchedulingConcept(database);
    const { task } = await concept.add({ group: "lifecycle", ...definition, interval: interval(2, 4) });
    expect(await concept._get({ task })).toEqual([{
      group: "lifecycle", ...definition, interval: interval(2, 4),
    }]);
    await expect(concept.updateDeadline({ task, deadline: at(3) })).rejects.toBeInstanceOf(TaskIntervalInvalid);
    await concept.updateDeadline({ task, deadline: at(6) });
    await expect(concept.updateInterval({ task, interval: interval(4, 7) })).rejects.toBeInstanceOf(TaskIntervalInvalid);
    await concept.updateInterval({ task, interval: interval(4, 6) });
    await concept.updateDeadline({ task });
    await expect(concept.updateInterval({ task })).rejects.toBeInstanceOf(TaskIntervalInvalid);
    expect(await concept.remove({ task })).toEqual({ task });
    expect(await concept._get({ task })).toEqual([]);
    await expect(concept.remove({ task })).rejects.toBeInstanceOf(TaskNotFound);
  });

  test("refuses bad weights, invalid dates, and missing or incompatible timings", async () => {
    const concept = new TaskSchedulingConcept(database);
    const input = { group: "invalid", ...definition };
    for (const weight of [NaN, Infinity, 0.9, 10.1]) {
      await expect(concept.add({ ...input, weight, deadline: at(8) })).rejects.toBeInstanceOf(TaskWeightInvalid);
    }
    for (const timing of [{}, { interval: interval(4, 4) }, { deadline: new Date(NaN) },
      { interval: interval(4, 6), deadline: at(5) }]) {
      await expect(concept.add({ ...input, ...timing })).rejects.toBeInstanceOf(TaskIntervalInvalid);
    }
    await expect(concept.updateInterval({ task: "missing" })).rejects.toBeInstanceOf(TaskNotFound);
    expect(await concept._tasks({ group: input.group })).toEqual([]);
  });

  test("allows only one of concurrent removal and completion to succeed", async () => {
    const first = new TaskSchedulingConcept(database);
    const second = new TaskSchedulingConcept(database);
    const { task } = await first.add({ group: "completion-race", ...definition, deadline: at(8) });
    const [removal, completion] = await Promise.allSettled([
      first.remove({ task }),
      second.complete({ task, completedBy: "alice", completedAt: at(7) }),
    ]);
    if (completion.status === "fulfilled") {
      expect(removal.status).toBe("rejected");
      if (removal.status === "rejected") expect(removal.reason).toBeInstanceOf(TaskStatusConflict);
      expect(await first._get({ task })).toMatchObject([{ completedBy: "alice", completedAt: at(7) }]);
    } else {
      expect(completion.reason).toBeInstanceOf(TaskNotFound);
      expect(removal.status).toBe("fulfilled");
      expect(await first._get({ task })).toEqual([]);
    }
  });

  test("reads task windows and derives status with boundary and completion queries", async () => {
    const group = "status";
    const concept = new TaskSchedulingConcept(database, () => at(8));
    const { task: late } = await concept.add({ group, ...definition, interval: interval(2, 3), deadline: at(6) });
    const { task: onTime } = await concept.add({ group, ...definition, deadline: at(9) });
    const { task: overdue } = await concept.add({ group, ...definition, deadline: at(7) });
    const { task: due } = await concept.add({ group, ...definition, deadline: at(8) });
    expect(await concept.complete({ task: late, completedBy: "alice", completedAt: at(4) }))
      .toEqual({ task: late, completedBy: "alice", completedAt: at(4) });
    await concept.complete({ task: onTime, completedBy: "alice", completedAt: at(9) });
    expect(await concept._completionContext({ task: late })).toEqual([
      { group, item: definition.item, dueAt: at(6), completion: "COMPLETED" },
    ]);
    expect(await concept._completionContext({ task: overdue })).toEqual([
      { group, item: definition.item, dueAt: at(7), completion: "INCOMPLETE" },
    ]);
    expect(await concept._completionContext({ task: "missing" })).toEqual([]);
    expect(await concept._status({ task: late, asOf: at(2) })).toEqual([{ status: "COMPLETED_LATE" }]);
    expect(await concept._status({ task: onTime, asOf: at(10) })).toEqual([{ status: "COMPLETED" }]);
    expect(await concept._status({ task: overdue, asOf: at(7) })).toEqual([{ status: "PENDING" }]);
    expect(await concept._status({ task: overdue, asOf: at(8) })).toEqual([{ status: "OVERDUE" }]);
    expect(await concept._status({ task: "missing", asOf: at(8) })).toEqual([]);
    expect(await concept._incomplete({ task: overdue })).toEqual([{ group }]);
    expect(await concept._incomplete({ task: late })).toEqual([]);
    expect(await concept._incomplete({ task: "missing" })).toEqual([]);
    expect((await concept._tasks({ group })).map(({ task }) => task)).toEqual([late, overdue, due, onTime]);
    expect((await concept._schedule({ group, from: at(6), until: at(8) })).map(({ task }) => task))
      .toEqual([late, overdue]);
    expect((await concept._pending({ group, asOf: at(6) })).map(({ task, status }) => ({ task, status })))
      .toEqual([{ task: overdue, status: "OVERDUE" }, { task: due, status: "PENDING" }]);
    expect((await concept._completed({ group, asOf: at(3) })).map(({ status }) => status))
      .toEqual(["COMPLETED_LATE", "COMPLETED"]);
    expect((await concept._completedByPerson({ group, person: "alice" })).map(({ task }) => task))
      .toEqual([late, onTime]);
    expect((await concept._completedInInterval({ group, from: at(4), until: at(9) })).map(({ task }) => task))
      .toEqual([late]);
    await expect(concept.updateDeadline({ task: late })).rejects.toBeInstanceOf(TaskStatusConflict);
    await expect(concept.updateInterval({ task: late })).rejects.toBeInstanceOf(TaskStatusConflict);
    await expect(concept.complete({ task: late, completedBy: "alice", completedAt: at(5) }))
      .rejects.toBeInstanceOf(TaskStatusConflict);
    await expect(concept.complete({ task: due, completedBy: "alice", completedAt: new Date(NaN) }))
      .rejects.toBeInstanceOf(CompletionTimeInvalid);
    expect(await concept.uncomplete({ task: late }))
      .toEqual({ task: late, lastCompletedBy: "alice", lastCompletedAt: at(4) });
    await expect(concept.uncomplete({ task: late })).rejects.toBeInstanceOf(TaskStatusConflict);
  });
});

describe("TaskScheduling availability and manual scheduling", () => {
  test("joins touching availability intervals and retains manual assignments when availability is removed", async () => {
    const group = "availability";
    const person = "alice";
    const concept = new TaskSchedulingConcept(database);
    await expect(concept.addAvailability({ group, person, ...interval(1, 1) })).rejects.toBeInstanceOf(TaskIntervalInvalid);
    const { availability: right } = await concept.addAvailability({ group, person, ...interval(3, 5) });
    const { availability: left } = await concept.addAvailability({ group, person, ...interval(1, 3) });
    expect(await concept._availability({ group, person })).toEqual([
      { availability: left, interval: interval(1, 3) }, { availability: right, interval: interval(3, 5) },
    ]);
    const { task } = await concept.add({ group, ...definition, interval: interval(2, 4) });
    const { task: done } = await concept.add({ group, ...definition, interval: interval(2, 4) });
    const { task: stillCovered } = await concept.add({ group, ...definition, interval: interval(3, 4) });
    await concept.setSchedule({ group, entries: [task, done, stillCovered].map((task) => ({ task, assignee: person })) });
    await concept.complete({ task: done, completedBy: person, completedAt: at(4) });
    expect(await concept.removeAvailability({ availability: left })).toEqual({ freed: [] });
    await expect(concept.removeAvailability({ availability: left })).rejects.toBeInstanceOf(AvailabilityNotFound);
    expect(await concept.removePerson({ group, person })).toEqual({ freed: [{ task }, { task: stillCovered }] });
    expect(await concept.removePerson({ group, person })).toEqual({ freed: [] });
    expect(await concept._availability({ group, person })).toEqual([]);
    expect((await concept._get({ task: done }))[0]).toMatchObject({ completedBy: person, assignee: person, source: "MANUAL" });
    expect(await concept._workload({ group, person })).toEqual({ workload: 3 });
    await concept.uncomplete({ task: done });
    expect((await concept._get({ task: done }))[0].assignee).toBeUndefined();
    expect(await concept._workload({ group, person })).toEqual({ workload: 0 });
  });

  test("keeps an interval-only task without a deadline and allows manual assignment without availability", async () => {
    const concept = new TaskSchedulingConcept(database);
    const group = "manual-no-availability";
    const { task } = await concept.add({ group, ...definition, interval: interval(2, 3) });
    await concept.setSchedule({ group, entries: [{ task, assignee: "alice" }] });
    await concept.updateInterval({ task, interval: interval(4, 5) });
    const [row] = await concept._get({ task });
    expect(row.deadline).toBeUndefined();
    expect(row).toMatchObject({ interval: interval(4, 5), assignee: "alice", source: "MANUAL" });
    expect((await concept._completionContext({ task }))[0]?.dueAt).toEqual(at(5));
  });

  test("refuses a whole batch and supports manual reassignments and unassignment", async () => {
    const concept = new TaskSchedulingConcept(database);
    const group = "manual";
    await concept.addAvailability({ group, person: "alice", ...interval(1, 5) });
    await concept.addAvailability({ group, person: "bob", ...interval(1, 4) });
    const { task } = await concept.add({ group, ...definition, interval: interval(2, 3), deadline: at(6) });
    const { task: other } = await concept.add({ group, ...definition, interval: interval(4, 5) });
    const { task: unscheduled } = await concept.add({ group, ...definition, deadline: at(6) });
    const first = { task, assignee: "alice" };
    await expect(concept.setSchedule({ group, entries: [first, { task: "missing" }] }))
      .rejects.toBeInstanceOf(TaskNotFound);
    await expect(concept.setSchedule({ group, entries: [first, { task: unscheduled }] }))
      .rejects.toBeInstanceOf(TaskIntervalInvalid);
    await expect(concept.setSchedule({ group, entries: [first, { task, assignee: "bob" }] }))
      .rejects.toBeInstanceOf(ScheduleEntriesInvalid);
    expect((await concept._get({ task }))[0].assignee).toBeUndefined();
    expect(await concept.setSchedule({ group, entries: [first] })).toEqual({ entries: [first] });
    await concept.setSchedule({ group, entries: [{ task, assignee: "bob" }] });
    expect((await concept._get({ task }))[0]).toMatchObject({ assignee: "bob", source: "MANUAL" });
    await concept.updateInterval({ task, interval: interval(4, 5) });
    expect((await concept._get({ task }))[0]).toMatchObject({ assignee: "bob", source: "MANUAL" });
    await concept.setSchedule({ group, entries: [first] });
    expect(await concept.setSchedule({ group, entries: [{ task }] })).toEqual({ entries: [{ task }] });
    await concept.setSchedule({ group, entries: [first] });
    await concept.updateInterval({ task });
    expect((await concept._get({ task }))[0].assignee).toBeUndefined();
    await concept.complete({ task: other, completedBy: "alice", completedAt: at(5) });
    await expect(concept.setSchedule({ group, entries: [{ task: other }] })).rejects.toBeInstanceOf(TaskStatusConflict);
  });
});

describe("TaskScheduling availability check", () => {
  test("reports whether a person's availability covers a task's interval", async () => {
    const concept = new TaskSchedulingConcept(database);
    const group = "availability-check";
    const { task } = await concept.add({ group, ...definition, interval: interval(2, 4) });
    const { task: deadlineOnly } = await concept.add({ group, ...definition, deadline: at(5) });
    expect(await concept._isAvailable({ task, person: "alice" })).toEqual({ available: false });
    await concept.addAvailability({ group, person: "alice", ...interval(1, 3) });
    expect(await concept._isAvailable({ task, person: "alice" })).toEqual({ available: false });
    await concept.addAvailability({ group, person: "alice", ...interval(3, 4) });
    expect(await concept._isAvailable({ task, person: "alice" })).toEqual({ available: true });
    expect(await concept._isAvailable({ task, person: "bob" })).toEqual({ available: false });
    await concept.addAvailability({ group: "elsewhere", person: "bob", ...interval(0, 10) });
    expect(await concept._isAvailable({ task, person: "bob" })).toEqual({ available: false });
    expect(await concept._isAvailable({ task: deadlineOnly, person: "alice" })).toEqual({ available: false });
    expect(await concept._isAvailable({ task: "missing", person: "alice" })).toEqual({ available: false });
  });

  test("expands weekly availability in local time and applies one-off unavailability exceptions", async () => {
    const concept = new TaskSchedulingConcept(database);
    const group = "weekly-availability-rules";
    const { rule } = await concept.addAvailabilityRule({
      group, person: "alice", kind: "AVAILABLE", recurrence: "WEEKLY",
      firstDate: "2027-03-07", throughDate: "2027-03-21", startTime: "14:00", endTime: "17:00",
      endDayOffset: 0, timeZone: "America/New_York",
    });
    const { rule: exceptionRule } = await concept.addAvailabilityRule({
      group, person: "alice", kind: "UNAVAILABLE", recurrence: "ONCE",
      firstDate: "2027-03-14", startTime: "15:00", endTime: "16:00", endDayOffset: 0,
      timeZone: "America/New_York",
    });
    const window = { from: new Date("2027-03-07T05:00:00Z"), until: new Date("2027-03-22T04:00:00Z") };
    const entries = await concept._availabilityWindow({ group, person: "alice", ...window });
    expect(entries.filter(({ rule: owner }) => owner === rule).map(({ interval }) => interval)).toEqual([
      intervalAt("2027-03-07T19:00:00Z", "2027-03-07T22:00:00Z"),
      intervalAt("2027-03-14T18:00:00Z", "2027-03-14T21:00:00Z"),
      intervalAt("2027-03-21T18:00:00Z", "2027-03-21T21:00:00Z"),
    ]);
    expect(entries.some(({ rule: owner }) => owner === exceptionRule)).toBe(true);
    expect(await concept.setAvailabilityException({ group, person: "alice", rule, date: "2027-03-14", removed: true })).toMatchObject({ rule, date: "2027-03-14" });
    const updated = await concept._availabilityWindow({ group, person: "alice", ...window });
    expect(updated.filter(({ rule: owner }) => owner === rule).map(({ interval }) => interval)).toHaveLength(2);
    expect(await concept._availability({ group, person: "alice" })).toEqual([]);
  });

  test("returns effective windows and clears only AUTO assignments after a recurring unavailable rule", async () => {
    const concept = new TaskSchedulingConcept(database);
    const group = "effective-availability-window";
    await concept.addAvailabilityRule({
      group, person: "alice", kind: "AVAILABLE", recurrence: "WEEKLY",
      firstDate: "2027-03-07", throughDate: "2027-03-21", startTime: "14:00", endTime: "17:00",
      endDayOffset: 0, timeZone: "America/New_York",
    });
    const interval = intervalAt("2027-03-14T19:00:00Z", "2027-03-14T20:00:00Z");
    const automatic = (await concept.add({ group, ...definition, interval })).task;
    const manual = (await concept.add({ group, ...definition, interval })).task;
    await concept.setSchedule({ group, entries: [{ task: manual, assignee: "alice" }] });
    expect(await concept.autoSchedule({
      group, from: interval.start, until: interval.end, people: [{ person: "alice" }], preferences: [], onlyUnassigned: true,
    })).toEqual({ scheduled: [{ task: automatic, person: "alice" }], unassigned: [] });

    expect(await concept.addAvailabilityRule({
      group, person: "alice", kind: "UNAVAILABLE", recurrence: "ONCE", firstDate: "2027-03-14",
      startTime: "15:30", endTime: "16:00", endDayOffset: 0, timeZone: "America/New_York",
    })).toMatchObject({ freed: [{ task: automatic }] });
    expect(await concept._effectiveAvailability({
      group, person: "alice", from: new Date("2027-03-14T18:00:00Z"), until: new Date("2027-03-14T22:00:00Z"),
    })).toEqual([
      { interval: intervalAt("2027-03-14T18:00:00Z", "2027-03-14T19:30:00Z") },
      { interval: intervalAt("2027-03-14T20:00:00Z", "2027-03-14T21:00:00Z") },
    ]);
    expect((await concept._get({ task: automatic }))[0]).toMatchObject({ interval });
    expect((await concept._get({ task: automatic }))[0]?.assignee).toBeUndefined();
    expect((await concept._get({ task: manual }))[0]).toMatchObject({ interval, assignee: "alice", source: "MANUAL" });
  });
});

describe("TaskScheduling automatic scheduling", () => {
  test("balances workload with preferences, preserves manual and completed work, and resets automatic work", async () => {
    const concept = new TaskSchedulingConcept(database);
    const group = "automatic";
    const people = [{ person: "alice" }, { person: "bob" }];
    for (const { person } of people) await concept.addAvailability({ group, person, ...interval(0, 10) });
    const manual = (await concept.add({ group, ...definition, weight: 4, interval: interval(0, 1) })).task;
    await concept.setSchedule({ group, entries: [{ task: manual, assignee: "alice" }] });
    const first = (await concept.add({ group, ...definition, interval: interval(1, 2) })).task;
    const second = (await concept.add({ group, ...definition, interval: interval(2, 3) })).task;
    const unavailable = (await concept.add({ group, ...definition, interval: interval(11, 12) })).task;
    await concept.add({ group, ...definition, deadline: at(4) });
    const input = { group, people, from: at(0), until: at(12), preferences: [
      { person: "alice", item: definition.item, preferenceLevel: "PREFER" as const },
      { person: "bob", item: definition.item, preferenceLevel: "NEUTRAL" as const },
    ] };
    expect(await concept.autoSchedule({ ...input, onlyUnassigned: true })).toEqual({
      scheduled: [{ task: first, person: "bob" }, { task: second, person: "alice" }],
      unassigned: [{ task: unavailable }],
    });
    expect(await concept._workload({ group, person: "bob" })).toEqual({ workload: 3 });
    expect(await concept.autoSchedule({ ...input, onlyUnassigned: true }))
      .toEqual({ scheduled: [], unassigned: [{ task: unavailable }] });
    await concept.complete({ task: first, completedBy: "bob", completedAt: at(2) });
    const rerun = await concept.autoSchedule({ ...input, people: [{ person: "alice" }], preferences: [], onlyUnassigned: false });
    expect(rerun).toEqual({ scheduled: [{ task: second, person: "alice" }], unassigned: [{ task: unavailable }] });
    expect(await concept.reset(input)).toEqual({ cleared: [{ task: second }] });
    expect((await concept._get({ task: first }))[0]).toMatchObject({ assignee: "bob", source: "AUTO" });
    expect((await concept._get({ task: manual }))[0]).toMatchObject({ assignee: "alice", source: "MANUAL" });
    await expect(concept.reset({ ...input, until: at(0) })).rejects.toBeInstanceOf(ScheduleWindowInvalid);
    await expect(concept.autoSchedule({ ...input, from: at(12), onlyUnassigned: false }))
      .rejects.toBeInstanceOf(ScheduleWindowInvalid);
    await expect(concept.autoSchedule({ ...input, people: [], onlyUnassigned: false }))
      .rejects.toBeInstanceOf(PreferencesInvalid);
    await expect(concept.autoSchedule({
      ...input, preferences: [...input.preferences, { ...input.preferences[0], preferenceLevel: "AVOID" }],
      onlyUnassigned: false,
    })).rejects.toBeInstanceOf(PreferencesInvalid);
  });

  test.each([
    ["PREFER", 1, "alice"], ["PREFER", 2, "bob"],
    ["NEUTRAL", 0, "bob"], ["AVOID", 2, "bob"], ["AVOID", 4, "alice"],
  ] as const)("uses the item-specific %s multiplier at competing workload %d", async (level, workload, winner) => {
    const concept = new TaskSchedulingConcept(database);
    const group = crypto.randomUUID();
    const people = [{ person: "alice" }, { person: "bob" }];
    for (const { person } of people) await concept.addAvailability({ group, person, ...interval(0, 10) });
    if (workload) {
      const { task } = await concept.add({ group, ...definition, weight: workload, interval: interval(0, 1) });
      await concept.setSchedule({ group, entries: [{ task, assignee: level === "PREFER" ? "alice" : "bob" }] });
    }
    const { task } = await concept.add({ group, ...definition, interval: interval(1, 2) });
    const result = await concept.autoSchedule({
      group, people, from: at(1), until: at(2), onlyUnassigned: true,
      preferences: [
        { person: "alice", item: definition.item, preferenceLevel: level },
        { person: "bob", item: "another item in the same category", preferenceLevel: "AVOID" },
        ...(level === "NEUTRAL" ? [{ person: "bob", item: definition.item, preferenceLevel: "PREFER" as const }] : []),
      ],
    });
    expect(result.scheduled).toEqual([{ task, person: winner }]);
  });

  test("persists concurrent writes and never leaves an assignment unsupported by availability", async () => {
    const first = new TaskSchedulingConcept(database);
    const second = new TaskSchedulingConcept(database);
    const group = "concurrent";
    const [{ task }, { availability }] = await Promise.all([
      first.add({ group, ...definition, interval: interval(2, 3) }),
      second.addAvailability({ group, person: "alice", ...interval(1, 4) }),
    ]);
    const [assignment, removal] = await Promise.allSettled([
      first.autoSchedule({ group, from: at(1), until: at(4), people: [{ person: "alice" }], preferences: [], onlyUnassigned: true }),
      second.removeAvailability({ availability }),
    ]);
    expect(removal.status).toBe("fulfilled");
    expect(assignment.status).toBe("fulfilled");
    const client = new MongoClient(mongoConnectionString());
    try {
      const reader = new TaskSchedulingConcept(() => client.db(database().databaseName));
      expect(await reader._availability({ group, person: "alice" })).toEqual([]);
      const [state] = await reader._get({ task });
      expect(state.interval).toEqual(interval(2, 3));
      expect(state.assignee).toBeUndefined();
      expect(await reader._workload({ group, person: "alice" })).toEqual({ workload: 0 });
    } finally {
      await client.close();
    }
  });
});

describe("TaskScheduling recurring task rules", () => {
  test("generates bounded weekly interval occurrences idempotently across DST", async () => {
    const concept = new TaskSchedulingConcept(database);
    const group = "weekly-task-series";
    const { rule } = await concept.createTaskSeries({
      group, item: "dishes", category: "kitchen", weight: 2,
      firstDate: "2027-03-07", throughDate: "2027-03-28", timeZone: "America/New_York",
      interval: { startTime: "14:00", endTime: "15:00", endDayOffset: 0 },
    });
    const window = { from: new Date("2027-03-07T05:00:00Z"), until: new Date("2027-03-29T04:00:00Z") };
    const first = await concept.generateTaskOccurrences({ group, ...window });
    expect(first.created).toHaveLength(3);
    expect(first.existing).toHaveLength(1);
    expect((await concept.generateTaskOccurrences({ group, ...window })).created).toEqual([]);
    const tasks = await concept._tasks({ group });
    expect(tasks.map(({ start }) => start?.toISOString())).toEqual([
      "2027-03-07T19:00:00.000Z", "2027-03-14T18:00:00.000Z", "2027-03-21T18:00:00.000Z", "2027-03-28T18:00:00.000Z",
    ]);
  });

  test("generates deadline-only occurrences and preserves edited or skipped instances", async () => {
    const concept = new TaskSchedulingConcept(database);
    const group = "deadline-series";
    const { rule } = await concept.createTaskSeries({
      group, item: "trash", category: "outside", weight: 1,
      firstDate: "2026-12-01", throughDate: "2026-12-15", timeZone: "America/New_York",
      deadline: { time: "20:00", dayOffset: 0 },
    });
    const window = { from: new Date("2026-12-01T05:00:00Z"), until: new Date("2026-12-16T05:00:00Z") };
    const generated = await concept.generateTaskOccurrences({ group, ...window });
    expect(generated.created).toHaveLength(2);
    expect(generated.existing).toHaveLength(1);
    const [first, second] = (await concept._tasks({ group }));
    expect(first?.deadline?.toISOString()).toBe("2026-12-02T01:00:00.000Z");
    await concept.updateDeadline({ task: first!.task, deadline: new Date("2026-12-02T02:00:00Z") });
    await concept.skipTaskOccurrence({ group, rule, date: "2026-12-08" });
    expect((await concept.generateTaskOccurrences({ group, ...window })).created).toEqual([]);
    expect(await concept._tasks({ group })).toHaveLength(2);
    expect((await concept._get({ task: first!.task }))[0]?.deadline?.toISOString()).toBe("2026-12-02T02:00:00.000Z");
    expect(second?.deadline).toBeDefined();
  });

  test("updates incomplete series occurrences and leaves completed tasks unchanged", async () => {
    const concept = new TaskSchedulingConcept(database);
    const group = "update-series-template";
    const { rule, task } = await concept.createTaskSeries({
      group, item: "laundry", category: "bedroom", weight: 2,
      firstDate: "2026-12-01", throughDate: "2026-12-15", timeZone: "America/New_York",
      interval: { startTime: "14:00", endTime: "15:00", endDayOffset: 0 },
      deadline: { time: "16:00", dayOffset: 0 }, defaultAssignee: "alice",
    });
    const window = { from: new Date("2026-12-01T05:00:00Z"), until: new Date("2026-12-16T05:00:00Z") };
    await concept.generateTaskOccurrences({ group, ...window });
    const [, completed, ...incomplete] = await concept._tasks({ group });
    await concept.complete({ task: completed!.task, completedBy: "alice", completedAt: new Date("2026-12-09T20:00:00Z") });
    const before = await concept._get({ task: completed!.task });
    await concept.updateTaskSeries({
      group, rule, item: "laundry", category: "bedroom", weight: 2,
      firstDate: "2026-12-01", throughDate: "2026-12-22", timeZone: "America/New_York",
      interval: { startTime: "10:00", endTime: "11:00", endDayOffset: 0 },
      deadline: { time: "12:00", dayOffset: 0 }, defaultAssignee: null,
    });
    await expect(concept.updateTaskSeries({
      group, rule, item: "laundry", category: "bedroom", weight: 2,
      firstDate: "2026-12-01", throughDate: "2026-12-22", timeZone: "America/New_York",
      interval: null, deadline: null, defaultAssignee: null,
    })).rejects.toBeInstanceOf(TaskIntervalInvalid);
    expect((await concept._get({ task }))[0]).toMatchObject({
      interval: intervalAt("2026-12-01T15:00:00Z", "2026-12-01T16:00:00Z"),
      deadline: new Date("2026-12-01T17:00:00Z"),
    });
    for (const row of incomplete!) {
      expect((await concept._get({ task: row.task }))[0]).toMatchObject({
        interval: intervalAt("2026-12-01T15:00:00Z", "2026-12-01T16:00:00Z"),
        deadline: new Date("2026-12-01T17:00:00Z"),
      });
    }
    expect((await concept._get({ task: completed!.task }))[0]).toMatchObject(before[0]!);
    const [updated] = await concept._taskSeries({ group });
    expect(updated).toMatchObject({ firstDate: "2026-12-01", throughDate: "2026-12-22", deadline: { time: "12:00", dayOffset: 0 } });
    expect(updated?.interval).toEqual({ startTime: "10:00", endTime: "11:00", endDayOffset: 0 });
    expect(updated?.defaultAssignee).toBeUndefined();
  });

  test("remaps every incomplete series occurrence to the new weekly weekday", async () => {
    const concept = new TaskSchedulingConcept(database);
    const group = "remap-series-weekday";
    const { rule } = await concept.createTaskSeries({
      group, item: "laundry", category: "bedroom", weight: 2,
      firstDate: "2026-12-01", throughDate: "2026-12-15", timeZone: "America/New_York",
      interval: { startTime: "14:00", endTime: "15:00", endDayOffset: 0 },
    });
    await concept.generateTaskOccurrences({
      group, from: new Date("2026-12-01T05:00:00Z"), until: new Date("2026-12-16T05:00:00Z"),
    });
    await concept.updateTaskSeries({
      group, rule, item: "laundry", category: "bedroom", weight: 2,
      firstDate: "2026-12-03", throughDate: "2026-12-17", timeZone: "America/New_York",
      interval: { startTime: "10:00", endTime: "11:00", endDayOffset: 0 },
    });
    const tasks = await concept._tasks({ group });
    expect(tasks.map(({ series }) => series?.occurrenceDate)).toEqual(["2026-12-03", "2026-12-10", "2026-12-17"]);
    expect(tasks.map(({ start, end }) => [start?.toISOString(), end?.toISOString()])).toEqual([
      ["2026-12-03T15:00:00.000Z", "2026-12-03T16:00:00.000Z"],
      ["2026-12-10T15:00:00.000Z", "2026-12-10T16:00:00.000Z"],
      ["2026-12-17T15:00:00.000Z", "2026-12-17T16:00:00.000Z"],
    ]);
  });

  test("deletes following incomplete occurrences and shortens the active series", async () => {
    const concept = new TaskSchedulingConcept(database);
    const group = "delete-following-series-occurrences";
    const { rule } = await concept.createTaskSeries({
      group, item: "laundry", category: "bedroom", weight: 2,
      firstDate: "2026-12-01", throughDate: "2026-12-22", timeZone: "America/New_York",
      deadline: { time: "16:00", dayOffset: 0 },
    });
    await concept.generateTaskOccurrences({
      group, from: new Date("2026-12-01T05:00:00Z"), until: new Date("2026-12-23T05:00:00Z"),
    });
    const result = await concept.deleteTaskSeriesOccurrences({ group, rule, date: "2026-12-08", scope: "FOLLOWING" });
    expect(result.deleted).toHaveLength(3);
    expect((await concept._tasks({ group })).map(({ series }) => series?.occurrenceDate)).toEqual(["2026-12-01"]);
    expect((await concept._taskSeries({ group })).find((entry) => entry.rule === rule)).toMatchObject({
      active: true, throughDate: "2026-12-01",
    });
    expect(await concept.generateTaskOccurrences({
      group, from: new Date("2026-12-01T05:00:00Z"), until: new Date("2026-12-23T05:00:00Z"),
    })).toMatchObject({ created: [], existing: [{ task: expect.any(String) }] });
  });

  test("deletes all incomplete occurrences and deactivates the series while preserving completed tasks", async () => {
    const concept = new TaskSchedulingConcept(database);
    const group = "delete-all-series-occurrences";
    const { rule } = await concept.createTaskSeries({
      group, item: "laundry", category: "bedroom", weight: 2,
      firstDate: "2026-12-01", throughDate: "2026-12-15", timeZone: "America/New_York",
      deadline: { time: "16:00", dayOffset: 0 },
    });
    await concept.generateTaskOccurrences({
      group, from: new Date("2026-12-01T05:00:00Z"), until: new Date("2026-12-16T05:00:00Z"),
    });
    const [, completed] = await concept._tasks({ group });
    await concept.complete({ task: completed!.task, completedBy: "alice", completedAt: new Date("2026-12-08T20:00:00Z") });
    const result = await concept.deleteTaskSeriesOccurrences({ group, rule, scope: "ALL" });
    expect(result.deleted).toHaveLength(2);
    expect(await concept._tasks({ group })).toHaveLength(1);
    expect((await concept._taskSeries({ group })).find((entry) => entry.rule === rule)?.active).toBe(false);
  });

  test("resident cleanup clears recurring default assignees and chore cleanup stops generation", async () => {
    const concept = new TaskSchedulingConcept(database);
    const group = "series-reference-cleanup";
    const first = await concept.createTaskSeries({
      group, item: "broom", category: "kitchen", weight: 1,
      firstDate: "2026-12-01", throughDate: "2026-12-15", timeZone: "America/New_York",
      interval: { startTime: "09:00", endTime: "10:00", endDayOffset: 0 }, defaultAssignee: "alice",
    });
    await concept.removePerson({ group, person: "alice" });
    const generated = await concept.generateTaskOccurrences({
      group, from: new Date("2026-12-01T05:00:00Z"), until: new Date("2026-12-16T05:00:00Z"),
    });
    expect(generated.created).toHaveLength(2);
    expect((await concept._tasks({ group })).every((task) => task.assignee === undefined)).toBe(true);
    expect(await concept.deactivateTaskSeriesForItem({ group, item: "broom" })).toEqual({ deactivated: [{ rule: first.rule }] });
    expect(await concept.generateTaskOccurrences({
      group, from: new Date("2026-12-01T05:00:00Z"), until: new Date("2026-12-16T05:00:00Z"),
    })).toMatchObject({ created: [], existing: [] });
  });

  test("concurrent generation creates one task per rule date and keeps manual assignments", async () => {
    const first = new TaskSchedulingConcept(database);
    const second = new TaskSchedulingConcept(database);
    const group = "concurrent-task-series";
    const { rule } = await first.createTaskSeries({
      group, item: "kitchen", category: "kitchen", weight: 1,
      firstDate: "2026-12-01", throughDate: "2026-12-15", timeZone: "America/New_York",
      interval: { startTime: "14:00", endTime: "15:00", endDayOffset: 0 }, defaultAssignee: "alice",
    });
    const window = { from: new Date("2026-12-01T05:00:00Z"), until: new Date("2026-12-16T05:00:00Z") };
    await Promise.all([first.generateTaskOccurrences({ group, ...window }), second.generateTaskOccurrences({ group, ...window })]);
    const tasks = await first._tasks({ group });
    expect(tasks).toHaveLength(3);
    expect(tasks.every(({ assignee, source }) => assignee === "alice" && source === "MANUAL")).toBe(true);
    expect((await first._taskSeries({ group })).find((entry) => entry.rule === rule)?.rule).toBe(rule);
  });
});
