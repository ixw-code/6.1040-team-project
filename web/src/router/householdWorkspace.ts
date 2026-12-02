import { ref } from "vue";

export type WorkspaceTab = "catalog" | "calendar";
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
  function open(tab: WorkspaceTab) {
    if (current.value === tab) return;
    window.history.pushState(
      { fromDashboard: current.value === null },
      "",
      `/${tab}${window.location.search}`,
    );
    readPath();
    window.scrollTo(0, 0);
  }

  function close({ replace = false } = {}) {
    if (!replace && window.history.state?.fromDashboard) {
      window.history.back();
    } else {
      window.history.replaceState(null, "", "/" + window.location.search);
      readPath();
    }
  }

  return { current, open, close };
}
