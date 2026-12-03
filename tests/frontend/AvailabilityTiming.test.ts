import { expect, test } from "bun:test";
import {
  availabilityCovers, availabilityIntervals, dateInputValue, DAY_END, DAY_START, defaultRepeatEnd, isAllDayAvailability,
} from "../../web/src/views/availability/availabilityTiming.ts";

test("repeats on local calendar dates through the selected end", () => {
  const draft = { date: "2026-12-01", start: "09:15", end: "11:30", through: "2026-12-03" };
  const dates = (repeat: "once" | "daily" | "weekly", through = draft.through) =>
    availabilityIntervals({ ...draft, repeat, through }).map(({ start }) => dateInputValue(new Date(start)));

  expect(dates("once", "")).toEqual(["2026-12-01"]);
  expect(dates("daily")).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
  expect(dates("weekly", "2026-12-16")).toEqual(["2026-12-01", "2026-12-08", "2026-12-15"]);
  expect(defaultRepeatEnd(draft.date)).toBe("2026-12-28");
  expect(() => dates("daily", "2026-11-30")).toThrow("Repeat through must be on or after the start date.");
});

test("effective coverage unions adjacent available periods and subtracts unavailable periods", () => {
  const available = [
    { kind: "AVAILABLE" as const, interval: { start: "2026-12-02T14:00:00Z", end: "2026-12-02T15:00:00Z" } },
    { kind: "AVAILABLE" as const, interval: { start: "2026-12-02T15:00:00Z", end: "2026-12-02T17:00:00Z" } },
  ];
  const target = { start: "2026-12-02T14:00:00Z", end: "2026-12-02T17:00:00Z" };
  expect(availabilityCovers(available, target)).toBe(true);
  expect(availabilityCovers([
    ...available,
    { kind: "UNAVAILABLE" as const, interval: { start: "2026-12-02T15:30:00Z", end: "2026-12-02T16:00:00Z" } },
  ], target)).toBe(false);
});

test("an all-day window covers every minute on a daylight saving transition", () => {
  const prior = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    const draft = { date: "2027-03-14", repeat: "once", through: "", start: DAY_START, end: DAY_END } as const;
    const [full] = availabilityIntervals(draft);
    const [partial] = availabilityIntervals({ ...draft, end: "23:58" });
    expect(full).toEqual({ start: "2027-03-14T05:00:00.000Z", end: "2027-03-15T04:00:00.000Z" });
    expect(isAllDayAvailability(new Date(full.start), new Date(full.end))).toBe(true);
    expect(partial.end).toBe("2027-03-15T03:58:00.000Z");
    expect(isAllDayAvailability(new Date(partial.start), new Date(partial.end))).toBe(false);
  } finally {
    if (prior === undefined) delete process.env.TZ;
    else process.env.TZ = prior;
  }
});
