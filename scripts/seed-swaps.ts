// Development helper: gives a household chores, assigned tasks, and availability so swaps can be tried in the app.
// There is no chore-creation endpoint yet, so this writes through the concepts directly.
//
//   bun scripts/seed-swaps.ts <overseer username> [household name]
//
// Every resident gets availability for the next 8 days, and six evening tasks (one per day from tomorrow)
// are assigned to residents in turn. Running it again adds more tasks and availability.
import { ChoreCataloguingConcept } from "../src/concepts/ChoreCataloguing/ChoreCataloguing.ts";
import { HouseholdManagingConcept } from "../src/concepts/HouseholdManaging/HouseholdManaging.ts";
import { RegisteringConcept } from "../src/concepts/Registering/Registering.ts";
import { TaskSchedulingConcept } from "../src/concepts/TaskScheduling/TaskScheduling.ts";
import { getDb } from "../src/db.ts";

const [username, householdName] = process.argv.slice(2);
if (!username) {
  console.error("Usage: bun scripts/seed-swaps.ts <overseer username> [household name]");
  process.exit(1);
}

const households = new HouseholdManagingConcept(getDb);
const catalogue = new ChoreCataloguingConcept(getDb);
const scheduling = new TaskSchedulingConcept(getDb);

const [account] = await new RegisteringConcept(getDb)._byUsername({ username });
if (!account) throw new Error(`No user named "${username}".`);
const overseen = (await households._householdsByPerson({ person: account.user }))
  .filter((home) => home.overseer === account.user && (!householdName || home.name === householdName));
if (overseen.length !== 1) {
  const names = overseen.map((home) => `"${home.name}"`).join(", ");
  throw new Error(overseen.length === 0
    ? `${username} doesn't oversee ${householdName ? `a household named "${householdName}"` : "any household"}.`
    : `${username} oversees several households (${names}). Add the household name as a second argument.`);
}
const { household, name } = overseen[0]!;

const residents = (await households._residents({ household })).map(({ person }) => person);
const category = (await households._categories({ household }))[0]?.category
  ?? (await households.addCategory({ household, name: "General" })).category;

const existing = await catalogue._chores({ group: household, sortByDifficulty: false });
const chores = [];
for (const [choreName, difficulty] of [["Dishes", 3], ["Trash", 2], ["Vacuum", 4]] as const) {
  const found = existing.find((chore) => chore.name === choreName);
  chores.push(found ?? { chore: (await catalogue.create({
    group: household, category, name: choreName, difficulty,
    description: `${choreName} for the whole house.`, requirements: [], references: [],
  })).chore, category, difficulty });
}

const today = new Date();
today.setHours(0, 0, 0, 0);
const day = (offset: number, hour: number) => new Date(today.getTime() + offset * 86_400_000 + hour * 3_600_000);
for (const person of residents) {
  await scheduling.addAvailability({ group: household, person, start: today, end: day(8, 0) });
}

const entries = [];
for (let offset = 1; offset <= 6; offset++) {
  const { chore, category: choreCategory, difficulty } = chores[(offset - 1) % chores.length]!;
  const { task } = await scheduling.add({
    group: household, item: chore, category: choreCategory, weight: difficulty, interval: { start: day(offset, 18), end: day(offset, 19) },
  });
  entries.push({ task, assignee: residents[(offset - 1) % residents.length]! });
}
await scheduling.setSchedule({ group: household, entries });

console.log(`Seeded "${name}": ${chores.length} chores, ${entries.length} assigned tasks, and availability for ${residents.length} residents.`);
if (residents.length < 2) console.log("Add a second resident before trying swaps: all tasks went to the only resident.");
process.exit(0);
