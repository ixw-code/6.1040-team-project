import { expect, test } from "bun:test";
import {
  calendarColor,
  compactNoteLines,
  calendarStatus,
  dayFraction,
  deadlinesForWeek,
  layoutWeek,
  localDays,
  scopedTasks,
  startOfWeek,
  todayIndex,
  scrollNearNow,
} from "../../web/src/views/schedule/weekLayout.ts";

const date = (day: number, hour = 0, minute = 0) => new Date(2027, 0, day, hour, minute);
const from = date(3);
const days = localDays(from);
const task = (id: string, start: Date, end: Date) => ({
  id,
  name: id,
  interval: { start: start.toISOString(), end: end.toISOString() },
});

test("starts on local Sunday and assigns midnight to the next day", () => {
  expect(startOfWeek(date(9, 12))).toEqual(from);
  expect(days.map((day) => day.getDay())).toEqual([0, 1, 2, 3, 4, 5, 6, 0]);
  expect(todayIndex(days, date(10))).toBe(-1);
  expect(todayIndex(days, date(9, 20))).toBe(6);
  expect(scrollNearNow(dayFraction(date(9, 10, 30), days[6], days[7]), 1440)).toBe(570);
});

test("clips a cross-week interval and splits it at local midnight", () => {
  const layout = layoutWeek([task("A", date(2, 23), date(4, 1))], days);
  expect(layout[0][0]).toMatchObject({ id: "A", start: +date(3), end: +date(4) });
  expect(layout[1][0]).toMatchObject({ id: "A", start: +date(4), end: +date(4, 1) });
  expect(layout[2]).toEqual([]);
});

test("uses deterministic half-open lanes and reuses B's lane for C", () => {
  const a = task("A", date(3, 8), date(3, 9));
  const b = task("B", date(3, 8), date(3, 8, 30));
  const c = task("C", date(3, 8, 30), date(3, 9));
  const [layout] = layoutWeek([c, b, a], days);
  expect(layout.map(({ id, lane, lanes }) => [id, lane, lanes])).toEqual([
    ["A", 0, 2],
    ["B", 1, 2],
    ["C", 1, 2],
  ]);
});

test("deadline pins sort by time and ID, excluding the next Sunday", () => {
  const rows = [
    { id: "b", deadline: date(4, 8).toISOString() },
    { id: "first", deadline: date(3).toISOString() },
    { id: "a", deadline: date(4, 8).toISOString() },
    { id: "next", deadline: date(10).toISOString() },
    {
      id: "scheduled",
      deadline: date(4, 9).toISOString(),
      interval: task("scheduled", date(4, 8), date(4, 9)).interval,
    },
  ];
  expect(
    deadlinesForWeek(rows, days).map(({ task, number, day, slot }) => [task.id, number, day, slot]),
  ).toEqual([
    ["first", 1, 0, 0],
    ["a", 2, 1, 0],
    ["b", 3, 1, 1],
  ]);
});

test("local days preserve boundaries on a 23-hour DST day", () => {
  const prior = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    const week = localDays(new Date(2027, 2, 14));
    expect((+week[1] - +week[0]) / 3_600_000).toBe(23);
    expect(week[1].getHours()).toBe(0);
    expect(dayFraction(new Date(2027, 2, 14, 3), week[0], week[1])).toBe(2 / 23);
    const fall = localDays(new Date(2027, 10, 7));
    expect((+fall[1] - +fall[0]) / 3_600_000).toBe(25);
    expect(dayFraction(new Date(2027, 10, 7, 2), fall[0], fall[1])).toBe(3 / 25);
  } finally {
    if (prior === undefined) delete process.env.TZ;
    else process.env.TZ = prior;
  }
});

test("scope, colors and status depend on identities and verified data", () => {
  const rows = [{ assignee: "a" }, { assignee: null }, { assignee: "b" }];
  expect(scopedTasks(rows, true, "b")).toEqual([rows[2]]);
  expect(scopedTasks(rows, false, "b")).toEqual(rows);
  expect(calendarColor(null)).not.toBe(calendarColor("a"));
  expect(calendarColor("a")).toBe(calendarColor("a"));
  expect(calendarStatus("OVERDUE", null)).toMatchObject({ label: "Overdue", overdue: true });
  expect(calendarStatus("OVERDUE", "PENDING")).toMatchObject({
    label: "Awaiting review",
    muted: true,
    overdue: true,
  });
  expect(calendarStatus("PENDING", "REJECTED")).toMatchObject({ label: "Redo", muted: false });
  expect(calendarStatus("COMPLETED_LATE", null)).toMatchObject({ label: "Completed late", muted: true });
});

test("short notes merge remaining fields into the last visible row", () => {
  const fields = ["Dishes", "8–9 AM", "Lee", "Pending"];
  expect(compactNoteLines(fields, 4)).toEqual(fields);
  expect(compactNoteLines(fields, 2)).toEqual(["Dishes", "8–9 AM, Lee, Pending"]);
  expect(compactNoteLines(fields, 1)).toEqual(["Dishes, 8–9 AM, Lee, Pending"]);
});

import { proposeInterval, snapToQuarterHour, sameInterval } from "../../web/src/views/schedule/weekLayout.ts";

test("snaps drag targets to 15 minutes and preserves task duration", () => {
  const start = date(4, 8, 7);
  const end = date(4, 9, 7);
  const target = snapToQuarterHour(date(5, 10, 8).getTime());
  const proposed = proposeInterval({ start: start.toISOString(), end: end.toISOString() }, date(5), target);
  expect(proposed).toEqual({ start: date(5, 10, 15).toISOString(), end: date(5, 11, 15).toISOString() });
  expect(sameInterval(proposed, { start: start.toISOString(), end: end.toISOString() })).toBe(false);
});

test("drag targets cross midnight and preserve local DST day boundaries", () => {
  const prior = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    const original = { start: date(14, 23, 30).toISOString(), end: date(15, 0, 30).toISOString() };
    const target = snapToQuarterHour(date(15, 23, 50).getTime());
    const proposed = proposeInterval(original, date(15), target);
    expect(proposed.start).toBe(date(15, 23, 45).toISOString());
    expect(Date.parse(proposed.end) - Date.parse(proposed.start)).toBe(60 * 60_000);
  } finally {
    if (prior === undefined) delete process.env.TZ;
    else process.env.TZ = prior;
  }
});
