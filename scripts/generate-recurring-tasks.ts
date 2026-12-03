import { getDb } from "../src/db.ts";
import { TaskSchedulingConcept } from "../src/concepts/TaskScheduling/TaskScheduling.ts";

function option(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index < 0 ? undefined : process.argv[index + 1];
}

function instant(value: string | undefined, fallback: Date): Date {
  if (!value) return fallback;
  const parsed = new Date(value);
  if (!Number.isFinite(+parsed)) throw new Error(`Invalid ${value} date.`);
  return parsed;
}

const now = new Date();
const from = instant(option("--from"), now);
const until = instant(option("--until"), new Date(+now + 28 * 24 * 60 * 60 * 1000));
if (from >= until) throw new Error("The generation window must end after it starts.");

const scheduling = new TaskSchedulingConcept(getDb);
const groups = new Set((await scheduling._allTaskSeries()).map(({ group }) => group));
const summary = { groups: groups.size, created: 0, existing: 0, skipped: 0, failed: 0 };

for (const group of groups) {
  try {
    const result = await scheduling.generateTaskOccurrences({ group, from, until });
    summary.created += result.created.length;
    summary.existing += result.existing.length;
    summary.skipped += result.skipped.length;
  } catch (error) {
    summary.failed++;
    console.error(`Recurring task generation failed for household ${group}:`, error);
  }
}

console.log(JSON.stringify(summary));
if (summary.failed) process.exitCode = 1;
