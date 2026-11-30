import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import spec from "@design/concepts/ChorePreferring.md" with { type: "text" };
import { ChorePreferringConcept, PreferenceLevelInvalid } from "./ChorePreferring.ts";

export const chorePreferring = registerConcept({
  class: ChorePreferringConcept,
  spec,
  refusals: {
    PREFERENCE_LEVEL_INVALID: PreferenceLevelInvalid,
  },
});
