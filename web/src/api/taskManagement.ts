import type { ShiftHappensWireHttp } from "../../../generated/wire.ts";
import { api } from "./client.ts";
import type { TaskTiming } from "../views/tasks/taskTiming.ts";
import { readEffectiveAvailability } from "./availability.ts";

type CreateInput = { household: string; chore: string } & TaskTiming;
export type ScheduledTask = ShiftHappensWireHttp["/assignments/schedule"]["output"]["tasks"][number];
type GeneratedSeriesInput = ShiftHappensWireHttp["/assignments/tasks/series/add"]["input"];
type GeneratedSeriesUpdateInput = ShiftHappensWireHttp["/assignments/tasks/series/update"]["input"];
export type TaskSeriesInput = Omit<GeneratedSeriesInput, "interval" | "deadline" | "defaultAssignee"> & {
  interval: GeneratedSeriesInput["interval"] | null;
  deadline: GeneratedSeriesInput["deadline"] | null;
  defaultAssignee: GeneratedSeriesInput["defaultAssignee"] | null;
};
export type TaskSeriesUpdateInput = Omit<GeneratedSeriesUpdateInput, "interval" | "deadline" | "defaultAssignee"> & {
  interval: GeneratedSeriesUpdateInput["interval"] | null;
  deadline: GeneratedSeriesUpdateInput["deadline"] | null;
  defaultAssignee: GeneratedSeriesUpdateInput["defaultAssignee"] | null;
};

async function assign(household: string, task: string, person: string) {
  const result = await api.assignments.set({
    household,
    entries: [person ? { task, assignee: person } : { task }],
  });
  if ("error" in result) throw new Error(result.error);
}

async function create(input: CreateInput) {
  const result = await api.assignments.tasks.create(input);
  if ("error" in result) throw new Error(result.error);
  return result;
}

export async function createScheduledTask(
  input: CreateInput,
  person: string,
  write = create,
  setAssignee = assign,
): Promise<{ task: string; assignmentError?: string }> {
  const { task } = await write(input);
  if (person) {
    try {
      await setAssignee(input.household, task, person);
    } catch (error) {
      return { task, assignmentError: error instanceof Error ? error.message : String(error) };
    }
  }
  return { task };
}

export const taskManagement = {
  assign,
  async availability(household: string, person: string, interval?: { start: string; end: string }) {
    if (interval) return readEffectiveAvailability(household, person, new Date(interval.start), new Date(interval.end));
    const result = await api.assignments.availability({ household, person });
    if ("error" in result) throw new Error(result.error);
    return result.availability.map(({ interval }) => interval);
  },
  async writeTiming(household: string, task: string, field: "interval" | "deadline", timing: TaskTiming) {
    const result =
      field === "interval"
        ? await api.assignments.tasks.interval({ household, task, interval: timing.interval })
        : await api.assignments.tasks.deadline({ household, task, deadline: timing.deadline });
    if ("error" in result) throw new Error(result.error);
  },
  async remove(household: string, task: string) {
    const result = await api.assignments.tasks.remove({ household, task });
    if ("error" in result) throw new Error(result.error);
  },
  async createSeries(input: TaskSeriesInput) {
    const result = await api.assignments.tasks.series.add(input as GeneratedSeriesInput);
    if ("error" in result) throw new Error(result.error);
    return result;
  },
  async updateSeries(input: TaskSeriesUpdateInput) {
    const result = await api.assignments.tasks.series.update(input as GeneratedSeriesUpdateInput);
    if ("error" in result) throw new Error(result.error);
    return result;
  },
  async stopSeries(household: string, rule: string) {
    const result = await api.assignments.tasks.series.remove({ household, rule });
    if ("error" in result) throw new Error(result.error);
    return result;
  },
  async deleteSeriesOccurrences(household: string, rule: string, scope: "FOLLOWING" | "ALL", date?: string) {
    const result = await api.assignments.tasks.series["delete-occurrences"]({ household, rule, scope, ...(date && { date }) });
    if ("error" in result) throw new Error(result.error);
    return result;
  },
};
