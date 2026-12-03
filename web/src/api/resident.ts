// Data adapters for resident screens.
import type {
  Attempt, AvailabilityBlock, Person, SwapOverview, SwapRequest, Task, TaskDetail, TaskStatus, TaskSummary,
} from "../types/resident.ts";
import { api } from "./client.ts";
import { useSession } from "../composables/useSession.ts";
import { colorFor } from "../components/resident/display.ts";
import { CompletionRequestError, completionRequest, readCompletion, submissionImage, taskBaselineImage, type ReviewStatus } from "./completion.ts";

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

export async function getAvailability(household: string, person: string): Promise<AvailabilityBlock[]> {
  const result = await api.assignments.availability({ household, person });
  if ("error" in result) throw new Error(result.error);
  return result.availability.map(({ availability, interval }) => ({
    id: availability, personId: person, ...interval,
  }));
}

export async function addAvailability(
  household: string,
  person: string,
  interval: Pick<AvailabilityBlock, "start" | "end">,
): Promise<AvailabilityBlock> {
  const result = await api.assignments.availability.add({ household, person, ...interval });
  if ("error" in result) throw new Error(result.error);
  return { id: result.availability, personId: person, ...interval };
}

export async function removeAvailability(household: string, person: string, availability: string) {
  const result = await api.assignments.availability.remove({ household, person, availability });
  if ("error" in result) throw new Error(result.error);
  return result.freed.length;
}

type SwapRow = Extract<Awaited<ReturnType<typeof api.assignments.swap.mine>>, { swaps: unknown }>["swaps"][number];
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
  const result = await api.assignments.swap.mine({ household: household.value });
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
  const result = await api.assignments.swap.propose({ household: household.value, offered: offeredTaskId, requested: wantedTaskId });
  if ("error" in result) {
    swapError(result.error, "Couldn't send: both residents must be available for the task they would receive, both tasks must be open, and the request must be new.");
  }
}

export async function respondToSwap(swapId: string, accept: boolean): Promise<void> {
  const { household } = useSession();
  const answer = accept ? api.assignments.swap.accept : api.assignments.swap.decline;
  const result = await answer({ household: household.value, offer: swapId });
  if ("error" in result) {
    swapError(result.error, accept
      ? "This swap can't go through anymore: a task changed hands, was finished, or one of you isn't available. You can decline it."
      : "This request was already answered or cancelled.");
  }
}

export async function cancelSwap(swapId: string): Promise<void> {
  const { household } = useSession();
  const result = await api.assignments.swap.withdraw({ household: household.value, offer: swapId });
  if ("error" in result) swapError(result.error, "This request was already answered.");
}
