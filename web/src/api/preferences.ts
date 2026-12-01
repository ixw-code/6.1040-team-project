import { api } from "./client.ts";
import type { CatalogChore } from "./choreCatalog.ts";

export const preferenceLabels = { PREFER: "Prefer", NEUTRAL: "Neutral", AVOID: "Avoid" } as const;
export type PreferenceLevel = keyof typeof preferenceLabels;
type Choice = { chore: string; preferenceLevel: PreferenceLevel };

export function joinPreferences(chores: readonly Pick<CatalogChore, "chore" | "name">[], choices: readonly Choice[]) {
  const byChore = new Map(choices.map(({ chore, preferenceLevel }) => [chore, preferenceLevel]));
  return chores
    .map(({ chore, name }) => ({ chore, name, level: byChore.get(chore) ?? "NEUTRAL" }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function readPreferences(household: string, person: string): Promise<Choice[]> {
  const result = await api.households.preferences({ household, person });
  if ("error" in result) throw new Error(result.error);
  return result.preferences;
}

export async function setPreference(household: string, person: string, chore: string, preferenceLevel: PreferenceLevel) {
  const result = await api.households.preferences.set({ household, person, chore, preferenceLevel });
  if ("error" in result) throw new Error(result.error);
}
