import { expect, test } from "bun:test";
import {
  OfferNotFound, OfferNotPending, TradeDuplicate, TradeInvalid, TradingConcept,
} from "../../src/concepts/Trading/Trading.ts";
import { useMongoTestDb } from "../helpers/mongo.ts";

const database = useMongoTestDb("trading");
const termsFor = (group: string) => ({ group, proposer: "alice", recipient: "bob", offered: "dishes", requested: "trash" });

test("principle: an accepted offer is settled, and a withdrawn offer can no longer be accepted", async () => {
  const terms = termsFor("principle");
  const trading = new TradingConcept(database);
  const { offer } = await trading.propose(terms);
  expect(await trading._get({ offer })).toEqual([{ ...terms, status: "PENDING", createdAt: expect.any(Date) }]);

  await trading.accept({ offer });
  expect(await trading._get({ offer })).toEqual([
    { ...terms, status: "ACCEPTED", createdAt: expect.any(Date), resolvedAt: expect.any(Date) },
  ]);
  for (const answer of [trading.accept, trading.decline, trading.withdraw]) {
    await expect(answer.call(trading, { offer })).rejects.toBeInstanceOf(OfferNotPending);
  }

  const withCarl = await trading.propose({ ...terms, recipient: "carl" });
  await trading.withdraw(withCarl);
  await expect(trading.accept(withCarl)).rejects.toBeInstanceOf(OfferNotPending);
  expect(await trading._get(withCarl)).toMatchObject([{ status: "WITHDRAWN" }]);
});

test("refuses invalid, duplicate, and unknown offers", async () => {
  const terms = termsFor("duplicate");
  const trading = new TradingConcept(database);
  await expect(trading.propose({ ...terms, recipient: "alice" })).rejects.toBeInstanceOf(TradeInvalid);
  await expect(trading.propose({ ...terms, requested: "dishes" })).rejects.toBeInstanceOf(TradeInvalid);

  const { offer } = await trading.propose(terms);
  await expect(trading.propose(terms)).rejects.toBeInstanceOf(TradeDuplicate);
  await trading.decline({ offer });
  expect(await trading._get({ offer })).toMatchObject([{ status: "DECLINED" }]);
  // Once the first offer is answered, the same trade may be offered again.
  await trading.propose(terms);

  for (const answer of [trading.accept, trading.decline, trading.withdraw]) {
    await expect(answer.call(trading, { offer: "missing" })).rejects.toBeInstanceOf(OfferNotFound);
  }
  expect(await trading._get({ offer: "missing" })).toEqual([]);
});

test("only one of two concurrent answers settles an offer", async () => {
  const terms = termsFor("concurrent");
  const trading = new TradingConcept(database);
  const { offer } = await trading.propose(terms);
  const results = await Promise.allSettled([trading.accept({ offer }), trading.decline({ offer })]);
  expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
  expect(results.filter(({ status }) => status === "rejected")[0]).toMatchObject({ reason: expect.any(OfferNotPending) });
});

test("lists a person's offers in a group, newest first", async () => {
  const terms = termsFor("list");
  const trading = new TradingConcept(database);
  const first = await trading.propose(terms);
  await Bun.sleep(5);
  const second = await trading.propose({ ...terms, proposer: "carl", recipient: "alice", offered: "laundry" });
  await trading.propose({ ...terms, proposer: "carl", recipient: "bob", offered: "laundry" });
  await trading.propose({ ...terms, group: "elsewhere" });

  expect(await trading._offers({ group: terms.group, person: "alice" })).toEqual([second, first]);
  expect(await trading._offers({ group: terms.group, person: "dana" })).toEqual([]);
});
