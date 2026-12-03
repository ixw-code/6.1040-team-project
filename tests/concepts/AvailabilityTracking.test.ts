import { describe, expect, test } from "bun:test";
import { AvailabilityTrackingConcept } from "../../src/concepts/AvailabilityTracking/AvailabilityTracking.ts";
import { useMongoTestDb } from "../helpers/mongo.ts";

const database = useMongoTestDb("availability_tracking");
const window = {
  from: new Date("2026-03-03T05:00:00.000Z"),
  until: new Date("2026-03-19T04:00:00.000Z"),
};
const decemberWindow = {
  from: new Date("2026-12-01T05:00:00.000Z"),
  until: new Date("2026-12-16T05:00:00.000Z"),
};

describe("AvailabilityTracking recurrence and exceptions", () => {
  test("expands local weekly rules across DST and keeps occurrence exceptions bounded", async () => {
    const concept = new AvailabilityTrackingConcept(database);
    const { rule } = await concept.add({
      group: "weekly",
      person: "alice",
      kind: "AVAILABLE",
      recurrence: "WEEKLY",
      firstDate: "2026-03-04",
      throughDate: "2026-03-18",
      startTime: "14:00",
      endTime: "17:00",
      endDayOffset: 0,
      timeZone: "America/New_York",
    });

    const beforeDst = await concept._window({ group: "weekly", person: "alice", ...window });
    expect(beforeDst.map(({ occurrenceDate, interval }) => [occurrenceDate, interval.start.toISOString()])).toEqual([
      ["2026-03-04", "2026-03-04T19:00:00.000Z"],
      ["2026-03-11", "2026-03-11T18:00:00.000Z"],
      ["2026-03-18", "2026-03-18T18:00:00.000Z"],
    ]);

    await concept.setException({ group: "weekly", person: "alice", rule, date: "2026-03-11", removed: true });
    const afterException = await concept._window({ group: "weekly", person: "alice", ...window });
    expect(afterException.map(({ occurrenceDate }) => occurrenceDate)).toEqual(["2026-03-04", "2026-03-18"]);
  });

  test("unions positive rules and subtracts unavailable intervals regardless of creation order", async () => {
    const concept = new AvailabilityTrackingConcept(database);
    const base = {
      group: "effective",
      person: "resident",
      recurrence: "ONCE" as const,
      firstDate: "2026-12-02",
      startTime: "14:00",
      endTime: "18:00",
      endDayOffset: 0 as const,
      timeZone: "America/New_York",
    };
    await concept.add({ ...base, kind: "UNAVAILABLE", startTime: "15:00", endTime: "16:00" });
    await concept.add({ ...base, kind: "AVAILABLE", endTime: "16:00" });
    await concept.add({ ...base, kind: "AVAILABLE", startTime: "16:00" });

    const intervals = await concept._effectiveAvailability({
      group: "effective",
      person: "resident",
      from: new Date("2026-12-02T19:00:00.000Z"),
      until: new Date("2026-12-02T23:00:00.000Z"),
    });
    expect(intervals.map(({ interval }) => [interval.start.toISOString(), interval.end.toISOString()])).toEqual([
      ["2026-12-02T19:00:00.000Z", "2026-12-02T20:00:00.000Z"],
      ["2026-12-02T21:00:00.000Z", "2026-12-02T23:00:00.000Z"],
    ]);
    expect(await concept._isAvailable({
      group: "effective", person: "resident",
      interval: { start: new Date("2026-12-02T19:30:00Z"), end: new Date("2026-12-02T20:30:00Z") },
    })).toEqual({ available: false });
  });

  test("updates and removes rules within their household and person scope", async () => {
    const concept = new AvailabilityTrackingConcept(database);
    const input = {
      group: "scoped-a",
      person: "alice",
      kind: "AVAILABLE" as const,
      recurrence: "ONCE" as const,
      firstDate: "2026-12-02",
      startTime: "09:00",
      endTime: "10:00",
      endDayOffset: 0 as const,
      timeZone: "America/New_York",
    };
    const { rule } = await concept.add(input);
    await concept.add({ ...input, group: "scoped-b" });
    await concept.add({ ...input, person: "bob" });

    await concept.update({ ...input, rule, startTime: "11:00", endTime: "12:00" });
    expect(await concept._window({ group: "scoped-a", person: "alice", ...decemberWindow }))
      .toMatchObject([{ rule, startTime: "11:00" }]);
    expect(await concept._window({ group: "scoped-b", person: "alice", ...decemberWindow })).toHaveLength(1);
    await concept.remove({ group: "scoped-a", person: "alice", rule });
    expect(await concept._window({ group: "scoped-a", person: "alice", ...decemberWindow })).toEqual([]);
    expect(await concept._window({ group: "scoped-a", person: "bob", ...decemberWindow })).toHaveLength(1);
  });
});
