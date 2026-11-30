import type { Db } from "mongodb";

export class PreferenceLevelInvalid extends Error {}

type GroupRef = { group: string };
type PersonRef = { person: string };
type ItemRef = { item: string };
type PreferenceKey = GroupRef & PersonRef & ItemRef;
type PreferenceLevel = "PREFER" | "NEUTRAL" | "AVOID";
type Preference = PreferenceKey & { preferenceLevel: Exclude<PreferenceLevel, "NEUTRAL"> };

type SavedChoice = Pick<Preference, "person" | "item" | "preferenceLevel">;

export class ChorePreferringConcept {
  private keyIndex: Promise<string> | undefined;

  constructor(private readonly getDb: () => Db) {}

  #preferences() {
    return this.getDb().collection<Preference>("chore_preferring_preferences");
  }

  #ensureKeyIndex() {
    this.keyIndex ??= this.#preferences().createIndex({ group: 1, person: 1, item: 1 }, { unique: true })
      .catch((error: unknown) => {
        this.keyIndex = undefined;
        throw error;
      });
    return this.keyIndex;
  }

  async set({ group, person, item, preferenceLevel }: PreferenceKey & { preferenceLevel: PreferenceLevel }): Promise<ItemRef> {
    const key = { group, person, item };
    if (preferenceLevel === "NEUTRAL") return this.clear(key);
    if (preferenceLevel !== "PREFER" && preferenceLevel !== "AVOID") {
      throw new PreferenceLevelInvalid("Preference level must be PREFER, NEUTRAL, or AVOID.");
    }
    await this.#ensureKeyIndex();
    await this.#preferences().updateOne(key, { $set: { preferenceLevel } }, { upsert: true });
    return { item };
  }

  async clear({ group, person, item }: PreferenceKey): Promise<ItemRef> {
    await this.#preferences().deleteOne({ group, person, item });
    return { item };
  }

  async clearPerson({ group, person }: GroupRef & PersonRef): Promise<GroupRef & PersonRef> {
    await this.#preferences().deleteMany({ group, person });
    return { group, person };
  }

  async clearItem({ group, item }: GroupRef & ItemRef): Promise<GroupRef & ItemRef> {
    await this.#preferences().deleteMany({ group, item });
    return { group, item };
  }

  async clearGroup({ group }: GroupRef): Promise<GroupRef> {
    await this.#preferences().deleteMany({ group });
    return { group };
  }

  async _get({ group, person, item }: PreferenceKey): Promise<{ preferenceLevel: PreferenceLevel }> {
    const preference = await this.#preferences().findOne({ group, person, item });
    return { preferenceLevel: preference?.preferenceLevel ?? "NEUTRAL" };
  }

  async _preferences({ group }: GroupRef): Promise<SavedChoice[]> {
    const rows = await this.#preferences().find({ group }).sort({ person: 1, item: 1 }).toArray();
    return rows.map(({ person, item, preferenceLevel }) => ({ person, item, preferenceLevel }));
  }

  async _savedChoices({ group }: GroupRef): Promise<{ choices: SavedChoice[] }> {
    return { choices: await this._preferences({ group }) };
  }
}
