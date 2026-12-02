import { expect, test } from "bun:test";
import { calendarProofNav, useNav } from "../../web/src/router/residentNavigation.ts";

test("calendar proof uses the resident task and photo screens without changing the dashboard stack", () => {
  const dashboard = useNav();
  calendarProofNav.go({ name: "task", taskId: "task-1" });
  expect(calendarProofNav.backLabel.value).toBe("Calendar");

  calendarProofNav.go({
    name: "photo",
    taskId: "task-1",
    file: new File([], "proof.jpg"),
    baseline: null,
    criteria: "",
  });
  calendarProofNav.back();
  expect(calendarProofNav.current.value).toEqual({ name: "task", taskId: "task-1" });

  calendarProofNav.back();
  expect(calendarProofNav.isTabScreen.value).toBe(true);
  expect(dashboard.current.value).toEqual({ name: "tasks" });
});

test("calendar swaps leave the Me section and its preference screen independent", () => {
  const dashboard = useNav();
  try {
    dashboard.switchTab("me");
    dashboard.go({ name: "prefs" });
    expect(dashboard.tab.value).toBe("me");
    expect(dashboard.backLabel.value).toBe("Me");

    calendarProofNav.go({
      name: "swap",
      task: { id: "task-1", title: "Dishes", ownerId: "resident", due: "2026-12-02", status: "todo" },
    });
    expect(calendarProofNav.backLabel.value).toBe("Calendar");
    calendarProofNav.back();
    expect(calendarProofNav.isTabScreen.value).toBe(true);

    expect(dashboard.current.value).toEqual({ name: "prefs" });
    dashboard.back();
    expect(dashboard.current.value).toEqual({ name: "me" });
  } finally {
    dashboard.switchTab("tasks");
    calendarProofNav.switchTab("calendar");
  }
});
