import { computed, shallowRef } from "vue";
import { frontendPage, frontendPath, type FrontendPage } from "../../../src/frontendRoutes.ts";
import { useSession } from "../composables/useSession.ts";

export type AppTab = "home" | "calendar" | "swaps" | "me";
export type WorkspaceTab = "catalog" | "calendar";
type Page = FrontendPage | { name: "notFound" };
type CalendarScope = "everyone" | "me";
type TaskSelection = { chore?: string };
type HistoryState = { previous?: string; calendar?: boolean; taskSelection?: TaskSelection };

export function calendarScope(hash: string): CalendarScope | undefined {
  if (hash === "#everyone") return "everyone";
  if (hash === "#me") return "me";
}
type PhotoDraft = { taskId: string; file: File; baseline: string | null; criteria: string };

const labels: Record<Page["name"], string> = {
  home: "Home", calendar: "Calendar", catalog: "Chore Catalog", me: "Me",
  availability: "Availability", prefs: "Preferences", swaps: "Swaps", newHousehold: "Household", members: "Members",
  signIn: "Sign in", register: "Create account", task: "Task", photo: "Photo",
  baseline: "Task", attempt: "Submission", submittedPhoto: "Submission", swap: "Calendar", notFound: "Home",
};

export function safeReturnPath(value: string | null): string | undefined {
  if (!value?.startsWith("/") || value.startsWith("//") || /[\\\r\n\t]/.test(value)) return;
  const origin = "https://local.invalid";
  const url = new URL(value, origin);
  if (url.origin !== origin) return;
  const page = frontendPage(url.pathname);
  if (page && page.name !== "signIn" && page.name !== "register") return frontendPath(page) + url.search + url.hash;
}

const draft = shallowRef<PhotoDraft>();

function readLocation() {
  const { location, history } = globalThis.window ?? {};
  const url = new URL(location?.href ?? "https://local.invalid/");
  let page: Page = frontendPage(url.pathname) ?? { name: "notFound" };
  let state: HistoryState = history?.state?.shiftHappens ?? {};
  if (page.name === "photo" && draft.value?.taskId !== page.taskId) {
    page = { name: "task", taskId: page.taskId };
    url.pathname = frontendPath(page);
    if (state.previous === url.pathname + url.search) state = { calendar: state.calendar };
    history?.replaceState({ shiftHappens: state }, "", url);
  }
  if (page.name === "home" || page.name === "newHousehold") {
    const canonicalPath = frontendPath(page);
    if (url.pathname !== canonicalPath) {
      url.pathname = canonicalPath;
      history?.replaceState(history.state, "", url);
    }
  }
  if (page.name !== "photo") draft.value = undefined;
  return { page, url, state };
}

const location = shallowRef(readLocation());
globalThis.window?.addEventListener("popstate", () => { location.value = readLocation(); });
const current = computed(() => location.value.page);
const activeTab = computed<AppTab>(() => {
  const name = current.value.name;
  if (name === "calendar" || name === "swap" || ("taskId" in current.value && location.value.state.calendar)) return "calendar";
  if (name === "me" || name === "availability" || name === "prefs" || name === "newHousehold") return "me";
  return name === "swaps" ? "swaps" : "home";
});

function navigate(path: string, { replace = false, calendar = false, taskSelection }: { replace?: boolean; calendar?: boolean; taskSelection?: TaskSelection } = {}) {
  const { url, state } = location.value;
  const previous = url.pathname + url.search + url.hash;
  if (path === previous) return;
  const historyState = { shiftHappens: { previous: replace ? state.previous : previous, calendar, taskSelection } };
  const browser = globalThis.window;
  if (!browser) return;
  if (replace) browser.history.replaceState(historyState, "", path);
  else browser.history.pushState(historyState, "", path);
  location.value = readLocation();
  browser.scrollTo(0, 0);
}

function go(page: FrontendPage, { replace = false, scheduledAt, scope, taskSelection }: { replace?: boolean; scheduledAt?: string; scope?: CalendarScope; taskSelection?: TaskSelection } = {}) {
  const query = new URLSearchParams();
  if ("taskId" in page) {
    const { household } = useSession();
    if (household.value) query.set("household", household.value);
  }
  if (page.name === "swap" && scheduledAt) query.set("at", scheduledAt);
  const search = query.size ? `?${query}` : "";
  navigate(frontendPath(page) + search + (scope ? `#${scope}` : ""), { replace, taskSelection, calendar: "taskId" in page && activeTab.value === "calendar" });
}

function parentPage(page: Page): FrontendPage {
  if (page.name === "availability" || page.name === "prefs" || page.name === "newHousehold") return { name: "me" };
  if (page.name === "swap") return { name: "calendar" };
  if ("taskId" in page) {
    if (page.name === "submittedPhoto") return { name: "attempt", taskId: page.taskId, attemptId: page.attemptId };
    if (page.name !== "task") return { name: "task", taskId: page.taskId };
    if (activeTab.value === "calendar") return { name: "calendar" };
  }
  return { name: "home" };
}

function back() {
  if (location.value.state.previous) globalThis.window?.history.back();
  else go(parentPage(current.value), { replace: true });
}

const backLabel = computed(() => {
  const previous = location.value.state.previous?.split(/[?#]/, 1)[0];
  return labels[(previous && frontendPage(previous)?.name) || parentPage(current.value).name];
});

function openAuth(name: "signIn" | "register", replace = false) {
  const { url, page } = location.value;
  const next = safeReturnPath(page.name === "signIn" || page.name === "register"
    ? url.searchParams.get("next") : url.pathname + url.search + url.hash);
  const query = next && next !== frontendPath({ name: "home" }) ? `?${new URLSearchParams({ next })}` : "";
  navigate(frontendPath({ name }) + query, { replace });
}

function resumeAfterAuth() {
  navigate(safeReturnPath(location.value.url.searchParams.get("next")) ?? frontendPath({ name: "home" }), { replace: true });
}

export function useNav() {
  return {
    current, activeTab, backLabel, back, go, openAuth, resumeAfterAuth,
    scope: computed(() => calendarScope(location.value.url.hash)),
    setScope(scope: CalendarScope) {
      const url = new URL(location.value.url);
      url.hash = scope;
      globalThis.window?.history.replaceState({ shiftHappens: location.value.state }, "", url);
      location.value = readLocation();
    },
    taskSelection: computed(() => location.value.state.taskSelection),
    clearTaskSelection() {
      const { taskSelection, ...state } = location.value.state;
      globalThis.window?.history.replaceState({ shiftHappens: state }, "", location.value.url);
      location.value = readLocation();
    },
    householdId: computed(() => location.value.url.searchParams.get("household")),
    scheduledAt: computed(() => location.value.url.searchParams.get("at")),
    photoDraft: computed(() => draft.value),
    openPhoto(photo: PhotoDraft) {
      draft.value = photo;
      go({ name: "photo", taskId: photo.taskId });
    },
    switchTab(tab: AppTab) { go({ name: tab }); },
  };
}
