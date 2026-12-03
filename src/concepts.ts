import { conceptSet } from "@mit-sdg/sync-engine/assembly";
import { photoChecking } from "./concepts/PhotoChecking/registry.ts";
import { ranking } from "./concepts/Ranking/registry.ts";
import { registering } from "./concepts/Registering/registry.ts";
import { authenticating } from "./concepts/Authenticating/registry.ts";
import { sessioning } from "./concepts/Sessioning/registry.ts";
import { householdManaging } from "./concepts/HouseholdManaging/registry.ts";
import { choreCataloguing } from "./concepts/ChoreCataloguing/registry.ts";
import { chorePreferring } from "./concepts/ChorePreferring/registry.ts";
import { taskScheduling } from "./concepts/TaskScheduling/registry.ts";
import { availabilityTracking } from "./concepts/AvailabilityTracking/registry.ts";
import { trading } from "./concepts/Trading/registry.ts";

import {
    assignmentDate, assignmentInterval,
    assignmentPeople, matchesPersonalTask, activeChorePreferences,
} from "./helpers/assignments.ts";

import { evidenceInstructions } from "./helpers/evidenceInstructions.ts";
import { swapEntries } from "./helpers/swaps.ts";
import { availabilityComputations } from "./helpers/availability.ts";

export const applicationConceptSet = conceptSet({
    HouseholdManaging: householdManaging,
    ChoreCataloguing: choreCataloguing,
    TaskScheduling: taskScheduling,
    AvailabilityTracking: availabilityTracking,
    ChorePreferring: chorePreferring,
    Trading: trading,
    Ranking: ranking,
    PhotoChecking: photoChecking, 
    Registering: registering, 
    Authenticating: authenticating, 
    Sessioning: sessioning
}, {
    evidenceInstructions,
    assignmentDate, assignmentInterval,
    assignmentPeople, matchesPersonalTask, activeChorePreferences,
    swapEntries, ...availabilityComputations,
});
export const { concepts, computations } = applicationConceptSet;
