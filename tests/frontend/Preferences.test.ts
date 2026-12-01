import { describe, expect, test } from "bun:test";
import { joinPreferences } from "../../web/src/api/preferences.ts";

describe("resident preferences", () => {
  test("pairs chores with levels, sorted by name, with neutral for missing choices", () => {
    const chores = [{ chore: "c2", name: "Wash dishes" }, { chore: "c1", name: "Clean sink" }, { chore: "c3", name: "Take out trash" }];
    const choices = [{ chore: "c1", preferenceLevel: "AVOID" }, { chore: "c2", preferenceLevel: "PREFER" }] as const;
    expect(joinPreferences(chores, choices)).toEqual([
      { chore: "c1", name: "Clean sink", level: "AVOID" },
      { chore: "c3", name: "Take out trash", level: "NEUTRAL" },
      { chore: "c2", name: "Wash dishes", level: "PREFER" },
    ]);
  });

  test("ignores preferences for chores no longer in the catalog", () => {
    expect(joinPreferences([{ chore: "c1", name: "Wipe the counter" }], [
      { chore: "gone", preferenceLevel: "PREFER" },
    ])).toEqual([{ chore: "c1", name: "Wipe the counter", level: "NEUTRAL" }]);
  });
});
