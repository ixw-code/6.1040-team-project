import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { compute, each, former, no, now, view, where, whether } from "@mit-sdg/sync-engine/language";
import { concepts, computations } from "../concepts.ts";

const { HouseholdManaging, ChoreCataloguing, TaskScheduling, AvailabilityTracking, Trading, Sessioning } = concepts;
const { swapEntries, availabilityCovers, intervalBounds } = computations;

const CanSwapIn = view("(requester) may swap tasks in (household)", ({ requester, household }) =>
  where(HouseholdManaging._residents({ household }).is({ person: requester })),
).holds();

const HoldsOpenTask = view("(person) holds the open (task) in (household)", ({ person, task, household }) => where(
  TaskScheduling._incomplete({ task }).is({ group: household }),
  TaskScheduling._get({ task }).is({ group: household, assignee: person }),
)).holds();

const OpenTaskHolder = view("the holder of the open (task) in (household)", ({ task, household }, { holder }) => where(
  TaskScheduling._incomplete({ task }).is({ group: household }),
  TaskScheduling._get({ task }).is({ group: household, assignee: holder }),
)).optional();

const PendingOffer = view(
  "the terms of the pending (offer) in (household)",
  ({ offer, household }, { proposer, recipient, offered, requested }) => where(
    Trading._get({ offer }).is({ group: household, proposer, recipient, offered, requested, status: "PENDING" }),
  ),
).optional();

const SwapTask = former(
  "the swap card for (task) in (household) at (asOf)",
  ({ task, household, asOf }, { item, interval, deadline, status, name }) => where(
    TaskScheduling._get({ task }).is({ group: household, item }),
    whether(TaskScheduling._get({ task }).is({ interval })),
    whether(TaskScheduling._get({ task }).is({ deadline })),
    TaskScheduling._status({ task, asOf }).is({ status }),
    whether(ChoreCataloguing._get({ chore: item }).is({ name })),
  ).form({ task, interval, deadline, status, name }),
).optional();

const SwapDetails = former(
  "the swap (offer) in (household) at (asOf)",
  ({ offer, household, asOf }, { proposer, recipient, offered, requested, status, createdAt, resolvedAt }) => where(
    Trading._get({ offer }).is({ group: household, proposer, recipient, offered, requested, status, createdAt }),
    whether(Trading._get({ offer }).is({ resolvedAt })),
  ).form({
    offer, proposer, recipient, status, createdAt, resolvedAt,
    offered: whether(SwapTask({ task: offered, household, asOf })),
    requested: whether(SwapTask({ task: requested, household, asOf })),
  }),
);

const MySwaps = former("the swaps of (person) in (household) at (asOf)", ({ person, household, asOf }, { offer }) =>
  each(Trading._offers({ group: household, person }).is({ offer }))
    .form({}).splicing(SwapDetails({ offer, household, asOf })),
);

const text = (value: unknown) => typeof value === "string";
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function route(path: string, fields: Record<string, (value: unknown) => boolean>, build: Parameters<typeof endpoint>[1]) {
  const validators = { session: (value: unknown) => value === null || text(value), household: text, ...fields };
  return endpoint(`/assignments/swap/${path}`, build, {
    input: { required: Object.keys(validators), defaults: {} },
    validators: {
      input: (value) => object(value) && Object.entries(value).every(([key, field]) =>
        Object.hasOwn(validators, key) && validators[key as keyof typeof validators](field))
        ? { ok: true } : { ok: false, detail: "invalid swap request" },
    },
  });
}

const householdExists = (household: symbol) => HouseholdManaging._household({ household }).is({});
const missingHousehold = (household: symbol) =>
  where(no(householdExists(household))).then(respond({ error: "NOT_FOUND" })).named("missingHousehold");
const denied = (household: symbol, allowed: ReturnType<typeof CanSwapIn>) =>
  where(householdExists(household), no(allowed)).then(respond({ error: "ACCESS_DENIED" })).named("denied");
const IsAvailable = view(
  "(person) has availability coverage for (task) in (household)",
  ({ person, task, household }, _outputs, { interval, start, end, legacyPeriods, trackedPeriods }) => where(
    TaskScheduling._get({ task }).is({ group: household, interval }),
    compute(intervalBounds, { interval }, { start, end }),
    TaskScheduling._availabilityPeriods({ group: household, person, from: start, until: end }).is({ periods: legacyPeriods }),
    AvailabilityTracking._availabilityPeriods({ group: household, person, from: start, until: end }).is({ periods: trackedPeriods }),
    compute(availabilityCovers, { start, end, legacyPeriods, trackedPeriods }, { available: true }),
  ),
).holds();

const available = (person: symbol, task: symbol, household: symbol, value: boolean) => {
  const coverage = IsAvailable({ person, task, household });
  return value ? coverage : no(coverage);
};

const ListSwaps = route("mine", {}, ({ session, requester, household, asOf }) => {
  const allowed = CanSwapIn({ requester, household });
  return receive({ session, household }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household), denied(household, allowed),
    where(allowed, now(asOf)).then(respond({ swaps: MySwaps({ person: requester, household, asOf }) })).named("swaps"),
  );
});

const ProposeSwap = route("propose", { offered: text, requested: text }, (
  { session, requester, household, offered, requested, recipient, offer },
) => {
  const allowed = CanSwapIn({ requester, household });
  const mine = HoldsOpenTask({ person: requester, task: offered, household });
  const theirs = OpenTaskHolder({ task: requested, household });
  return receive({ session, household, offered, requested }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household), denied(household, allowed),
    where(allowed, no(mine)).then(respond({ error: "SWAP_TASK_INVALID" })).named("notYourTask"),
    where(allowed, mine, no(theirs.is({}))).then(respond({ error: "SWAP_TASK_INVALID" })).named("notTheirTask"),
    where(allowed, mine, theirs.is({}), available(requester, requested, household, false))
      .then(respond({ error: "PERSON_NOT_AVAILABLE" })).named("proposerUnavailable"),
    where(allowed, mine, theirs.is({ holder: recipient }), available(requester, requested, household, true), available(recipient, offered, household, false))
      .then(respond({ error: "PERSON_NOT_AVAILABLE" })).named("recipientUnavailable"),
    where(allowed, mine, theirs.is({ holder: recipient }), available(requester, requested, household, true), available(recipient, offered, household, true))
      .then(Trading.propose({ group: household, proposer: requester, recipient, offered, requested }).responds({ offer }))
      .then(respond({ offer })).named("proposed"),
  );
});

const AcceptSwap = route("accept", { offer: text }, (
  { session, requester, household, offer, proposer, offered, requested, entries },
) => {
  const allowed = CanSwapIn({ requester, household });
  const received = Trading._get({ offer }).is({ group: household, recipient: requester });
  const pending = PendingOffer({ offer, household });
  const theyHold = HoldsOpenTask({ person: proposer, task: offered, household });
  const iHold = HoldsOpenTask({ person: requester, task: requested, household });
  return receive({ session, household, offer }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household), denied(household, allowed),
    where(allowed, no(received)).then(respond({ error: "NOT_FOUND" })).named("missingOffer"),
    where(allowed, received, no(pending.is({}))).then(respond({ error: "OFFER_NOT_PENDING" })).named("answered"),
    where(allowed, pending.is({ proposer, recipient: requester, offered }), no(theyHold))
      .then(respond({ error: "SWAP_OUT_OF_DATE" })).named("offeredChanged"),
    where(allowed, pending.is({ proposer, recipient: requester, offered, requested }), theyHold, no(iHold))
      .then(respond({ error: "SWAP_OUT_OF_DATE" })).named("requestedChanged"),
    where(allowed, pending.is({ proposer, recipient: requester, offered, requested }), theyHold, iHold,
      available(requester, offered, household, false))
      .then(respond({ error: "PERSON_NOT_AVAILABLE" })).named("recipientUnavailable"),
    where(allowed, pending.is({ proposer, recipient: requester, offered, requested }), theyHold, iHold,
      available(requester, offered, household, true), available(proposer, requested, household, false))
      .then(respond({ error: "PERSON_NOT_AVAILABLE" })).named("proposerUnavailable"),
    // Every check passes before anything changes, so a refusal cannot leave half a swap behind.
    where(allowed, pending.is({ proposer, recipient: requester, offered, requested }), theyHold, iHold,
      available(requester, offered, household, true), available(proposer, requested, household, true),
      compute(swapEntries, { offered, requested, proposer, recipient: requester }, entries))
      .then(TaskScheduling.setSchedule({ group: household, entries }).responds({}))
      .then(Trading.accept({ offer }).responds({}))
      .then(respond({ offer })).named("accepted"),
  );
});

function answer(path: "decline" | "withdraw") {
  return route(path, { offer: text }, ({ session, requester, household, offer }) => {
    const allowed = CanSwapIn({ requester, household });
    const mine = path === "decline"
      ? Trading._get({ offer }).is({ group: household, recipient: requester })
      : Trading._get({ offer }).is({ group: household, proposer: requester });
    const change = path === "decline" ? Trading.decline({ offer }) : Trading.withdraw({ offer });
    return receive({ session, household, offer }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
      missingHousehold(household), denied(household, allowed),
      where(allowed, no(mine)).then(respond({ error: "NOT_FOUND" })).named("missingOffer"),
      where(allowed, mine).then(change.responds({})).then(respond({ offer })).named("answered"),
    );
  });
}

const DeclineSwap = answer("decline");
const WithdrawSwap = answer("withdraw");

export const swapHttpErrors = {
  SWAP_TASK_INVALID: "CONFLICT", SWAP_OUT_OF_DATE: "CONFLICT",
  TRADE_INVALID: "INVALID_REQUEST", TRADE_DUPLICATE: "CONFLICT",
  OFFER_NOT_FOUND: "NOT_FOUND", OFFER_NOT_PENDING: "CONFLICT",
} as const;

export const composition = {
  CanSwapIn, HoldsOpenTask, OpenTaskHolder, PendingOffer, SwapTask, SwapDetails, MySwaps,
  ListSwaps, ProposeSwap, AcceptSwap, DeclineSwap, WithdrawSwap,
};
