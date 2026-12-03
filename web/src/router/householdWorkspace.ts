import { ref } from "vue";

export type WorkspaceTab = "catalog" | "calendar";
export type WorkspaceIntent = { taskSelection?: { chore?: string } };
const current = ref<WorkspaceTab | null>(null);
function readPath() {
  const path = window.location.pathname;
  current.value = path === "/catalog" ? "catalog" : path === "/calendar" ? "calendar" : null;
}
if (typeof window !== "undefined") {
  readPath();
  window.addEventListener("popstate", readPath);
}
export function useHouseholdWorkspace() {
  function open(tab: WorkspaceTab, intent: WorkspaceIntent = {}) {
    if (current.value === tab) return;
    window.history.pushState(
      { fromDashboard: current.value === null, ...intent },
      "",
      `/${tab}${window.location.search}`,
    );
    readPath();
    window.scrollTo(0, 0);
  }

  function intent(): WorkspaceIntent {
    const state = window.history.state as WorkspaceIntent | null;
    return state ?? {};
  }

  function clearIntent() {
    const state = { ...((window.history.state ?? {}) as WorkspaceIntent & Record<string, unknown>) };
    delete state.taskSelection;
    window.history.replaceState(state, "", window.location.href);
  }

  function close({ replace = false } = {}) {
    if (!replace && window.history.state?.fromDashboard) {
      window.history.back();
    } else {
      window.history.replaceState(null, "", "/" + window.location.search);
      readPath();
    }
  }

  return { current, open, close, intent, clearIntent };
}
