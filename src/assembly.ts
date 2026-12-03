import { composition as CompletionChecking } from "./compositions/CompletionChecking.ts";
import { createPhotoStore } from "./adapters/photos.ts";
import { assemble } from "@mit-sdg/sync-engine/assembly";
import { applicationConceptSet } from "./concepts.ts";
import { PhotoCheckingConcept } from "./concepts/PhotoChecking/PhotoChecking.ts";
import { RankingConcept } from "./concepts/Ranking/Ranking.ts";
import { getDb } from "./db.ts";
import { RegisteringConcept } from "./concepts/Registering/Registering.ts";
import { Authenticating } from "./concepts/Authenticating/registry.ts";
import { Sessioning } from "./concepts/Sessioning/registry.ts";
import { composition as ChoreAssignments } from "./compositions/ChoreAssignments.ts";
import { composition as Users } from "./compositions/Users.ts";
import { composition as TaskSwapping } from "./compositions/TaskSwapping.ts";

import { composition as HouseholdManagement } from "./compositions/HouseholdManagement.ts";
import { HouseholdManagingConcept } from "./concepts/HouseholdManaging/HouseholdManaging.ts";
import { ChoreCataloguingConcept } from "./concepts/ChoreCataloguing/ChoreCataloguing.ts";
import { ChorePreferringConcept } from "./concepts/ChorePreferring/ChorePreferring.ts";
import { TaskSchedulingConcept } from "./concepts/TaskScheduling/TaskScheduling.ts";
import { AvailabilityTrackingConcept } from "./concepts/AvailabilityTracking/AvailabilityTracking.ts";
import { TradingConcept } from "./concepts/Trading/Trading.ts";

// Use the app database by default and let tests supply an isolated database.
export function assembleApplication(database = getDb) {
  return assemble({
    conceptSet: applicationConceptSet,
    composition: {
      Users,
      HouseholdManagement,
      ChoreAssignments,
      CompletionChecking,
      TaskSwapping,
    },
    instances: {
      HouseholdManaging: new HouseholdManagingConcept(database),
      ChoreCataloguing: new ChoreCataloguingConcept(database),
      TaskScheduling: new TaskSchedulingConcept(database),
      AvailabilityTracking: new AvailabilityTrackingConcept(database),
      ChorePreferring: new ChorePreferringConcept(database),
      Trading: new TradingConcept(database),
      Ranking: new RankingConcept(database),
      PhotoChecking: new PhotoCheckingConcept(database, (photo, person) => createPhotoStore(database()).owns(photo, person)),
      Registering: new RegisteringConcept(database),
      Authenticating: new Authenticating(database),
      Sessioning: new Sessioning(database),
    },
  });
}
