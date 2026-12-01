// Data adapters for resident screens.
//
// Many functions below are placeholders that read and write the in-memory data in mockData.ts.
// Each one has a TODO(backend) naming the concept action/query it should call. When an endpoint lands:
//   1. run `bun run generate` so it appears on `api` (web/src/api/client.ts),
//   2. replace the function body with the real `api.<route>(...)` call,
//   3. map the wire output into the shapes in types/resident.ts, so the screens don't change.
// These changes are currently in-progress.
import * as mock from "./residentMockData.ts";
import type {
  Attempt, AvailabilityBlock, AvailabilityChange, Person, Preference, SwapOverview, SwapRequest, Task, TaskDetail, TaskStatus, TaskSummary,
} from "../types/resident.ts";
import { api } from "./client.ts";
import { useSession } from "../composables/useSession.ts";
import { colorFor } from "../components/resident/display.ts";
import { CompletionRequestError, completionRequest, readCompletion, submissionImage, taskBaselineImage, type ReviewStatus } from "./completion.ts";

const delay = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms));
const clone = <T>(value: T): T => structuredClone(value);

/** The residents of the selected household, with the signed-in user marked. */
export async function getPeople(): Promise<Person[]> {
  const { me, household } = useSession();
  const result = await api.households.residents({ household: household.value });
  if ("error" in result) throw new Error(result.error);

  return result.residents.map(({ person, username }) => ({
    id: person,
    name: username ?? "Unknown",
    color: colorFor(person),
    isMe: person === me.value?.user,
  }));
}

const attemptStatus = { PENDING: "pending", APPROVED: "approved", REJECTED: "rejected" } as const;
function uiStatus(completed: boolean, latest?: ReviewStatus): TaskStatus {
  if (completed || latest === "APPROVED") return "approved";
  if (latest === "PENDING") return "submitted";
  if (latest === "REJECTED") return "redo";
  return "todo";
}

/** The assigned task, its photo instructions, and the resident's recorded submissions. */
export async function getTask(taskId: string): Promise<TaskDetail | null> {
  const { household, me } = useSession();
  try {
    const { task, current, history } = await readCompletion(taskId);
    if (task.household !== household.value) return null;
    return {
      id: task.task,
      title: task.title,
      ownerId: task.assignee,
      due: task.dueAt,
      status: uiStatus(task.completed, current[0]?.status),
      instructions: task.photoInstructions,
      criteria: task.criteria,
      references: task.baseline && task.assignee === me.value?.user ? [taskBaselineImage(task.task)] : [],
      attempts: history.map((row): Attempt => ({
        id: row.submission,
        photoUrl: submissionImage(row.submission),
        submittedAt: row.submittedAt,
        status: attemptStatus[row.status],
        reviewedAt: row.reviewedAt ?? undefined,
        comment: row.feedback,
      })),
    };
  } catch (error) {
    if (error instanceof CompletionRequestError && error.status === 404) return null;
    throw error;
  }
}

/** The signed-in resident's tasks for the current week, for My Tasks. */
export async function getMyTasks(): Promise<Task[]> {
  const { household } = useSession();
  const now = new Date();
  const from = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const until = new Date(now.getTime() + 7 * 86_400_000).toISOString();

  const result = await api.assignments.mine({
    household: household.value,
    from,
    until,
    mode: "assigned",
  });
  if ("error" in result) throw new Error(result.error);

  return Promise.all(result.tasks.map(async (row) => {
    const completion = await readCompletion(row.task);
    const completed = row.status === "COMPLETED" || row.status === "COMPLETED_LATE";

    return {
      id: row.task,
      title: row.chore?.name ?? "Chore",
      ownerId: row.assignee ?? "",
      start: row.interval?.start ?? row.deadline ?? "",
      due: row.interval?.end ?? row.deadline ?? "",
      status: uiStatus(completed, completion.current[0]?.status),
      instructions: row.chore?.description ?? "",
      criteria: completion.task.criteria,
      references: [],
      attempts: [],
    };
  }));
}

/** Task details for the calendar's swap preview. */
export async function getSwapTask(taskId: string): Promise<Task | null> {
  const now = Date.now();
  const tasks = await getSchedule(new Date(now - 30 * DAY), new Date(now + 60 * DAY));
  return tasks.find((t) => t.id === taskId) ?? null;
}

export async function uploadPhoto(file: File): Promise<string> {
  try {
    const { photo } = await completionRequest<{ photo: string }>("/photos", file);
    return photo;
  } catch (error) {
    if (error instanceof CompletionRequestError) {
      if (error.status === 413) throw new Error("The photo is too large. Choose a smaller image.");
      if (error.status === 400 || error.status === 415) throw new Error("Choose a valid JPEG, PNG, or WebP photo.");
    }
    throw new Error("Couldn't upload the photo. Try again.");
  }
}

/** Attaches the uploaded photo to the real assignment through the sync-engine endpoint. */
export async function submitPhoto(task: string, photo: string): Promise<void> {
  const result = await api.completion.submit({ task, photo });
  if (!("error" in result)) return;
  switch (result.error) {
    case "UNAUTHORIZED":
      useSession().sessionEnded();
      throw new Error("Your session ended. Sign in to submit a photo.");
    case "NOT_FOUND":
      throw new Error("This task can no longer accept your photo. Return to the task for its latest status.");
    case "CONFLICT":
      throw new Error("This task already has a pending or approved photo. Return to the task to see it.");
    default:
      throw new Error("Couldn't submit the photo. Try again.");
  }
}

/** Everyone's tasks between two times, for the Calendar. */
export async function getSchedule(from: Date, until: Date): Promise<Task[]> {
  const { household } = useSession();
  const result = await api.assignments.schedule({ household: household.value, from: from.toISOString(), until: until.toISOString() });
  if ("error" in result) throw new Error(result.error);
  // The calendar shows who does what, so unassigned tasks are left off.
  return result.tasks.filter((row) => row.assignee).map((row) => ({
    id: row.task,
    title: row.chore?.name ?? "Chore",
    ownerId: row.assignee ?? "",
    start: row.interval?.start ?? row.deadline ?? "",
    due: row.interval?.end ?? row.deadline ?? "",
    status: uiStatus(row.status === "COMPLETED" || row.status === "COMPLETED_LATE"),
    instructions: row.chore?.description ?? "",
    criteria: "",
    references: [],
    attempts: [],
  }));
}

/** Everyone's free time between two times, for Availability. */
export async function getAvailability(from: Date, until: Date): Promise<AvailabilityBlock[]> {
  // TODO(backend): TaskScheduling._availability(group, person) for each resident.
  await delay();
  return clone(mock.availability.filter((a) => new Date(a.end) > from && new Date(a.start) < until));
}

function blocksFor(change: AvailabilityChange): { start: Date; end: Date }[] {
  const count = change.repeat === "daily" ? 7 : change.repeat === "weekly" ? 4 : 1;
  const step = change.repeat === "weekly" ? 7 : 1;
  return Array.from({ length: count }, (_, i) => {
    const start = new Date(`${change.date}T${change.from}`);
    const end = new Date(`${change.date}T${change.until}`);
    start.setDate(start.getDate() + i * step);
    end.setDate(end.getDate() + i * step);
    return { start, end };
  });
}

/** Adds free time for the signed-in resident (once, daily or weekly). */
export async function addAvailability(change: AvailabilityChange): Promise<void> {
  // TODO(backend): TaskScheduling.addAvailability(group, me, start, end). The concept has no repeat,
  // so either the sync expands daily/weekly into blocks (as done here for the next 7 days / 4 weeks) or
  // the concept gains an interval. Decide with Ada.
  await delay();
  for (const { start, end } of blocksFor(change)) {
    mock.availability.push({ id: `av-${Date.now()}-${start.getTime()}`, personId: mock.ME, start: start.toISOString(), end: end.toISOString() });
  }
}

/** Removes free time. Removal wins over everything, including repeating availability. */
export async function removeAvailability(change: AvailabilityChange): Promise<void> {
  // TODO(backend): TaskScheduling.removeAvailability(availability). The concept removes whole blocks;
  // removing part of a block (and "removal takes precedence") needs a split/trim in the sync. Here
  // overlapping blocks are trimmed.
  await delay();
  for (const { start, end } of blocksFor(change)) {
    const next: AvailabilityBlock[] = [];
    for (const block of mock.availability) {
      const s = new Date(block.start), e = new Date(block.end);
      if (block.personId !== mock.ME || e <= start || s >= end) { next.push(block); continue; }
      if (s < start) next.push({ ...block, id: block.id + "-a", end: start.toISOString() });
      if (e > end) next.push({ ...block, id: block.id + "-b", start: end.toISOString() });
    }
    mock.availability.splice(0, mock.availability.length, ...next);
  }
}

/** Chores with the resident's 1–10 rating (or null) and the household average. */
export async function getPreferences(): Promise<Preference[]> {
  // The sample screen uses numeric ratings and averages. The backend exposes per-chore levels.
  await delay();
  return clone(mock.preferences);
}

export async function setPreference(choreId: string, rating: number | null): Promise<void> {
  // The sample screen uses null to clear a rating. The preference endpoint uses NEUTRAL.
  await delay();
  const pref = mock.preferences.find((p) => p.choreId === choreId);
  if (pref) pref.rating = rating;
}

const DAY = 86_400_000;

type SwapRow = Extract<Awaited<ReturnType<typeof api.swaps.mine>>, { swaps: unknown }>["swaps"][number];
const swapState = { PENDING: "pending", ACCEPTED: "accepted", DECLINED: "declined", WITHDRAWN: "cancelled" } as const;

function swapCard(card: SwapRow["offered"], ownerId: string): TaskSummary {
  return {
    id: card.task ?? "",
    title: card.name ?? "Removed task",
    due: card.interval?.end ?? card.deadline ?? "",
    status: uiStatus(card.status === "COMPLETED" || card.status === "COMPLETED_LATE"),
    ownerId,
  };
}

function swapRequest(row: SwapRow): SwapRequest {
  return {
    id: row.offer,
    fromId: row.proposer,
    toId: row.recipient,
    offered: swapCard(row.offered, row.proposer),
    wanted: swapCard(row.requested, row.recipient),
    state: swapState[row.status],
    createdAt: row.createdAt,
    resolvedAt: row.resolvedAt ?? undefined,
  };
}

function swapError(error: string, conflict: string): never {
  if (error === "UNAUTHORIZED") {
    useSession().sessionEnded();
    throw new Error("Your session ended. Sign in again.");
  }
  if (error === "CONFLICT") throw new Error(conflict);
  if (error === "NOT_FOUND") throw new Error("That swap or task no longer exists.");
  throw new Error("Something went wrong. Try again.");
}

/** Pending requests to and from the resident, plus resolved ones. */
export async function getSwaps(): Promise<SwapOverview> {
  const { household, me } = useSession();
  const result = await api.swaps.mine({ household: household.value });
  if ("error" in result) swapError(result.error, "Couldn't load swaps. Try again.");
  const mine = result.swaps.map(swapRequest);
  const byNewest = (a: SwapRequest, b: SwapRequest) => (b.resolvedAt ?? b.createdAt).localeCompare(a.resolvedAt ?? a.createdAt);
  return {
    incoming: mine.filter((s) => s.state === "pending" && s.toId === me.value?.user),
    outgoing: mine.filter((s) => s.state === "pending" && s.fromId === me.value?.user),
    history: mine.filter((s) => s.state !== "pending").sort(byNewest),
  };
}

/** Asks the owner of `wantedTaskId` to trade it for `offeredTaskId`. */
export async function requestSwap(wantedTaskId: string, offeredTaskId: string): Promise<void> {
  const { household } = useSession();
  const result = await api.swaps.propose({ household: household.value, offered: offeredTaskId, requested: wantedTaskId });
  if ("error" in result) {
    swapError(result.error, "Couldn't send: you each need to be available for the other's task, both tasks must still be open, and you can't send the same request twice.");
  }
}

export async function respondToSwap(swapId: string, accept: boolean): Promise<void> {
  const { household } = useSession();
  const answer = accept ? api.swaps.accept : api.swaps.decline;
  const result = await answer({ household: household.value, offer: swapId });
  if ("error" in result) {
    swapError(result.error, accept
      ? "This swap can't go through anymore: a task changed hands, was finished, or one of you isn't available. You can decline it."
      : "This request was already answered or cancelled.");
  }
}

export async function cancelSwap(swapId: string): Promise<void> {
  const { household } = useSession();
  const result = await api.swaps.withdraw({ household: household.value, offer: swapId });
  if ("error" in result) swapError(result.error, "This request was already answered.");
}
