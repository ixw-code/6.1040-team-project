export function assignmentDate({ value }: { value: string | null }): Date | undefined {
  return value === null ? undefined : new Date(value);
}

export function assignmentInterval({
  value,
}: { value: { start: string; end: string } | null }): { start: Date; end: Date } | undefined {
  return value === null ? undefined : { start: new Date(value.start), end: new Date(value.end) };
}

export function assignmentPeople({
  entries,
}: { entries: { task: string; assignee?: string }[] }): string[] {
  return [...new Set(entries.flatMap(({ assignee }) => assignee === undefined ? [] : [assignee]))];
}

export function matchesPersonalTask({
  person, assignee, completedBy, mode,
}: { person: string; assignee?: string; completedBy?: string; mode: string }): { matches: boolean } {
  return { matches: (mode !== "completed" && assignee === person) || (mode !== "assigned" && completedBy === person) };
}

type ChoreChoice = { person: string; item: string; preferenceLevel: "PREFER" | "AVOID" };

export function activeChorePreferences({ people, items, choices }: {
  people: { person: string }[];
  items: string[];
  choices: ChoreChoice[];
}): ChoreChoice[] {
  const residents = new Set(people.map(({ person }) => person));
  const chores = new Set(items);
  return choices.filter(({ person, item }) => residents.has(person) && chores.has(item));
}
