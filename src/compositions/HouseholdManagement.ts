import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { each, former, is, no, reaction, view, when, where, whether } from "@mit-sdg/sync-engine/language";
import { concepts } from "../concepts.ts";

const { HouseholdManaging, ChoreCataloguing, ChorePreferring, TaskScheduling, AvailabilityTracking, Registering, Sessioning } = concepts;

const CanManageHousehold = view(
  "(requester) oversees (household)",
  ({ requester, household }) => where(HouseholdManaging._household({ household }).is({ overseer: requester })),
).holds();

const CanReadHousehold = view(
  "(requester) lives in (household)",
  ({ requester, household }) => where(HouseholdManaging._residents({ household }).is({ person: requester })),
).holds();

const CanEditPreference = view(
  "(requester) may edit preferences for (person) in (household)",
  ({ requester, person, household }) => where(
    HouseholdManaging._residents({ household }).is({ person }),
    is.le(requester, person),
    is.ge(requester, person),
  ),
).holds();

const CanRemoveResident = view(
  "(requester) may remove (person) from (household)",
  ({ requester, person, household }) => [
    where(CanManageHousehold({ requester, household })),
    where(no(CanManageHousehold({ requester, household })), is.le(requester, person), is.ge(requester, person)),
  ],
).holds();

const CanReadPreferences = view(
  "(requester) may read preferences for (person) in (household)",
  ({ requester, person, household }) => where(CanRemoveResident({ requester, person, household })),
).holds();

const HouseholdDetails = former(
  "the details of (household)",
  ({ household }, { name, overseer, person, category, categoryName }) =>
    where(HouseholdManaging._household({ household }).is({ name, overseer })).form({
      household, name, overseer,
      residents: each(HouseholdManaging._residents({ household }).is({ person })).form({ person }),
      categories: each(HouseholdManaging._categories({ household }).is({ category, name: categoryName }))
        .form({ category, name: categoryName }),
    }),
);

const PersonHouseholds = former(
  "the households of (person)",
  ({ person }, { household, name, overseer, categories }) =>
    each(HouseholdManaging._householdsByPerson({ person }).is({ household, name, overseer, categories }))
      .form({ household, name, overseer, categories }),
);

const HouseholdResidents = former(
  "the residents of (household)",
  ({ household }, { person, username }) =>
    each(HouseholdManaging._residents({ household }).is({ person }))
      .where(whether(Registering._username({ user: person }).is({ username })))
      .form({ person, username }),
);

const HouseholdCategories = former(
  "the categories of (household)",
  ({ household }, { category, name }) =>
    each(HouseholdManaging._categories({ household }).is({ category, name })).form({ category, name }),
);

const HouseholdChores = former(
  "the catalogued chores of (household)",
  ({ household }, { chore, name, category, difficulty, description, requirements, references }) =>
    each(ChoreCataloguing._chores({ group: household, sortByDifficulty: false })
      .is({ chore, name, category, difficulty, description, requirements, references }))
      .form({ chore, name, category, difficulty, description, requirements, references }),
);

const choreText = (value: unknown) => typeof value === "string";
const choreStrings = (value: unknown) => Array.isArray(value) && value.every(choreText);
const choreName = (value: unknown) => choreText(value) && value.trim().length > 0;
const choreDifficulty = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 1 && value <= 10;
function choreRoute(path: string, fields: Record<string, (value: unknown) => boolean>, build: Parameters<typeof endpoint>[1]) {
  return endpoint(`/households/chores/${path}`, build, {
    validators: { input: (value) => {
      const allowed = { session: (field: unknown) => field === null || choreText(field), household: choreText, ...fields };
      return value && typeof value === "object" && !Array.isArray(value)
        && Object.keys(allowed).every((key) => key in value)
        && Object.entries(value).every(([key, field]) => key in allowed && allowed[key as keyof typeof allowed](field))
        ? { ok: true } : { ok: false, detail: "invalid chore request" };
    } },
  });
}

const choreExists = (household: symbol, chore: symbol) => ChoreCataloguing._get({ chore }).is({ group: household });

export const ResidentPreferences = former(
  "the preferences of (person) in (household)",
  ({ household, person }, { chore, preferenceLevel }) =>
    each(ChorePreferring._preferences({ group: household }).is({ person, item: chore, preferenceLevel }))
      .where(choreExists(household, chore))
      .form({ chore, preferenceLevel }),
);

function signedIn(path: string, fields: readonly string[], build: Parameters<typeof endpoint>[1]) {
  const accepted = new Set(["session", ...fields]);
  return endpoint(`/households/${path}`, build, {
    validators: {
      input: (value) => {
        const ok = typeof value === "object" && value !== null && !Array.isArray(value)
          && Object.entries(value).every(([key, field]) =>
            accepted.has(key) && (typeof field === "string" || (key === "session" && field === null)));
        return ok ? { ok: true } : { ok: false, detail: "expected household request fields as text" };
      },
    },
  });
}

const householdExists = (household: symbol) => HouseholdManaging._household({ household }).is({});
const residentExists = (household: symbol, person: symbol) => HouseholdManaging._residents({ household }).is({ person });
const categoryExists = (household: symbol, category: symbol) => HouseholdManaging._categories({ household }).is({ category });
const missingHousehold = (household: symbol) =>
  where(no(householdExists(household))).then(respond({ error: "NOT_FOUND" })).named("missingHousehold");
const accessDenied = (household: symbol, allowed: ReturnType<typeof CanManageHousehold>) =>
  where(householdExists(household), no(allowed)).then(respond({ error: "ACCESS_DENIED" })).named("accessDenied");

const CreateHousehold = signedIn("create", ["name"], ({ session, requester, name, household }) =>
  receive({ session, name }).then(Sessioning.use({ session }).responds({ subject: requester }))
    .then(HouseholdManaging.create({ name, overseer: requester }).responds({ household }))
    .then(respond({ household })),
);

const AddResident = signedIn("residents/add", ["household", "username"], ({ session, requester, household, username, person, residency }) => {
  const allowed = CanManageHousehold({ requester, household });
  const registered = Registering._byUsername({ username });
  return receive({ session, household, username }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household),
    accessDenied(household, allowed),
    where(allowed, no(registered)).then(respond({ error: "NOT_FOUND" })).named("missingPerson"),
    where(allowed, registered.is({ user: person })).then(HouseholdManaging.addResident({ household, person }).responds({ residency }))
      .then(respond({ residency })).named("added"),
  );
});

const RemoveResident = signedIn("residents/remove", ["household", "person"], ({ session, requester, household, person, residency }) => {
  const allowed = CanRemoveResident({ requester, household, person });
  const resident = residentExists(household, person);
  return receive({ session, household, person }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household),
    accessDenied(household, allowed),
    where(allowed, no(resident)).then(respond({ error: "NOT_FOUND" })).named("missingResident"),
    where(allowed, resident).then(HouseholdManaging.removeResident({ household, person }).responds({ residency, household, person }))
      .then(respond({ residency, household, person })).named("removed"),
  );
});

const RenameHousehold = signedIn("rename", ["household", "name"], ({ session, requester, household, name }) => {
  const allowed = CanManageHousehold({ requester, household });
  return receive({ session, household, name }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household),
    accessDenied(household, allowed),
    where(allowed).then(HouseholdManaging.rename({ household, name }).responds({ household }))
      .then(respond({ household })).named("renamed"),
  );
});

const SetOverseer = signedIn("overseer", ["household", "person"], ({ session, requester, household, person }) => {
  const allowed = CanManageHousehold({ requester, household });
  const resident = residentExists(household, person);
  return receive({ session, household, person }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household),
    accessDenied(household, allowed),
    where(allowed, no(resident)).then(respond({ error: "NOT_FOUND" })).named("missingResident"),
    where(allowed, resident).then(HouseholdManaging.setOverseer({ household, person }).responds({ household }))
      .then(respond({ household })).named("transferred"),
  );
});

const AddCategory = signedIn("categories/add", ["household", "name"], ({ session, requester, household, name, category }) => {
  const allowed = CanManageHousehold({ requester, household });
  return receive({ session, household, name }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household),
    accessDenied(household, allowed),
    where(allowed).then(HouseholdManaging.addCategory({ household, name }).responds({ category }))
      .then(respond({ category })).named("added"),
  );
});

const RenameCategory = signedIn("categories/rename", ["household", "category", "name"], ({ session, requester, household, category, name }) => {
  const allowed = CanManageHousehold({ requester, household });
  const exists = categoryExists(household, category);
  return receive({ session, household, category, name }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household),
    accessDenied(household, allowed),
    where(allowed, no(exists)).then(respond({ error: "NOT_FOUND" })).named("missingCategory"),
    where(allowed, exists).then(HouseholdManaging.renameCategory({ household, category, name }).responds({ category }))
      .then(respond({ category })).named("renamed"),
  );
});

const RemoveCategory = signedIn("categories/remove", ["household", "category"], ({ session, requester, household, category }) => {
  const allowed = CanManageHousehold({ requester, household });
  const exists = categoryExists(household, category);
  const chores = ChoreCataloguing._choresByCategory({ group: household, category, sortByDifficulty: false }).is({});
  const tasks = TaskScheduling._tasks({ group: household }).is({ category });
  return receive({ session, household, category }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household),
    accessDenied(household, allowed),
    where(allowed, no(exists)).then(respond({ error: "NOT_FOUND" })).named("missingCategory"),
    where(allowed, exists, chores).then(respond({ error: "CATEGORY_IN_USE" })).named("hasChores"),
    where(allowed, exists, no(chores), tasks).then(respond({ error: "CATEGORY_IN_USE" })).named("hasTasks"),
    where(allowed, exists, no(chores), no(tasks))
      .then(HouseholdManaging.removeCategory({ household, category }).responds({ category }))
      .then(respond({ category })).named("removed"),
  );
});

const SetPreference = signedIn("preferences/set", ["household", "person", "chore", "preferenceLevel"], (
  { session, requester, household, person, chore, preferenceLevel },
) => {
  const allowed = CanEditPreference({ requester, household, person });
  const resident = residentExists(household, person);
  const exists = choreExists(household, chore);
  return receive({ session, household, person, chore, preferenceLevel })
    .then(Sessioning.use({ session }).responds({ subject: requester })).then(
      missingHousehold(household),
      where(householdExists(household), no(resident), CanReadHousehold({ requester, household }))
        .then(respond({ error: "NOT_FOUND" })).named("missingResident"),
      where(householdExists(household), no(CanReadHousehold({ requester, household })))
        .then(respond({ error: "ACCESS_DENIED" })).named("notMember"),
      where(resident, CanReadHousehold({ requester, household }), no(allowed))
        .then(respond({ error: "ACCESS_DENIED" })).named("accessDenied"),
      where(allowed, no(exists)).then(respond({ error: "NOT_FOUND" })).named("missingChore"),
      where(allowed, exists).then(ChorePreferring.set({ group: household, person, item: chore, preferenceLevel }).responds({ item: chore }))
        .then(respond({ chore })).named("edited"),
    );
});

const RemoveChore = signedIn("chores/remove", ["household", "chore"], ({ session, requester, household, chore, deactivated }) => {
  const allowed = CanManageHousehold({ requester, household });
  const exists = choreExists(household, chore);
  return receive({ session, household, chore }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household),
    accessDenied(household, allowed),
    where(allowed, no(exists)).then(respond({ error: "NOT_FOUND" })).named("missingChore"),
    where(allowed, exists).then(ChoreCataloguing.remove({ group: household, chore }).responds({ chore }))
      .then(TaskScheduling.deactivateTaskSeriesForItem({ group: household, item: chore }).responds({ deactivated }))
      .then(respond({ chore })).named("removed"),
  );
});

const GetChores = signedIn("chores", ["household"], ({ session, requester, household }) => {
  const allowed = CanReadHousehold({ requester, household });
  return receive({ session, household }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household), accessDenied(household, allowed),
    where(allowed).then(respond({ chores: HouseholdChores({ household }) })).named("chores"),
  );
});

const CreateChore = choreRoute("create", {
  name: choreName, category: choreText, difficulty: choreDifficulty,
  description: choreText, requirements: choreStrings, references: choreStrings,
}, ({ session, requester, household, name, category, difficulty, description, requirements, references, chore }) => {
  const allowed = CanManageHousehold({ requester, household });
  const categoryFound = categoryExists(household, category);
  return receive({ session, household, name, category, difficulty, description, requirements, references })
    .then(Sessioning.use({ session }).responds({ subject: requester })).then(
      missingHousehold(household), accessDenied(household, allowed),
      where(allowed, no(categoryFound)).then(respond({ error: "NOT_FOUND" })).named("missingCategory"),
      where(allowed, categoryFound).then(ChoreCataloguing.create({
        group: household, name, category, difficulty, description, requirements, references,
      }).responds({ chore })).then(respond({ chore })).named("created"),
    );
});

const UpdateChore = choreRoute("update", {
  chore: choreText, name: choreName, category: choreText, difficulty: choreDifficulty,
  description: choreText, requirements: choreStrings, references: choreStrings,
}, ({ session, requester, household, chore, name, category, difficulty, description, requirements, references }) => {
  const allowed = CanManageHousehold({ requester, household });
  const owns = choreExists(household, chore);
  const categoryFound = categoryExists(household, category);
  return receive({ session, household, chore, name, category, difficulty, description, requirements, references })
    .then(Sessioning.use({ session }).responds({ subject: requester })).then(
      missingHousehold(household), accessDenied(household, allowed),
      where(allowed, no(owns)).then(respond({ error: "NOT_FOUND" })).named("missingChore"),
      where(allowed, owns, no(categoryFound)).then(respond({ error: "NOT_FOUND" })).named("missingCategory"),
      where(allowed, owns, categoryFound)
        .then(ChoreCataloguing.updateDetails({ chore, group: household, newName: name, newCategory: category, newDescription: description }))
        .then(ChoreCataloguing.updateDifficulty({ chore, group: household, difficulty }))
        .then(ChoreCataloguing.updateRequirements({ chore, group: household, requirements }))
        .then(ChoreCataloguing.updateReferencePhotos({ chore, group: household, references }))
        .then(respond({ chore })).named("updated"),
    );
});

const ClearFormerResidentPreferences = reaction(({ household, person }) =>
  when(HouseholdManaging.removeResident({}).responds({ household, person }))
    .where(no(residentExists(household, person)))
    .then(ChorePreferring.clearPerson({ group: household, person })),
);

const ClearRemovedChorePreferences = reaction(({ household, chore }) =>
  when(ChoreCataloguing.remove({}).responds({ group: household, chore }))
    .then(ChorePreferring.clearItem({ group: household, item: chore })),
);

const ClearRemovedHouseholdPreferences = reaction(({ household }) =>
  when(HouseholdManaging.remove({}).responds({ household }))
    .then(ChorePreferring.clearGroup({ group: household })),
);

const PreferenceTargetExists = view(
  "(person) and (chore) still belong to (household)",
  ({ household, person, chore }) => where(
    // The pre-write reads can still be memoized when another process removes the target.
    HouseholdManaging._isResident({ household, person }).is({ resident: true }),
    ChoreCataloguing._owns({ group: household, chore }).is({ owns: true }),
  ),
).holds();

const ClearOrphanPreference = reaction(({ household, person, chore }) =>
  when(ChorePreferring.set({ group: household, person, item: chore }).responds({ item: chore }))
    .where(no(PreferenceTargetExists({ household, person, chore })))
    .then(ChorePreferring.clear({ group: household, person, item: chore })),
);

const MyHouseholds = signedIn("mine", [], ({ session, requester }) =>
  receive({ session }).then(Sessioning.use({ session }).responds({ subject: requester }))
    .then(respond({
      households: PersonHouseholds({ person: requester }),
    })),
);

const GetHousehold = signedIn("get", ["household"], ({ session, requester, household }) => {
  const allowed = CanReadHousehold({ requester, household });
  return receive({ session, household }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household),
    accessDenied(household, allowed),
    where(allowed).then(respond({ household: HouseholdDetails({ household }) })).named("details"),
  );
});

const GetResidents = signedIn("residents", ["household"], ({ session, requester, household }) => {
  const allowed = CanReadHousehold({ requester, household });
  return receive({ session, household }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household),
    accessDenied(household, allowed),
    where(allowed).then(respond({
      residents: HouseholdResidents({ household }),
    })).named("residents"),
  );
});

const GetCategories = signedIn("categories", ["household"], ({ session, requester, household }) => {
  const allowed = CanReadHousehold({ requester, household });
  return receive({ session, household }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household),
    accessDenied(household, allowed),
    where(allowed).then(respond({
      categories: HouseholdCategories({ household }),
    })).named("categories"),
  );
});

const GetPreferences = signedIn("preferences", ["household", "person"], ({
  session, requester, household, person,
}) => {
  const allowed = CanReadPreferences({ requester, household, person });
  const resident = residentExists(household, person);
  return receive({ session, household, person }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household),
    accessDenied(household, allowed),
    where(allowed, no(resident)).then(respond({ error: "NOT_FOUND" })).named("missingResident"),
    where(allowed, resident).then(respond({
      preferences: ResidentPreferences({ household, person }),
    })).named("preferences"),
  );
});

const RemoveHousehold = signedIn("remove", ["household"], ({ session, requester, household }) => {
  const allowed = CanManageHousehold({ requester, household });
  const chores = ChoreCataloguing._chores({ group: household, sortByDifficulty: false }).is({});
  const tasks = TaskScheduling._tasks({ group: household }).is({});
  const availability = TaskScheduling._hasAvailability({ group: household }).is({ available: true });
  const trackedAvailability = AvailabilityTracking._hasAvailability({ group: household }).is({ available: true });
  return receive({ session, household }).then(Sessioning.use({ session }).responds({ subject: requester })).then(
    missingHousehold(household),
    accessDenied(household, allowed),
    where(allowed, chores).then(respond({ error: "HOUSEHOLD_IN_USE" })).named("hasChores"),
    where(allowed, no(chores), tasks).then(respond({ error: "HOUSEHOLD_IN_USE" })).named("hasTasks"),
    where(allowed, no(chores), no(tasks), availability).then(respond({ error: "HOUSEHOLD_IN_USE" })).named("hasAvailability"),
    where(allowed, no(chores), no(tasks), no(availability), trackedAvailability).then(respond({ error: "HOUSEHOLD_IN_USE" })).named("hasTrackedAvailability"),
    where(allowed, no(chores), no(tasks), no(availability), no(trackedAvailability))
      .then(HouseholdManaging.remove({ household }).responds({ household }))
      .then(respond({ household })).named("removed"),
  );
});

export const householdHttpErrors = {
  UNAUTHENTICATED: "UNAUTHORIZED",
  ACCESS_DENIED: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  HOUSEHOLD_NOT_FOUND: "NOT_FOUND",
  HOUSEHOLD_RESIDENT_NOT_FOUND: "NOT_FOUND",
  CATEGORY_NOT_FOUND: "NOT_FOUND",
  CHORE_DOESNT_EXIST: "NOT_FOUND",
  HOUSEHOLD_NAME_INVALID: "INVALID_REQUEST",
  HOUSEHOLD_RESIDENT_CONFLICT: "CONFLICT",
  HOUSEHOLD_OVERSEER_CONFLICT: "CONFLICT",
  CATEGORY_NAME_INVALID: "INVALID_REQUEST",
  CATEGORY_NAME_CONFLICT: "CONFLICT",
  PREFERENCE_LEVEL_INVALID: "INVALID_REQUEST",
  CATEGORY_IN_USE: "CONFLICT",
  CHORE_NAME_INVALID: "INVALID_REQUEST",
  CHORE_NAME_CONFLICT: "CONFLICT",
  CHORE_DIFFICULTY_INVALID: "INVALID_REQUEST",
  HOUSEHOLD_IN_USE: "CONFLICT",
} as const;

export const composition = {
  CanManageHousehold, CanReadHousehold, CanRemoveResident, CanEditPreference, CanReadPreferences, PreferenceTargetExists, HouseholdDetails,
  PersonHouseholds, HouseholdResidents, HouseholdCategories, HouseholdChores, ResidentPreferences,
  CreateHousehold, AddResident, RemoveResident, RenameHousehold, SetOverseer, AddCategory, RenameCategory,
  ClearFormerResidentPreferences, ClearRemovedChorePreferences, ClearRemovedHouseholdPreferences, ClearOrphanPreference,
  RemoveCategory, RemoveChore, GetChores, CreateChore, UpdateChore, SetPreference, MyHouseholds, GetHousehold, GetResidents, GetCategories, GetPreferences, RemoveHousehold,
};
