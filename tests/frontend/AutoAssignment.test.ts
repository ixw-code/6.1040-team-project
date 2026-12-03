import { expect, test } from "bun:test";
import { autoAssignmentWindow } from "../../web/src/api/weeklyCalendar.ts";

test("converts inclusive dates to local midnight boundaries, including across DST", () => {
  const previousZone = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    expect(autoAssignmentWindow("2026-03-08", "2026-03-08")).toEqual({
      from: new Date("2026-03-08T05:00:00Z"),
      until: new Date("2026-03-09T04:00:00Z"),
    });
    expect(autoAssignmentWindow("2026-10-31", "2026-11-01")).toEqual({
      from: new Date("2026-10-31T04:00:00Z"),
      until: new Date("2026-11-02T05:00:00Z"),
    });
  } finally {
    if (previousZone === undefined) delete process.env.TZ;
    else process.env.TZ = previousZone;
  }
});

test("rejects missing, invalid, and reversed dates", () => {
  expect(() => autoAssignmentWindow("", "2026-12-05")).toThrow("Choose valid From and Until dates.");
  expect(() => autoAssignmentWindow("2026-02-30", "2026-03-01")).toThrow("Choose valid From and Until dates.");
  expect(() => autoAssignmentWindow("2026-12-06", "2026-12-05")).toThrow("Until must be on or after From.");
});
