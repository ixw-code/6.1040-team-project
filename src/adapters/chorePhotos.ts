// Serve chore reference photos to signed-in members of the chore's household.
// Check that the chore references the requested photo before returning it.
import type { assembleApplication } from "../assembly.ts";
import { allowsAppOrigin, signedInPerson } from "../http.ts";
import { photoResponse, type PhotoStore } from "./photos.ts";

type Concepts = Pick<
  ReturnType<typeof assembleApplication>["concepts"],
  "Sessioning" | "HouseholdManaging" | "ChoreCataloguing"
>;

export function createChorePhotoHandler(
  { Sessioning, HouseholdManaging, ChoreCataloguing }: Concepts,
  photos: PhotoStore,
) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== "GET")
      return Response.json({ error: "METHOD_NOT_ALLOWED" }, { status: 405 });
    if (!allowsAppOrigin(request))
      return Response.json({ error: "FORBIDDEN" }, { status: 403 });
    const person = await signedInPerson(request, Sessioning);
    if (!person)
      return Response.json({ error: "UNAUTHORIZED" }, { status: 401 });
    const url = new URL(request.url);
    const { household, chore, photo } = Object.fromEntries(
      ["household", "chore", "photo"].map((key) => [key, url.searchParams.get(key)]),
    );
    if (!household || !chore || !photo)
      return Response.json({ error: "INVALID_REQUEST" }, { status: 400 });
    const resident = await HouseholdManaging._allResidents({ household, people: [person] });
    if (!resident.all)
      return Response.json({ error: "FORBIDDEN" }, { status: 403 });
    const [details] = await ChoreCataloguing._get({ chore });
    if (details?.group !== household || !details.references.includes(photo))
      return Response.json({ error: "NOT_FOUND" }, { status: 404 });
    const stored = await photos.readReference(photo);
    return stored ?
      photoResponse(stored) :
      Response.json(
        { error: "NOT_FOUND" },
        { status: 404 }
      );
  };
}
