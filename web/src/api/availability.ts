import { api } from "./client.ts";
import type { ShiftHappensWireHttp } from "../../../generated/wire.ts";

export type AvailabilityWindow = ShiftHappensWireHttp["/assignments/availability/window"]["output"];
export type AvailabilityRuleInput = {
  household: string;
  person: string;
  kind: "AVAILABLE" | "UNAVAILABLE";
  recurrence: "ONCE" | "WEEKLY";
  firstDate: string;
  throughDate?: string;
  startTime: string;
  endTime: string;
  endDayOffset: 0 | 1;
  timeZone: string;
};

export async function readAvailabilityWindow(household: string, person: string, from: Date, until: Date) {
  const result = await api.assignments.availability.window({
    household,
    person,
    from: from.toISOString(),
    until: until.toISOString(),
  });
  if ("error" in result) throw new Error(result.error);
  return result;
}

export async function readEffectiveAvailability(household: string, person: string, from: Date, until: Date) {
  const result = await api.assignments.availability.effective({
    household,
    person,
    from: from.toISOString(),
    until: until.toISOString(),
  });
  if ("error" in result) throw new Error(result.error);
  return result.intervals.map(({ interval }) => interval);
}

export async function createAvailabilityRule(input: AvailabilityRuleInput) {
  const result = await api.assignments.availability.rules.add(input);
  if ("error" in result) throw new Error(result.error);
  return result;
}

export async function updateAvailabilityRule(input: AvailabilityRuleInput & { rule: string }) {
  const result = await api.assignments.availability.rules.update(input);
  if ("error" in result) throw new Error(result.error);
  return result;
}

export async function removeAvailabilityRule(household: string, person: string, rule: string) {
  const result = await api.assignments.availability.rules.remove({ household, person, rule });
  if ("error" in result) throw new Error(result.error);
  return result;
}

export async function updateAvailabilityOccurrence(input: {
  household: string;
  person: string;
  rule: string;
  date: string;
  kind?: "AVAILABLE" | "UNAVAILABLE";
  startTime?: string;
  endTime?: string;
  endDayOffset?: 0 | 1;
}) {
  const result = await api.assignments.availability.occurrence({ ...input, removed: false });
  if ("error" in result) throw new Error(result.error);
  return result;
}

export async function removeAvailabilityOccurrence(household: string, person: string, rule: string, date: string) {
  const result = await api.assignments.availability.occurrence({ household, person, rule, date, removed: true });
  if ("error" in result) throw new Error(result.error);
  return result;
}
