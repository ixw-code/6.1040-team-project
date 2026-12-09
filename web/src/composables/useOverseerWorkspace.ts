import { computed, nextTick, ref, watch, type Ref } from "vue";
import { api } from "../api/client.ts";
import { completionRequest, readCompletion, submissionImage } from "../api/completion.ts";
import type { Attempt, Chore, Decision, Photo } from "../types/review.ts";
import { useSession } from "./useSession.ts";

// The shell owns this state so the workspace can unmount without resetting its filters.
export function useOverseerWorkspace(isOverseer: Readonly<Ref<boolean>>) {
  const { household } = useSession();

  const filter = ref<"pending" | "reviewed">("pending");
  const attempts = ref<Attempt[]>([]);
  const selectedId = ref("");
  const note = ref("");
  const noteError = ref("");
  const noteField = ref<HTMLTextAreaElement>();
  const announcement = ref("");
  const choresById = ref<Record<string, Chore>>({});
  const busy = ref(false);
  const saving = ref(false);
  const memberUsername = ref("");
  const memberProblem = ref("");
  const problem = ref("");
  let refreshId = 0;

  async function refresh() {
    const home = household.value;
    if (!home || !isOverseer.value) return;
    const request = ++refreshId;
    const current = () => request === refreshId && home === household.value && isOverseer.value;
    busy.value = true;
    problem.value = "";
    try {
      const from = new Date(Date.now() - 30 * 86_400_000).toISOString();
      const until = new Date(Date.now() + 30 * 86_400_000).toISOString();
      const input = { household: home, from, until };
      const queue = await completionRequest<{ queue: { items: { task: string }[] } }>("/completion/review-queue", { household: input.household });
      if (!current()) return;
      const rows = await api.assignments.schedule(input);
      if (!current()) return;
      if ("error" in rows) throw new Error(rows.error);
      const taskIds = new Set(rows.tasks.filter((row) => row.assignee || row.completedBy).map(({ task }) => task));
      for (const item of queue.queue.items) taskIds.add(item.task);
      const tasks = await Promise.all([...taskIds].map(readCompletion));
      if (!current()) return;
      const photo = (url: string, alt: string): Photo => ({ url, alt });
      choresById.value = Object.fromEntries(tasks.map(({ task }) => [task.task, {
        title: task.title, criteria: task.criteria,
      }]));
      attempts.value = tasks.flatMap(({ task, history }) => history.toReversed().map((row): Attempt => ({
        id: row.submission, taskId: task.task, submittedAt: new Date(row.submittedAt),
        submitter: row.submitter ?? "Unknown resident",
        photo: photo(submissionImage(row.submission), "Submitted photo"),
        ...(row.reviewedAt && (row.status === "APPROVED" || row.status === "REJECTED") ? { review: {
          decision: row.status === "APPROVED" ? "approved" : "rejected",
          feedback: row.feedback, reviewedAt: new Date(row.reviewedAt),
        } } : {}),
      })));
    } catch (error) {
      if (current()) problem.value = String(error);
    } finally {
      if (current()) busy.value = false;
    }
  }

  async function addMember() {
    saving.value = true;
    memberProblem.value = "";
    announcement.value = "";
    const result = await api.households.residents.add({ household: household.value, username: memberUsername.value.trim() });
    saving.value = false;
    if ("error" in result) {
      memberProblem.value = result.error === "NOT_FOUND" ? "No account has that username." : result.error === "CONFLICT"
        ? "They're already in this household." : "Couldn't add them. Try again.";
      return;
    }
    announcement.value = "Added them to the household.";
    memberUsername.value = "";
  }

  watch([household, isOverseer], () => {
    refreshId++;
    attempts.value = [];
    choresById.value = {};
    filter.value = "pending";
    selectAttempt("");
    memberUsername.value = "";
    memberProblem.value = "";
    announcement.value = "";
    problem.value = "";
    busy.value = false;
  });

  const pending = computed(() => attempts.value.filter((attempt) => !attempt.review));
  const reviewed = computed(() => attempts.value.filter((attempt) => attempt.review).toReversed());
  const queue = computed(() => filter.value === "pending" ? pending.value : reviewed.value);
  const selected = computed(() => queue.value.find((attempt) => attempt.id === selectedId.value) ?? queue.value[0]);
  const chore = computed(() => selected.value && choresById.value[selected.value.taskId]);

  function selectAttempt(id: string) {
    selectedId.value = id;
    note.value = "";
    noteError.value = "";
  }

  function showQueue(nextFilter: "pending" | "reviewed") {
    if (filter.value === nextFilter) return;
    filter.value = nextFilter;
    selectAttempt("");
  }

  async function saveReview(decision: Decision) {
    if (!selected.value || !chore.value || saving.value) return;
    if (decision === "rejected" && !note.value.trim()) {
      noteError.value = "Add feedback so the resident knows what to fix.";
      await nextTick();
      noteField.value?.focus();
      return;
    }
    saving.value = true;
    try {
      await completionRequest("/completion/review", {
        submission: selected.value.id, decision: decision === "approved" ? "APPROVE" : "REJECT", feedback: note.value,
      });
      selectAttempt("");
      await refresh();
    } catch (error) {
      noteError.value = String(error);
    } finally {
      saving.value = false;
    }
  }

  return {
    household, memberUsername, memberProblem, addMember, busy, saving, problem, announcement, refresh,
    pending, reviewed, filter, queue, selected, chore, choresById, selectAttempt, showQueue,
    note, noteError, noteField, saveReview,
  };
}
