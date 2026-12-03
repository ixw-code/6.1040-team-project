import { expect, test } from "bun:test";
import {
  addLocalDays,
  localDateAt,
  localDateTimeToInstant,
  weeklyDates,
  unionIntervals,
  subtractIntervals,
} from "../../src/helpers/recurrence.ts";

test("weekly dates include both bounds and retain local weekdays", () => {
  expect(weeklyDates("2026-12-09", "2027-01-27")).toEqual([
    "2026-12-09", "2026-12-16", "2026-12-23", "2026-12-30", "2027-01-06", "2027-01-13", "2027-01-20", "2027-01-27",
  ]);
  expect(addLocalDays("2027-03-13", 1)).toBe("2027-03-14");
});

test("local timezone conversion preserves wall time across daylight saving", () => {
  const zone = "America/New_York";
  const before = localDateTimeToInstant("2027-03-07", "14:00", zone);
  const after = localDateTimeToInstant("2027-03-14", "14:00", zone);
  expect(localDateAt(before, zone)).toBe("2027-03-07");
  expect(localDateAt(after, zone)).toBe("2027-03-14");
  expect(after.getTime() - before.getTime()).toBe(7 * 24 * 60 * 60 * 1000 - 60 * 60 * 1000);
});

test("availability is the union of positive periods minus all unavailable periods", () => {
  const positives = unionIntervals([
    { start: new Date("2026-12-01T14:00:00Z"), end: new Date("2026-12-01T16:00:00Z") },
    { start: new Date("2026-12-01T15:00:00Z"), end: new Date("2026-12-01T18:00:00Z") },
  ]);
  expect(positives).toEqual([{ start: new Date("2026-12-01T14:00:00Z"), end: new Date("2026-12-01T18:00:00Z") }]);
  expect(subtractIntervals(positives, [
    { start: new Date("2026-12-01T15:00:00Z"), end: new Date("2026-12-01T16:00:00Z") },
  ])).toEqual([
    { start: new Date("2026-12-01T14:00:00Z"), end: new Date("2026-12-01T15:00:00Z") },
    { start: new Date("2026-12-01T16:00:00Z"), end: new Date("2026-12-01T18:00:00Z") },
  ]);
});
