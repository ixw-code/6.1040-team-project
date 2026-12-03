import { registerConcept } from "@mit-sdg/sync-engine/assembly";
import spec from "@design/concepts/AvailabilityTracking.md" with { type: "text" };
import {
  AvailabilityNotFound,
  AvailabilityRuleInvalid,
  AvailabilityTrackingConcept,
} from "./AvailabilityTracking.ts";

export const availabilityTracking = registerConcept({
  class: AvailabilityTrackingConcept,
  spec,
  refusals: {
    AVAILABILITY_NOT_FOUND: AvailabilityNotFound,
    AVAILABILITY_RULE_INVALID: AvailabilityRuleInvalid,
  },
});
