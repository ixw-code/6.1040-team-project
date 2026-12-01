import { api } from "./client.ts";
import { completionRequest, readCompletion, type ReviewStatus } from "./completion.ts";
import type { ScheduledTask } from "./taskManagement.ts";

export async function readWeek(household: string, from: Date, until: Date) {
  const response = await api.assignments.schedule({
    household,
    from: from.toISOString(),
    until: until.toISOString(),
  });
  if ("error" in response) throw new Error(response.error);
  return response.tasks;
}

export async function readCalendarReviews(
  household: string,
  tasks: ScheduledTask[],
  person: string,
  oversees: boolean,
  noLongerCurrent: () => boolean,
  setStatus: (task: string, status: ReviewStatus) => void,
) {
  const pending = new Set<string>();
  if (oversees && tasks.some(({ assignee }) => assignee)) {
    try {
      const { queue } = await completionRequest<{ queue: { items: { task: string }[] } }>(
        "/completion/review-queue",
        { household },
      );
      for (const { task } of queue.items) pending.add(task);
    } catch {
      // The individual authorized reads can still provide review status.
    }
  }

  const candidates = tasks.filter(
    (task) =>
      task.assignee &&
      (oversees || task.assignee === person) &&
      task.status !== "COMPLETED" &&
      task.status !== "COMPLETED_LATE",
  );
  const remaining = candidates.filter((task) => {
    if (!pending.has(task.task)) return true;
    if (!noLongerCurrent()) setStatus(task.task, "PENDING");
    return false;
  });
  let next = 0;
  async function readNext() {
    while (!noLongerCurrent() && next < remaining.length) {
      const { task } = remaining[next++];
      try {
        const response = await readCompletion(task);
        const latest = response.current[0]?.status;
        if (!noLongerCurrent() && latest) setStatus(task, latest);
      } catch {
        // Keep the verified scheduling status when review data is unavailable.
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, remaining.length) }, readNext));
}
