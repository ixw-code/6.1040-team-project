import { expect, test } from "bun:test";
import {
  planTaskEdit,
  readTaskTiming,
  toLocalInput,
  coversInterval,
  assignmentWarning,
  confirmDiscard,
  canSubmitTaskPhoto,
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

test("checks full interval availability and asks before losing an assignment", () => {
  const middle = "2026-12-01T15:30:00.000Z";
  expect(
    coversInterval(
      [
        { start, end: middle },
        { start: middle, end },
      ],
      interval,
    ),
  ).toBe(true);
  expect(coversInterval([{ start: middle, end }], interval)).toBe(false);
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
