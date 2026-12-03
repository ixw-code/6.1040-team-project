import { expect, test } from "bun:test";
import { frontendPage, frontendPath, frontendPaths, type FrontendPage } from "../../src/frontendRoutes.ts";
import { calendarScope, safeReturnPath } from "../../web/src/router/residentNavigation.ts";

test("frontend links resolve to the same pages in the server and router", () => {
  for (const name of Object.keys(frontendPaths) as (keyof typeof frontendPaths)[]) {
    expect(frontendPage(frontendPaths[name])).toEqual({ name });
  }

  const taskId = "task-1";
  const attemptId = "photo-1";
  const details = [
    [{ name: "task", taskId }, "/tasks/task-1"],
    [{ name: "photo", taskId }, "/tasks/task-1/photo"],
    [{ name: "baseline", taskId }, "/tasks/task-1/baseline"],
    [{ name: "swap", taskId }, "/tasks/task-1/swap"],
    [{ name: "attempt", taskId, attemptId }, "/tasks/task-1/submissions/photo-1"],
    [{ name: "submittedPhoto", taskId, attemptId }, "/tasks/task-1/submissions/photo-1/photo"],
  ] satisfies [FrontendPage, string][];

  for (const [page, path] of details) {
    expect(frontendPath(page)).toBe(path);
    expect(frontendPage(path)).toEqual(page);
  }
  for (const path of ["/api/user/me", "/health", "/assets/missing.js", "/tasks", "/tasks/task-1/missing"]) {
    expect(frontendPage(path)).toBeUndefined();
  }
});

test("sign-in resumes only recognized frontend destinations", () => {
  expect(safeReturnPath("/tasks/id?household=home")).toBe("/tasks/id?household=home");
  expect(safeReturnPath("/calendar")).toBe("/calendar");
  for (const path of ["//example.com", "//[", "/\n/[", "/\\example.com", "https://example.com", "/api/user/me", "/unknown", "/register", "/sign-in"]) {
    expect(safeReturnPath(path)).toBeUndefined();
  }
});

test("calendar scope survives sign-in and accepts the two supported fragments", () => {
  expect(safeReturnPath("/calendar#everyone")).toBe("/calendar#everyone");
  expect(safeReturnPath("/me/availability#me")).toBe("/me/availability#me");
  expect(calendarScope("#everyone")).toBe("everyone");
  expect(calendarScope("#me")).toBe("me");
  expect(calendarScope("#other")).toBeUndefined();
});

test("Home and New Household use short canonical paths and recognize earlier links", () => {
  expect(frontendPath({ name: "home" })).toBe("/home");
  expect(frontendPath({ name: "newHousehold" })).toBe("/new");
  expect(frontendPage("/")).toEqual({ name: "home" });
  expect(frontendPage("/households/new")).toEqual({ name: "newHousehold" });
});
