import { api } from "./client.ts";
import { completionRequest } from "./completion.ts";

export type CatalogChore = {
  chore: string;
  name: string;
  category: string;
  difficulty: number;
  description: string;
  requirements: string[];
  references: string[];
};
export type Category = { category: string; name: string };
export type ChoreFields = Omit<CatalogChore, "chore">;

function unwrap<T extends object>(result: T | { error: string }): T {
  if ("error" in result) throw new Error(result.error);
  return result as T;
}

export const choreCatalog = {
  async list(household: string): Promise<CatalogChore[]> {
    const result = await api.households.chores({ household });
    if ("error" in result) throw new Error(result.error);
    return result.chores;
  },
  async categories(household: string): Promise<Category[]> {
    const result = await api.households.categories({ household });
    if ("error" in result) throw new Error(result.error);
    return result.categories;
  },
  async create(household: string, fields: ChoreFields) {
    return unwrap(await api.households.chores.create({ household, ...fields }));
  },
  async update(household: string, chore: string, fields: ChoreFields) {
    return unwrap(await api.households.chores.update({ household, chore, ...fields }));
  },
  async remove(household: string, chore: string) {
    return unwrap(await api.households.chores.remove({ household, chore }));
  },
  async addCategory(household: string, name: string) {
    return unwrap(await api.households.categories.add({ household, name }));
  },
  async renameCategory(household: string, category: string, name: string) {
    return unwrap(await api.households.categories.rename({ household, category, name }));
  },
  async removeCategory(household: string, category: string) {
    return unwrap(await api.households.categories.remove({ household, category }));
  },
  async upload(file: File) {
    return (await completionRequest<{ photo: string }>("/photos", file)).photo;
  },
  photoUrl(household: string, chore: string, photo: string) {
    const query = new URLSearchParams({ household, chore, photo });
    return `/api/catalog-photo?${query}`;
  },
};
