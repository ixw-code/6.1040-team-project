import { computed, nextTick, ref, watch, type Ref } from "vue";
import { api } from "../api/client.ts";
import { completionRequest, readCompletion, submissionImage } from "../api/completion.ts";
import type { Attempt, Chore, Decision, Photo } from "../types/review.ts";
import { useSession } from "./useSession.ts";

// The shell owns this state so the workspace can unmount without resetting its filters.
export function useOverseerWorkspace(role: Ref<"overseer" | "resident">) {
  const { me, household } = useSession();

  const filter = ref<"pending" | "reviewed">("pending");
  const attempts = ref<Attempt[]>([]);
  const selectedId = ref("");
  const note = ref("");
  const noteError = ref("");
  const noteField = ref<HTMLTextAreaElement>();
  const announcement = ref("");
  const homes = ref<{ household: string; name: string; overseer: string }[]>([]);
  const choresById = ref<Record<string, Pick<Chore, "title" | "resident" | "initials" | "criteria">>>({});
  const busy = ref(false);
  const saving = ref(false);
  const householdName = ref("");
  const memberId = ref("");
  const problem = ref("");

  async function refresh() {
    if (!household.value) return;
    busy.value = true;
    problem.value = "";
    try {
      const from = new Date(Date.now() - 30 * 86_400_000).toISOString();
      const until = new Date(Date.now() + 30 * 86_400_000).toISOString();
      const input = { household: household.value, from, until };
      const queue = await completionRequest<{ queue: { items: { task: string }[] } }>("/completion/review-queue", { household: input.household });
      const rows = await api.assignments.schedule(input);
      if ("error" in rows) throw new Error(rows.error);
      const taskIds = new Set(rows.tasks.filter((row) => row.assignee || row.completedBy).map(({ task }) => task));
      for (const item of queue.queue.items) taskIds.add(item.task);
      const tasks = await Promise.all([...taskIds].map(readCompletion));
      const photo = (url: string, alt: string): Photo => ({ url, alt });
      choresById.value = Object.fromEntries(tasks.map(({ task }) => [task.task, {
        title: task.title, resident: task.assignee, initials: "", criteria: task.criteria,
      }]));
      attempts.value = tasks.flatMap(({ task, history }) => history.toReversed().map((row): Attempt => ({
        id: row.submission, taskId: task.task, submittedAt: new Date(row.submittedAt),
        photo: photo(submissionImage(row.submission), "Submitted photo"),
        ...(row.reviewedAt && (row.status === "APPROVED" || row.status === "REJECTED") ? { review: {
          decision: row.status === "APPROVED" ? "approved" : "rejected",
          feedback: row.feedback, reviewedAt: new Date(row.reviewedAt),
        } } : {}),
      })));
    } catch (error) {
      problem.value = String(error);
    } finally {
      busy.value = false;
    }
  }

  watch(me, async (user) => {
    if (!user) {
      role.value = "resident";
      homes.value = [];
      household.value = "";
      return;
    }
    try {
      const result = await api.households.mine();
      if (me.value !== user) return;
      if ("error" in result) throw new Error(result.error);
      homes.value = result.households;
      household.value = homes.value[0]?.household ?? "";
    } catch (error) {
      problem.value = String(error);
    }
  });
  async function createHousehold() {
    saving.value = true;
    problem.value = "";
    try {
      const name = householdName.value.trim();
      const result = await api.households.create({ name });
      if ("error" in result) throw new Error(result.error);
      homes.value = [...homes.value, { household: result.household, name, overseer: me.value?.user ?? "" }];
      household.value = result.household;
      householdName.value = "";
    } catch (error) {
      problem.value = String(error);
    } finally {
      saving.value = false;
    }
  }

  async function addMember() {
    saving.value = true;
    problem.value = "";
    const result = await api.households.residents.add({ household: household.value, person: memberId.value.trim() });
    saving.value = false;
    if ("error" in result) {
      problem.value = result.error === "NOT_FOUND" ? "No account has that ID." : result.error === "CONFLICT"
        ? "They're already in this household." : "Couldn't add them. Try again.";
      return;
    }
    announcement.value = "Added them to the household.";
    memberId.value = "";
  }

  watch([household, role], () => {
    attempts.value = [];
    choresById.value = {};
    if (role.value === "overseer") void refresh();
  });

  const pending = computed(() => attempts.value.filter((attempt) => !attempt.review));
  const reviewed = computed(() => attempts.value.filter((attempt) => attempt.review).toReversed());
  const queue = computed(() => filter.value === "pending" ? pending.value : reviewed.value);
  const selected = computed(() => queue.value.find((attempt) => attempt.id === selectedId.value) ?? queue.value[0]);
  const chore = computed(() => selected.value && choresById.value[selected.value.taskId]);

  function setRole(nextRole: "overseer" | "resident") {
    if (busy.value || saving.value) return;
    if (role.value !== nextRole) announcement.value = "";
    role.value = nextRole;
  }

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
    household, homes, householdName, memberId, createHousehold, addMember,
    busy, saving, problem, announcement, setRole,
    pending, reviewed, filter, queue, selected, chore, choresById, selectAttempt, showQueue,
    note, noteError, noteField, saveReview,
  };
}
