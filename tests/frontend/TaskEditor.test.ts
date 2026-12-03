import { expect, test } from "bun:test";
import {
  planTaskEdit,
  readTaskTiming,
  toLocalInput,
  assignmentWarning,
  confirmDiscard,
  canSubmitTaskPhoto,
  taskSeriesTemplate,
  taskSeriesIntervals,
  applyTaskTimingSelection,
  updateRecurrenceDatesForTiming,
  taskTimingError,
  recurrenceDateLabel,
} from "../../web/src/views/tasks/taskTiming.ts";
import { createScheduledTask } from "../../web/src/api/taskManagement.ts";

const start = "2026-12-01T15:00:00.000Z";
const end = "2026-12-01T16:00:00.000Z";
const interval = { start, end };
const deadline = "2026-12-01T17:00:00.000Z";
const local = (value: string) => toLocalInput(value);

test("converts local time and accepts interval-only, deadline-only, and combined timing", () => {
  expect(readTaskTiming(local(start), local(end), "")).toEqual({ interval, deadline: null });
  expect(readTaskTiming("", "", local(deadline))).toEqual({ interval: null, deadline });
  expect(readTaskTiming(local(start), local(end), local(deadline))).toEqual({ interval, deadline });
  expect(() => readTaskTiming(local(start), local(end), local(start))).toThrow();
  expect(() => readTaskTiming(local(end), local(start), "")).toThrow();
  expect(() => readTaskTiming(local(start), "", "")).toThrow();
  expect(() => readTaskTiming("", "", "")).toThrow();
});

test("orders timing writes so each intermediate task remains valid", () => {
  expect(planTaskEdit({ interval, deadline: null }, { interval: null, deadline })).toEqual([
    "deadline",
    "interval",
  ]);
  expect(planTaskEdit({ interval: null, deadline: start }, { interval, deadline })).toEqual([
    "deadline",
    "interval",
  ]);
  expect(planTaskEdit({ interval: null, deadline: start }, { interval, deadline: null })).toEqual([
    "deadline",
    "interval",
    "deadline",
  ]);
  expect(planTaskEdit({ interval, deadline }, { interval: null, deadline })).toEqual(["interval"]);
});

test("asks before losing an assignment or discarding a draft", () => {
  expect(assignmentWarning("alice", "alice", true)).toContain("clear");
  expect(assignmentWarning("alice", "bob", false)).toContain("Reassign");
  expect(assignmentWarning("alice", "", false)).toContain("Unassign");
  expect(assignmentWarning("alice", "alice", false)).toBe("");
  expect(confirmDiscard(false, () => false)).toBe(true);
  expect(confirmDiscard(true, () => false)).toBe(false);
});

test("only an eligible assignee can submit completion", () => {
  const record = {
    task: { active: true, completed: false, assignee: "alice", household: "home" },
    current: [],
  };
  expect(canSubmitTaskPhoto(record, "home", "alice")).toBe(true);
  expect(canSubmitTaskPhoto(record, "home", "bob")).toBe(false);
  expect(canSubmitTaskPhoto({ ...record, current: [{ status: "PENDING" }] }, "home", "alice")).toBe(false);
});

test("builds weekly timing templates for intervals, overnight work, and deadline-only tasks", () => {
  const prior = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    expect(taskSeriesTemplate({ interval, deadline }, "2026-12-01", "2026-12-22")).toEqual({
      firstDate: "2026-12-01",
      throughDate: "2026-12-22",
      interval: { startTime: "10:00", endTime: "11:00", endDayOffset: 0 },
      deadline: { time: "12:00", dayOffset: 0 },
    });
    expect(taskSeriesTemplate({ interval: { start: "2026-12-02T04:00:00.000Z", end: "2026-12-02T06:00:00.000Z" }, deadline: null }, "2026-12-01", "2026-12-15").interval)
      .toMatchObject({ startTime: "23:00", endTime: "01:00", endDayOffset: 1 });
    expect(taskSeriesTemplate({ interval: null, deadline }, "2026-12-01", "2026-12-22").deadline)
      .toMatchObject({ time: "12:00", dayOffset: 0 });
  } finally {
    if (prior === undefined) delete process.env.TZ;
    else process.env.TZ = prior;
  }
});

test("checks weekly assignee coverage at the same local wall time across DST", () => {
  const prior = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    expect(taskSeriesIntervals({
      interval: { start: "2027-03-07T19:00:00.000Z", end: "2027-03-07T20:00:00.000Z" }, deadline: null,
    }, "2027-03-07", "2027-03-21", "America/New_York")).toEqual([
      { start: "2027-03-07T19:00:00.000Z", end: "2027-03-07T20:00:00.000Z" },
      { start: "2027-03-14T18:00:00.000Z", end: "2027-03-14T19:00:00.000Z" },
      { start: "2027-03-21T18:00:00.000Z", end: "2027-03-21T19:00:00.000Z" },
    ]);
  } finally {
    if (prior === undefined) delete process.env.TZ;
    else process.env.TZ = prior;
  }
});

test("applies calendar clicks to one timing field and drag selections to both interval fields", () => {
  const prior = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    const current = { start: local("2026-12-02T14:00:00.000Z"), end: local("2026-12-02T15:00:00.000Z"), deadline: "" };
    const clicked = applyTaskTimingSelection(current, {
      field: "start", kind: "time", value: "2026-12-03T16:00:00.000Z",
    });
    expect(clicked).toEqual({ start: "2026-12-03T11:00", end: current.end, deadline: "" });
    const dragged = applyTaskTimingSelection(current, {
      field: "end", kind: "interval", start: "2026-12-04T15:00:00.000Z", end: "2026-12-04T17:00:00.000Z",
    });
    expect(dragged).toEqual({ start: "2026-12-04T10:00", end: "2026-12-04T12:00", deadline: "" });
  } finally {
    if (prior === undefined) delete process.env.TZ;
    else process.env.TZ = prior;
  }
});

test("keeps an interval deadline on its weekday and moves deadline-only recurrence bounds", () => {
  const prior = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    const current = { start: "2026-12-02T14:00", end: "2026-12-02T15:00", deadline: "" };
    const next = applyTaskTimingSelection(current, {
      field: "deadline", kind: "time", value: "2026-12-04T20:00:00.000Z",
    });
    expect(next.deadline).toBe("2026-12-02T15:00");
    expect(updateRecurrenceDatesForTiming(current, next, "deadline", "2026-12-02", "2026-12-02"))
      .toEqual({ firstDate: "2026-12-02", throughDate: "2026-12-02" });

    const deadlineOnly = { start: "", end: "", deadline: "2026-12-02T14:00" };
    const changed = applyTaskTimingSelection(deadlineOnly, {
      field: "deadline", kind: "time", value: "2026-12-04T20:00:00.000Z",
    });
    expect(updateRecurrenceDatesForTiming(deadlineOnly, changed, "deadline", "2026-12-02", "2026-12-02"))
      .toEqual({ firstDate: "2026-12-04", throughDate: "2026-12-04" });
    expect(recurrenceDateLabel("2026-12-04")).toBe("Fri, Dec 4 2026");
  } finally {
    if (prior === undefined) delete process.env.TZ;
    else process.env.TZ = prior;
  }
});

test("shows direct timing validation messages for missing and invalid selections", () => {
  expect(taskTimingError("", "", "")).toBe("Please select an interval or a deadline.");
  expect(taskTimingError("2026-12-01T10:00", "", "")).toBe("Please select a valid interval.");
  expect(taskTimingError("2026-12-01T10:00", "2026-12-01T11:00", "2026-12-02T12:00"))
    .toBe("Please select a deadline on the same weekday as the interval.");
  expect(taskTimingError(local(start), local(end), local(start))).toBe("The interval must end no later than the deadline.");
  expect(taskTimingError(local(start), local(end), local(deadline))).toBe("");
});

test("creates the selected chore and preserves its ID if optional assignment fails", async () => {
  const calls: unknown[] = [];
  const write = async (input: unknown) => {
    calls.push(input);
    return { task: "new-task" };
  };
  const assign = async (...args: unknown[]) => {
    calls.push(args);
    throw new Error("CONFLICT");
  };
  const input = { household: "home", chore: "dishes", interval, deadline };
  expect(await createScheduledTask(input, "", write, assign)).toEqual({ task: "new-task" });
  expect(calls).toEqual([input]);
  expect(await createScheduledTask(input, "alice", write, assign)).toEqual({
    task: "new-task",
    assignmentError: "CONFLICT",
  });
  expect(calls.at(-1)).toEqual(["home", "new-task", "alice"]);
});
