import { expect, test } from "bun:test";
import { assembleApplication } from "../../src/assembly.ts";
import { createChorePhotoHandler } from "../../src/adapters/chorePhotos.ts";
import { createPhotoStore } from "../../src/adapters/photos.ts";
import { useMongoTestDb } from "../helpers/mongo.ts";

const database = useMongoTestDb("chore_photos");

test("catalog photo reads require household membership and a chore reference", async () => {
  const application = assembleApplication(database);
  const { Registering, Sessioning, HouseholdManaging, ChoreCataloguing } = application.concepts;
  const owner = await Registering.register({ username: crypto.randomUUID().slice(0, 12) });
  const outsider = await Registering.register({ username: crypto.randomUUID().slice(0, 12) });
  if ("error" in owner || "error" in outsider) throw new Error("Registration failed");
  const home = await HouseholdManaging.create({ name: "Photos", overseer: owner.user });
  if ("error" in home) throw new Error("Household creation failed");
  const category = await HouseholdManaging.addCategory({ household: home.household, name: "Kitchen" });
  if ("error" in category) throw new Error("Category creation failed");
  const store = createPhotoStore(database());
  const photo = await store.save(owner.user, "image/png", Buffer.from([137, 80, 78, 71]));
  const other = await store.save(owner.user, "image/png", Buffer.from([137, 80, 78, 71]));
  const chore = await ChoreCataloguing.create({ group: home.household, category: category.category, name: "Dishes",
    description: "", difficulty: 2, requirements: [], references: [photo] });
  if ("error" in chore) throw new Error("Chore creation failed");
  const ownerSession = await Sessioning.start({ subject: owner.user });
  const outsiderSession = await Sessioning.start({ subject: outsider.user });
  if ("error" in ownerSession || "error" in outsiderSession) throw new Error("Session creation failed");
  const handler = createChorePhotoHandler(application.concepts, store);
  const request = (id: string, session?: string) => handler(new Request(
    `http://localhost/api/catalog-photo?${new URLSearchParams({ household: home.household, chore: chore.chore, photo: id })}`,
    { headers: session ? { Cookie: `__Host-session=${session}` } : {} },
  ));
  expect((await request(photo)).status).toBe(401);
  expect((await request(photo, outsiderSession.session)).status).toBe(403);
  expect((await request(other, ownerSession.session)).status).toBe(404);
  expect((await request(photo, ownerSession.session)).status).toBe(200);
});
