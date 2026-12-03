import { expect, test } from "bun:test";
import { MongoClient } from "mongodb";
import { ChorePreferringConcept, PreferenceLevelInvalid } from "../../src/concepts/ChorePreferring/ChorePreferring.ts";
import { mongoConnectionString } from "../../src/db.ts";
import { useMongoTestDb } from "../helpers/mongo.ts";

const database = useMongoTestDb("chore_preferences");

test("stores only non-neutral choices and isolates all three parts of the key", async () => {
  const concept = new ChorePreferringConcept(database);
  const key = { group: "home", person: "alice", item: "dishes" };
  const otherKeys = [{ ...key, group: "other" }, { ...key, person: "bob" }, { ...key, item: "laundry" }];
  expect(await concept._get(key)).toEqual({ preferenceLevel: "NEUTRAL" });
  expect(await concept._preferences({ group: key.group })).toEqual([]);
  await concept.set({ ...key, preferenceLevel: "PREFER" });
  for (const other of otherKeys) {
    expect(await concept._get(other)).toEqual({ preferenceLevel: "NEUTRAL" });
    await concept.set({ ...other, preferenceLevel: "AVOID" });
  }
  await expect(concept.set({ ...key, preferenceLevel: "INVALID" as never })).rejects.toBeInstanceOf(PreferenceLevelInvalid);
  expect(await concept._get(key)).toEqual({ preferenceLevel: "PREFER" });
  await concept.set({ ...key, preferenceLevel: "AVOID" });
  expect(await concept._get(key)).toEqual({ preferenceLevel: "AVOID" });
  await concept.set({ ...key, preferenceLevel: "NEUTRAL" });
  await concept.clear(key);
  expect(await concept._get(key)).toEqual({ preferenceLevel: "NEUTRAL" });
  for (const other of otherKeys) expect(await concept._get(other)).toEqual({ preferenceLevel: "AVOID" });
});

test("keeps one persistent record under concurrent writes and supports scoped cleanup", async () => {
  const first = new ChorePreferringConcept(database);
  const client = new MongoClient(mongoConnectionString());
  const second = new ChorePreferringConcept(() => client.db(database().databaseName));
  try {
    const key = { group: "shared", person: "alice", item: "dishes" };
    await Promise.all(Array.from({ length: 12 }, (_, index) =>
      (index % 2 ? first : second).set({ ...key, preferenceLevel: index % 2 ? "PREFER" : "AVOID" })));
    expect(await second._preferences({ group: key.group })).toEqual([
      { person: key.person, item: key.item, preferenceLevel: expect.stringMatching(/^(PREFER|AVOID)$/) },
    ]);
    await second.set({ ...key, person: "bob", preferenceLevel: "PREFER" });
    await second.set({ ...key, item: "laundry", preferenceLevel: "PREFER" });
    await second.set({ ...key, group: "other-shared", preferenceLevel: "PREFER" });
    await first.clearPerson({ group: key.group, person: key.person });
    expect(await second._preferences({ group: key.group })).toEqual([
      { person: "bob", item: key.item, preferenceLevel: "PREFER" },
    ]);
    await second.set({ ...key, item: "laundry", preferenceLevel: "AVOID" });
    await first.clearItem({ group: key.group, item: key.item });
    expect(await second._preferences({ group: key.group })).toEqual([
      { person: key.person, item: "laundry", preferenceLevel: "AVOID" },
    ]);
    await first.clearGroup({ group: key.group });
    expect(await second._preferences({ group: key.group })).toEqual([]);
    expect(await second._get({ ...key, group: "other-shared" })).toEqual({ preferenceLevel: "PREFER" });
  } finally {
    await client.close();
  }
});
