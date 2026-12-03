import { describe, expect, spyOn, test } from "bun:test";
import { assembleApplication } from "../../src/assembly.ts";
import { SessioningConcept } from "../../src/concepts/Sessioning/Sessioning.ts";
import { TaskSchedulingConcept } from "../../src/concepts/TaskScheduling/TaskScheduling.ts";
import { accountRequests } from "../helpers/accounts.ts";
import { useMongoTestDb } from "../helpers/mongo.ts";

const database = useMongoTestDb("account_deletion");
const password = "test-password";

describe("Account deletion", () => {
  test("requires a session and the account password, then revokes all sessions", async () => {
    const application = assembleApplication(database);
    const { session, accountRequest } = accountRequests(application);
    const username = "delete-account";
    const account = await session("register", username);
    const second = await session("login", username);
    const other = await session("register", "other-account");

    expect((await accountRequest("delete", { password })).status).toBe(401);
    expect((await accountRequest("delete", { password: "wrong-password" }, account.cookie)).status).toBe(401);
    expect((await accountRequest("me", {}, account.cookie)).status).toBe(200);

    const deleted = await accountRequest("delete", { password, user: other.user }, account.cookie);
    expect(deleted.status).toBe(200);
    expect(deleted.headers.get("set-cookie")).toMatch(/Max-Age=0/i);
    expect((await accountRequest("me", {}, account.cookie)).status).toBe(401);
    expect((await accountRequest("me", {}, second.cookie)).status).toBe(401);
    expect((await accountRequest("me", {}, other.cookie)).status).toBe(200);
    expect((await accountRequest("login", { username, password })).status).toBe(401);
    expect(await database().collection<{ _id: string }>("authenticating_verifiers").findOne({ _id: account.user })).toBeNull();
    expect((await session("register", username)).user).not.toBe(account.user);
  });

  test("refuses an overseer before changing any other memberships", async () => {
    const application = assembleApplication(database);
    const { session, accountRequest } = accountRequests(application);
    const overseer = await session("register", "delete-overseer");
    const other = await session("register", "other-overseer");
    const { HouseholdManaging } = application.concepts;
    const own = await HouseholdManaging.create({ name: "Own household", overseer: overseer.user });
    const shared = await HouseholdManaging.create({ name: "Another household", overseer: other.user });
    if ("error" in own || "error" in shared) throw new Error("Could not create the test households");
    await HouseholdManaging.addResident({ household: own.household, person: other.user });
    await HouseholdManaging.addResident({ household: shared.household, person: overseer.user });

    const refused = await accountRequest("delete", { password }, overseer.cookie);
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ error: "CONFLICT" });
    expect((await accountRequest("me", {}, overseer.cookie)).status).toBe(200);
    expect(await HouseholdManaging._residents({ household: shared.household })).toContainEqual({ person: overseer.user });

    await HouseholdManaging.setOverseer({ household: own.household, person: other.user });
    expect((await accountRequest("delete", { password }, overseer.cookie)).status).toBe(200);
    expect(await HouseholdManaging._household({ household: own.household })).toMatchObject([{ overseer: other.user }]);
    expect(await HouseholdManaging._householdsByPerson({ person: overseer.user })).toEqual([]);
  });

  test("does not leave a live session when another sign-in is already in progress", async () => {
    const application = assembleApplication(database);
    const { session, accountRequest } = accountRequests(application);
    const username = "delete-during-sign-in";
    const account = await session("register", username);
    const started = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const originalStart = SessioningConcept.prototype.start;
    const sessionStart = spyOn(SessioningConcept.prototype, "start").mockImplementationOnce(async function (
      this: SessioningConcept<string>, input,
    ) {
      started.resolve();
      await release.promise;
      return originalStart.call(this, input);
    });
    const signInApplication = assembleApplication(database);
    const pending = accountRequests(signInApplication).accountRequest("login", { username, password });
    try {
      await started.promise;
      expect((await accountRequest("delete", { password }, account.cookie)).status).toBe(200);
    } finally {
      release.resolve();
      await signInApplication.whenIdle();
      sessionStart.mockRestore();
    }
    const response = await pending;
    expect(response.status).toBe(401);
    expect(response.headers.has("set-cookie")).toBe(false);
    expect(await database().collection("sessioning.sessions").countDocuments({ subject: account.user })).toBe(0);
  });

  test("clears household data on retry and retains completed tasks and reviews", async () => {
    const application = assembleApplication(database);
    const { session, accountRequest } = accountRequests(application);
    const owner = await session("register", "cleanup-overseer");
    const resident = await session("register", "cleanup-resident");
    const { HouseholdManaging, TaskScheduling, ChorePreferring, PhotoChecking } = application.concepts;
    const created = await HouseholdManaging.create({ name: "Cleanup household", overseer: owner.user });
    if ("error" in created) throw new Error(created.error);
    const { household } = created;
    const membership = { household, person: resident.user };
    const person = { group: household, person: resident.user };
    const preference = { ...person, item: "dishes" };
    const start = new Date("2027-01-04T12:00:00Z");
    const end = new Date("2027-01-04T13:00:00Z");
    await HouseholdManaging.addResident(membership);
    await ChorePreferring.set({ ...preference, preferenceLevel: "PREFER" });
    await TaskScheduling.addAvailability({ ...person, start, end });
    const taskDefinition = { group: household, item: "dishes", category: "kitchen", weight: 3, interval: { start, end } };
    const pending = await TaskScheduling.add(taskDefinition);
    const done = await TaskScheduling.add(taskDefinition);
    if ("error" in pending || "error" in done) throw new Error("Could not create the test tasks");
    await TaskScheduling.setSchedule({
      group: household,
      entries: [pending, done].map(({ task }) => ({ task, assignee: resident.user })),
    });
    await TaskScheduling.complete({ task: done.task, completedBy: resident.user, completedAt: end });
    const submitted = await PhotoChecking.submit({
      person: resident.user, subject: done.task, photo: "photo", criteria: "", baseline: "", method: "MANUAL",
    });
    if ("error" in submitted) throw new Error(submitted.error);
    await PhotoChecking.approve({ submission: submitted.submission, reviewer: owner.user, method: "MANUAL", feedback: "" });

    const cleanup = spyOn(TaskSchedulingConcept.prototype, "removePerson").mockImplementationOnce(async () => {
      throw new Error("Injected scheduling cleanup failure");
    });
    const retryApplication = assembleApplication(database);
    const retryRequest = accountRequests(retryApplication).accountRequest;
    try {
      expect((await retryRequest("delete", { password }, resident.cookie)).status).toBe(500);
      await retryApplication.whenIdle();
    } finally {
      cleanup.mockRestore();
    }
    expect(await HouseholdManaging._residents({ household })).toContainEqual({ person: resident.user });
    expect((await accountRequest("me", {}, resident.cookie)).status).toBe(200);
    expect((await accountRequest("delete", { password }, resident.cookie)).status).toBe(200);
    expect(await HouseholdManaging._residents({ household })).toEqual([{ person: owner.user }]);
    expect(await ChorePreferring._get(preference)).toEqual({ preferenceLevel: "NEUTRAL" });
    expect(await TaskScheduling._availability(person)).toEqual([]);
    expect((await TaskScheduling._get({ task: pending.task }))[0].assignee).toBeUndefined();
    expect(await TaskScheduling._get({ task: done.task })).toMatchObject([{ completedBy: resident.user }]);
    expect(await PhotoChecking._history({ subject: done.task })).toMatchObject([
      { submission: submitted.submission, status: "APPROVED" },
    ]);
  });
});
