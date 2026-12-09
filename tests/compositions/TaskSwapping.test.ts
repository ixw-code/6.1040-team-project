import { describe, expect, test } from "bun:test";
import { createGateway } from "@mit-sdg/sync-engine/boundary";
import { createHttpHandler } from "@mit-sdg/sync-engine-http/handler";
import { assembleApplication } from "../../src/assembly.ts";
import { policy } from "../../src/http.ts";
import { useMongoTestDb } from "../helpers/mongo.ts";

const database = useMongoTestDb("task_swapping");
const at = (hour: number) => new Date(Date.UTC(2027, 0, 4, hour)).toISOString();
const interval = (start: number, end: number) => ({ start: at(start), end: at(end) });
const window = { from: at(0), until: at(24) };

async function setup() {
  const application = assembleApplication(database);
  const handler = createHttpHandler({ application, gateway: createGateway({ application }), policy });
  async function post(path: string, body: object, cookie?: string) {
    const response = await handler(new Request(`http://localhost/api${path}`, {
      signal: AbortSignal.timeout(2000),
      method: "POST", headers: { "Content-Type": "application/json", ...(cookie && { Cookie: cookie }) },
      body: JSON.stringify(body),
    }));
    return { status: response.status, body: await response.json(), cookie: response.headers.get("Set-Cookie")?.split(";")[0] };
  }
  async function register() {
    const username = crypto.randomUUID().slice(0, 12);
    const response = await post("/user/register", { username, password: "correct horse battery" });
    expect(response.status).toBe(200);
    return { person: response.body.user as string, cookie: response.cookie!, username };
  }
  const owner = await register();
  const resident = await register();
  const outsider = await register();
  const household = (await post("/households/create", { name: "Home" }, owner.cookie)).body.household as string;
  expect((await post("/households/residents/add", { household, username: resident.username }, owner.cookie)).status).toBe(200);
  const category = (await post("/households/categories/add", { household, name: "Kitchen" }, owner.cookie)).body.category as string;
  const chore = async (name: string) => {
    const created = await application.concepts.ChoreCataloguing.create({
      group: household, category, name, description: "", difficulty: 3, requirements: [], references: [],
    });
    if ("error" in created) throw new Error(created.error);
    return created.chore;
  };
  const [dishes, trash] = [await chore("Dishes"), await chore("Trash")];

  const assignments = (path: string, body: object, cookie = owner.cookie) => post(`/assignments/${path}`, { ...body, household }, cookie);
  const swaps = (path: string, body: object, cookie: string) => post(`/assignments/swap/${path}`, { ...body, household }, cookie);
  // The invoker exposes the exact refusal code; HTTP only exposes its category.
  const refusal = async (path: string, body: object, cookie: string) => {
    const result = await application.invoker.invoke(`/assignments/swap/${path}`, { ...body, household, session: cookie.split("=")[1] }, { timeoutMs: 2000 });
    return "error" in result ? (result.error as { value: string }).value : "ok";
  };
  const task = async (item: string, start: number, assignee: string) => {
    const created = await assignments("tasks/create", { chore: item, interval: interval(start, start + 1) });
    expect(created.status).toBe(200);
    const id = created.body.task as string;
    expect((await assignments("set", { entries: [{ task: id, assignee }] })).status).toBe(200);
    return id;
  };
  const assignee = async (id: string) => {
    const { body } = await assignments("schedule", window);
    return (body.tasks as { task: string; assignee?: string }[]).find((row) => row.task === id)?.assignee;
  };
  for (const { person, cookie } of [owner, resident]) {
    expect((await assignments("availability/add", { person, ...interval(1, 8) }, cookie)).status).toBe(200);
  }
  return { swaps, refusal, task, assignments, assignee, owner, resident, outsider, dishes, trash };
}

describe("TaskSwapping", () => {
  test("a resident offers a swap, the other resident accepts, and the assignees are exchanged", async () => {
    const { swaps, refusal, task, assignee, owner, resident, outsider, dishes, trash } = await setup();
    const ownersTask = await task(dishes, 2, owner.person);
    const residentsTask = await task(trash, 4, resident.person);
    const terms = { offered: residentsTask, requested: ownersTask };

    expect((await swaps("propose", terms, outsider.cookie)).status).toBe(403);
    expect(await refusal("propose", { offered: ownersTask, requested: residentsTask }, resident.cookie)).toBe("SWAP_TASK_INVALID");
    expect(await refusal("propose", { offered: residentsTask, requested: "missing" }, resident.cookie)).toBe("SWAP_TASK_INVALID");

    const proposed = await swaps("propose", terms, resident.cookie);
    expect(proposed.status).toBe(200);
    const offer = proposed.body.offer as string;
    expect(await refusal("propose", terms, resident.cookie)).toBe("TRADE_DUPLICATE");

    const listed = await swaps("mine", {}, owner.cookie);
    expect(listed).toMatchObject({ status: 200, body: { swaps: [{
      offer, proposer: resident.person, recipient: owner.person, status: "PENDING", resolvedAt: null,
      offered: { task: residentsTask, name: "Trash", interval: interval(4, 5) },
      requested: { task: ownersTask, name: "Dishes", interval: interval(2, 3) },
    }] } });
    expect((await swaps("mine", {}, outsider.cookie)).status).toBe(403);

    expect(await refusal("accept", { offer }, resident.cookie)).toBe("NOT_FOUND");
    expect(await refusal("withdraw", { offer }, owner.cookie)).toBe("NOT_FOUND");
    expect(await swaps("accept", { offer }, owner.cookie)).toMatchObject({ status: 200, body: { offer } });
    expect(await assignee(ownersTask)).toBe(resident.person);
    expect(await assignee(residentsTask)).toBe(owner.person);

    expect(await refusal("accept", { offer }, owner.cookie)).toBe("OFFER_NOT_PENDING");
    expect(await refusal("decline", { offer }, owner.cookie)).toBe("OFFER_NOT_PENDING");
    expect((await swaps("mine", {}, resident.cookie)).body.swaps[0]).toMatchObject({ status: "ACCEPTED", resolvedAt: expect.any(String) });
  });

  test("an offer goes out of date once either task changes hands", async () => {
    const { swaps, refusal, task, assignee, owner, resident, dishes, trash } = await setup();
    const mine = await task(trash, 2, resident.person);
    const first = await task(dishes, 4, owner.person);
    const second = await task(dishes, 6, owner.person);
    const toFirst = (await swaps("propose", { offered: mine, requested: first }, resident.cookie)).body.offer as string;
    const toSecond = (await swaps("propose", { offered: mine, requested: second }, resident.cookie)).body.offer as string;

    expect((await swaps("accept", { offer: toFirst }, owner.cookie)).status).toBe(200);
    expect(await refusal("accept", { offer: toSecond }, owner.cookie)).toBe("SWAP_OUT_OF_DATE");
    expect(await assignee(second)).toBe(owner.person);
    expect((await swaps("decline", { offer: toSecond }, owner.cookie)).status).toBe(200);
  });

  test("checks availability when offering and again when accepting", async () => {
    const { swaps, refusal, task, assignments, assignee, owner, resident, dishes, trash } = await setup();
    const mine = await task(trash, 2, resident.person);
    expect((await assignments("availability/add", { person: owner.person, ...interval(9, 11) })).status).toBe(200);
    const late = await task(dishes, 9, owner.person);
    const terms = { offered: mine, requested: late };

    // Only the owner is available from 9 to 10, so the resident can't take that task yet.
    expect(await refusal("propose", terms, resident.cookie)).toBe("PERSON_NOT_AVAILABLE");
    expect((await swaps("propose", terms, resident.cookie)).status).toBe(409);

    const added = await assignments("availability/add", { person: resident.person, ...interval(9, 11) }, resident.cookie);
    expect(added.status).toBe(200);
    const offer = (await swaps("propose", terms, resident.cookie)).body.offer as string;
    expect(offer).toBeString();

    // The resident drops that availability before the owner answers.
    const removed = await assignments("availability/remove", { person: resident.person, availability: added.body.availability }, resident.cookie);
    expect(removed.status).toBe(200);
    expect(await refusal("accept", { offer }, owner.cookie)).toBe("PERSON_NOT_AVAILABLE");
    expect(await assignee(late)).toBe(owner.person);
    expect(await assignee(mine)).toBe(resident.person);
  });

  test("the proposer can withdraw, and a withdrawn offer can't be answered", async () => {
    const { swaps, refusal, task, owner, resident, dishes, trash } = await setup();
    const mine = await task(trash, 2, resident.person);
    const theirs = await task(dishes, 4, owner.person);
    const offer = (await swaps("propose", { offered: mine, requested: theirs }, resident.cookie)).body.offer as string;
    expect(await swaps("withdraw", { offer }, resident.cookie)).toMatchObject({ status: 200, body: { offer } });
    expect(await refusal("accept", { offer }, owner.cookie)).toBe("OFFER_NOT_PENDING");
    expect(await refusal("withdraw", { offer }, resident.cookie)).toBe("OFFER_NOT_PENDING");
  });
});
