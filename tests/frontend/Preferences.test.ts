import { describe, expect, test } from "bun:test";
import { joinPreferences } from "../../web/src/resident/residentApi.ts";

describe("resident preferences", () => {
  test("pairs categories with levels, sorted by name, defaulting to neutral", () => {
    const categories = [{ category: "c2", name: "Kitchen" }, { category: "c1", name: "Bathroom" }, { category: "c3", name: "Trash" }];
    const rows = [{ category: "c1", preferenceLevel: "AVOID" }, { category: "c2", preferenceLevel: "PREFER" }];
    expect(joinPreferences(categories, rows)).toEqual([
      { category: "c1", name: "Bathroom", level: "AVOID" },
      { category: "c2", name: "Kitchen", level: "PREFER" },
      { category: "c3", name: "Trash", level: "NEUTRAL" },
    ]);
  });

  test("ignores rows for categories the household no longer has", () => {
    expect(joinPreferences([], [{ category: "gone", preferenceLevel: "PREFER" }])).toEqual([]);
  });
});