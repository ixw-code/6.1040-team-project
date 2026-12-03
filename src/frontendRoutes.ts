export const frontendPaths = {
  home: "/home",
  calendar: "/calendar",
  catalog: "/catalog",
  me: "/me",
  availability: "/me/availability",
  prefs: "/me/preferences",
  swaps: "/swaps",
  newHousehold: "/new",
  members: "/households/members",
  signIn: "/sign-in",
  register: "/register",
} as const;

type StaticPage = keyof typeof frontendPaths;
type TaskPage = "task" | "photo" | "baseline" | "swap";
type SubmissionPage = "attempt" | "submittedPhoto";

export type FrontendPage =
  | { name: StaticPage }
  | { name: TaskPage; taskId: string }
  | { name: SubmissionPage; taskId: string; attemptId: string };

const staticPages = new Map(Object.entries(frontendPaths).map(([name, path]) => [path as string, name as StaticPage]));

export function frontendPage(path: string): FrontendPage | undefined {
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  if (path === "/") return { name: "home" };
  if (path === "/households/new") return { name: "newHousehold" };
  const name = staticPages.get(path);
  if (name) return { name };

  const task = /^\/tasks\/([\w-]+)(?:\/(photo|baseline|swap))?$/.exec(path);
  if (task) return { name: (task[2] as TaskPage | undefined) ?? "task", taskId: task[1]! };

  const attempt = /^\/tasks\/([\w-]+)\/submissions\/([\w-]+)(\/photo)?$/.exec(path);
  if (attempt) return { name: attempt[3] ? "submittedPhoto" : "attempt", taskId: attempt[1]!, attemptId: attempt[2]! };
}

export function frontendPath(page: FrontendPage): string {
  if (!("taskId" in page)) return frontendPaths[page.name];
  const task = `/tasks/${encodeURIComponent(page.taskId)}`;
  if (!("attemptId" in page)) return page.name === "task" ? task : `${task}/${page.name}`;
  return `${task}/submissions/${encodeURIComponent(page.attemptId)}${page.name === "submittedPhoto" ? "/photo" : ""}`;
}
