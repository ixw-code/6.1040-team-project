import { afterAll, afterEach, beforeAll, expect, test } from "bun:test";
import { chromium, type APIRequestContext, type Browser, type BrowserContextOptions, type Locator, type Page } from "playwright";
import { MongoClient } from "mongodb";
import { createServer } from "node:net";
import { mongoConnectionString } from "../../src/db.ts";
import { baselinePng } from "../helpers/photoFixtures.ts";

let app: ReturnType<typeof Bun.spawn> | undefined;
let browser: Browser;
let mongo: MongoClient | undefined;
let database: string;
let origin: string;

beforeAll(async () => {
  const uri = mongoConnectionString();
  const portProbe = createServer();
  const port = await new Promise<number>((resolve, reject) => {
    portProbe.once("error", reject).listen(0, "127.0.0.1", () => {
      const address = portProbe.address();
      portProbe.close(error => error ? reject(error) : resolve((address as { port: number }).port));
    });
  });

  mongo = new MongoClient(uri, { serverSelectionTimeoutMS: 3000 });
  const testUri = new URL(uri);
  if (!testUri.searchParams.has("authSource") && testUri.username && testUri.pathname.length > 1) {
    testUri.searchParams.set("authSource", decodeURIComponent(testUri.pathname.slice(1)));
  }
  database = `photo_browser_test_${crypto.randomUUID()}`;
  testUri.pathname = `/${database}`;
  await mongo.connect();
  origin = `http://127.0.0.1:${port}`;
  app = Bun.spawn([process.execPath, "src/main.ts"], {
    env: { ...process.env, NODE_ENV: "production", HOST: "127.0.0.1", PORT: String(port), PUBLIC_ORIGIN: origin, MONGODB_URI: testUri.href },
    stdout: "ignore",
    stderr: "inherit",
  });
  await waitForApp();
  browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL,
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
  });
});

async function waitForApp() {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    if (app?.exitCode != null) throw new Error(`The test server exited with code ${app.exitCode}.`);
    const response = await fetch(`${origin}/health`, { signal: AbortSignal.timeout(1000) }).catch(() => null);
    if (response?.ok) return;
    await Bun.sleep(100);
  }
  throw new Error("The isolated app and database did not become ready.");
}

afterEach(async () => {
  if (browser) await Promise.all(browser.contexts().map(context => context.close()));
});

afterAll(async () => {
  app?.kill();
  await app?.exited;
  try {
    await browser?.close();
  } finally {
    try {
      if (database) await mongo?.db(database).dropDatabase();
    } finally {
      await mongo?.close();
    }
  }
});

async function newPage(options?: BrowserContextOptions) {
  const page = await browser.newPage(options);
  page.setDefaultTimeout(8000);
  return page;
}

async function post(api: APIRequestContext, path: string, data: object) {
  const response = await api.post(`${origin}/api${path}`, { data });
  if (!response.ok()) throw new Error(`${path} returned ${response.status()}: ${await response.text()}`);
  return response.json();
}

async function setupTask(overseer: Page, resident: Page, withBaseline: boolean) {
  const suffix = crypto.randomUUID().slice(0, 8);
  const username = `resident-${suffix}`;
  const overseerUsername = `overseer-${suffix}`;
  const password = "browser-test-password";
  const [{ user: owner }, { user }] = await Promise.all([
    post(overseer.request, "/user/register", { username: overseerUsername, password }),
    post(resident.request, "/user/register", { username, password }),
  ]);
  const { household } = await post(overseer.request, "/households/create", { name: "Photo test household" });
  await post(overseer.request, "/households/residents/add", { household, username });
  const { category } = await post(overseer.request, "/households/categories/add", { household, name: "Kitchen" });
  const references: string[] = [];
  if (withBaseline) {
    const response = await overseer.request.post(`${origin}/api/photos`, {
      headers: { "Content-Type": "image/png" }, data: Buffer.from(baselinePng),
    });
    expect(response.status()).toBe(201);
    references.push((await response.json()).photo);
  }

  const title = "Wash the dishes";
  const { chore } = await post(overseer.request, "/households/chores/create", {
    household, category, name: title, description: "Show the sink and dish rack.",
    difficulty: 2, requirements: ["Empty the sink"], references,
  });
  const now = Date.now();
  const taskInterval = { start: new Date(now).toISOString(), end: new Date(now + 3_600_000).toISOString() };
  const { task } = await post(overseer.request, "/assignments/tasks/create", {
    household, chore, interval: taskInterval,
  });
  await post(overseer.request, "/assignments/availability/add", { household, person: user, ...taskInterval });
  await post(overseer.request, "/assignments/set", { household, entries: [{ task, assignee: user }] });
  return { title, task, taskInterval, chore, household, owner, user, username, overseerUsername, password };
}

async function openTask(page: Page, title: string) {
  await page.goto(origin);
  await page.getByRole("button", { name: title }).click();
  await page.getByRole("heading", { name: title, exact: true }).waitFor();
}

function camera(page: Page) {
  return page.getByRole("dialog", { name: "Camera" });
}

async function capturePhoto(page: Page) {
  const capture = camera(page).getByRole("button", { name: "Capture photo" });
  await capture.click();
  await camera(page).waitFor({ state: "hidden" });
  await page.getByRole("heading", { name: "Compare your photo" }).waitFor();
}

async function expectDecoded(image: Locator) {
  await image.waitFor();
  expect(await image.evaluate(async (element: HTMLImageElement) => {
    await element.decode();
    return element.naturalWidth;
  })).toBeGreaterThan(0);
}

test("shows effective availability under the pointer and uses the shared weekly editor", async () => {
  const overseer = await newPage({ timezoneId: "UTC", viewport: { width: 1440, height: 900 } });
  const resident = await newPage({ timezoneId: "UTC", viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  const { household, user, username } = await setupTask(overseer, resident, false);
  const day = new Date();
  day.setUTCDate(day.getUTCDate() - day.getUTCDay());
  const firstDate = day.toISOString().slice(0, 10);
  day.setUTCDate(day.getUTCDate() + 21);
  const throughDate = day.toISOString().slice(0, 10);

  await post(resident.request, "/assignments/availability/rules/add", {
    household, person: user, kind: "AVAILABLE", recurrence: "WEEKLY", firstDate, throughDate,
    startTime: "12:00", endTime: "14:00", endDayOffset: 0, timeZone: "UTC",
  });
  await post(resident.request, "/assignments/availability/rules/add", {
    household, person: user, kind: "UNAVAILABLE", recurrence: "ONCE", firstDate,
    startTime: "12:30", endTime: "13:00", endDayOffset: 0, timeZone: "UTC",
  });

  const openAvailability = async (page: Page) => {
    await page.goto(origin);
    await page.getByRole("button", { name: "Me", exact: true }).click();
    await page.getByRole("button", { name: "Add availability", exact: true }).click();
    await page.getByRole("heading", { name: "Availability", exact: true }).waitFor();
  };

  await overseer.goto(origin);
  await overseer.getByRole("button", { name: "View Availabilities", exact: true }).click();
  await overseer.waitForURL(`${origin}/me/availability#everyone`);
  expect(await overseer.getByRole("switch", { name: "Show only my availability" }).getAttribute("aria-checked")).toBe("false");
  await overseer.getByRole("switch", { name: "Show only my availability" }).click();
  await overseer.waitForURL(`${origin}/me/availability#me`);
  await overseer.getByRole("switch", { name: "Show only my availability" }).click();
  const green = overseer.locator(".availability-slot.availability-available").filter({ hasText: username }).first();
  const red = overseer.locator(".availability-slot.availability-unavailable").filter({ hasText: username }).first();
  const panel = overseer.locator(".availability-hover-panel");
  await green.hover({ position: { x: 12, y: 6 } });
  await panel.getByText(username, { exact: true }).waitFor();
  await red.hover({ position: { x: 12, y: 12 } });
  await panel.getByText("No one is available at this time.").waitFor();

  await openAvailability(resident);
  expect(await resident.getByRole("switch", { name: "Show only my availability" }).count()).toBe(0);
  await resident.locator(".availability-slot.availability-available").first().click({ position: { x: 12, y: 6 } });
  await resident.getByRole("radio", { name: "Entire series" }).check();
  const editor = resident.getByRole("dialog", { name: "Edit availability" });
  await editor.getByRole("group", { name: "Weekly schedule" }).waitFor();
  await editor.getByRole("button", { name: /^Choose start on calendar/ }).waitFor();
  expect(await editor.getByText("End time is on the next day").count()).toBe(0);
  await editor.getByRole("checkbox", { name: "All day" }).check();
  const end = editor.getByRole("button", { name: /^Choose end on calendar/ });
  expect(await end.isDisabled()).toBe(true);
  expect(await end.textContent()).toContain("Mon");
  await editor.getByRole("checkbox", { name: "All day" }).uncheck();
  await editor.getByLabel("Repeat through").fill(throughDate);
  await editor.getByRole("button", { name: "Save", exact: true }).click();
  await resident.getByText("Weekly availability saved.", { exact: true }).waitFor();
});

test("touch drags select intervals without selecting page text on either calendar", async () => {
  const mobile = { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true };
  const overseer = await newPage(mobile);
  const resident = await newPage(mobile);
  await setupTask(overseer, resident, false);

  for (const [page, path, button, dialog] of [
    [resident, "/me/availability#me", "Add availability", "Set availability"],
    [overseer, "/calendar", "Create a task", "Create a task"],
  ] as const) {
    await page.goto(origin + path);
    const track = page.locator(".day-track").first();
    await track.waitFor({ state: "attached" });
    expect(await track.evaluate(element => getComputedStyle(element).userSelect)).toBe("auto");
    await page.getByRole("button", { name: button }).tap();
    const activeTrack = page.locator(".day-track.selection-active").first();
    await activeTrack.waitFor();
    expect(await activeTrack.evaluate(element => getComputedStyle(element).userSelect)).toBe("none");

    const timeline = page.getByRole("region", { name: "Weekly schedule timeline" });
    await timeline.scrollIntoViewIfNeeded();
    const area = (await timeline.boundingBox())!;
    const day = (await activeTrack.boundingBox())!;
    const x = Math.round(day.x + day.width / 2);
    const y = Math.round(Math.max(area.y, 0) + 90);
    const touch = await page.context().newCDPSession(page);
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + 60 }] });
    await activeTrack.locator(".selection-preview").waitFor();
    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("");
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.getByRole("dialog", { name: dialog }).waitFor();
    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("");
  }
});

test("captures, compares, rejects, resubmits, and approves a real photo submission", async () => {
  const overseer = await newPage();
  const resident = await newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  const { title, task, user, username } = await setupTask(overseer, resident, true);
  await openTask(resident, title);
  const takePhoto = resident.getByRole("button", { name: "Take Photo" });
  await takePhoto.click();
  await capturePhoto(resident);
  expect(new URL(resident.url()).pathname).toBe(`/tasks/${task}/photo`);
  await expectDecoded(resident.getByRole("img", { name: "Your captured photo" }));
  await expectDecoded(resident.getByRole("img", { name: "Baseline photo" }));
  await resident.getByRole("button", { name: "Submit for review" }).click();
  await resident.getByText("Submitted", { exact: true }).waitFor();

  await overseer.goto(origin);
  const queue = overseer.getByRole("complementary", { name: "Submission queue" });
  const review = overseer.getByRole("article", { name: title });
  await queue.getByText(username, { exact: true }).waitFor();
  await review.getByText(username, { exact: true }).waitFor();
  expect(await queue.getByText(user, { exact: true }).count()).toBe(0);
  expect(await review.getByText(user, { exact: true }).count()).toBe(0);
  await expectDecoded(review.getByRole("img", { name: "Submitted photo" }));
  await expectDecoded(review.getByRole("img", { name: "Baseline photo" }));

  const reject = review.getByRole("button", { name: "Reject" });
  const approve = review.getByRole("button", { name: "Approve" });
  for (const action of [reject, approve]) await action.locator("svg.pin").waitFor();
  await reject.click();
  await review.getByRole("alert").filter({ hasText: "Add feedback" }).waitFor();
  const feedback = "Please include the dish rack.";
  await review.getByLabel("Feedback").fill(feedback);
  await reject.click();
  await queue.getByText("No pending submissions.").waitFor();

  await openTask(resident, title);
  await resident.getByText(feedback, { exact: true }).waitFor();
  await takePhoto.click();
  await capturePhoto(resident);
  await resident.getByRole("button", { name: "Submit for review" }).click();
  await resident.getByText("Submitted", { exact: true }).waitFor();
  await overseer.reload();
  await approve.click();
  await queue.getByText("No pending submissions.").waitFor();
  await queue.getByRole("button", { name: "Reviewed" }).click();
  await queue.getByText("Approved", { exact: true }).waitFor();
  await queue.getByText("Rejected", { exact: true }).waitFor();
  await openTask(resident, title);
  await resident.getByText("Approved", { exact: true }).waitFor();
  expect(await takePhoto.count()).toBe(0);
  await resident.getByRole("button", { name: /Approved/ }).click();
  expect(new URL(resident.url()).pathname).toMatch(new RegExp(`^/tasks/${task}/submissions/[\\w-]+$`));
  await resident.reload();
  await expectDecoded(resident.getByRole("img", { name: "Submitted photo, view full screen" }));
  await resident.getByRole("img", { name: "Submitted photo, view full screen" }).click();
  await resident.reload();
  await expectDecoded(resident.getByRole("img", { name: "Submitted photo", exact: true }));
});

test("production URLs survive reload and browser history and resume after sign-in", async () => {
  const overseer = await newPage();
  const resident = await newPage();
  const visitor = await newPage();
  const { title, task, taskInterval, chore, household, owner, user, username, overseerUsername, password } =
    await setupTask(overseer, resident, true);

  await overseer.goto(origin);
  await overseer.waitForURL(`${origin}/home`);
  await overseer.goto(`${origin}/households/new`);
  await overseer.waitForURL(`${origin}/new`);
  await overseer.getByRole("button", { name: "Create Household", exact: true }).waitFor();
  await overseer.goto(`${origin}/home`);
  await overseer.getByRole("button", { name: "Manage Chores", exact: true }).click();
  await overseer.getByRole("heading", { name: "Chore Catalog" }).waitFor();
  await overseer.getByRole("button", { name: `Select ${title}`, exact: true }).click();
  await overseer.getByRole("button", { name: "Create a task", exact: true }).click();
  await overseer.waitForURL(`${origin}/calendar`);
  await overseer.getByText("Drag to select a time interval or click to set a deadline for your task").waitFor();
  await overseer.getByRole("button", { name: "Cancel", exact: true }).click();
  await overseer.waitForURL(`${origin}/catalog`);
  await resident.goto(`${origin}/me`);
  await resident.getByRole("heading", { name: "Me", exact: true }).waitFor();
  await resident.getByRole("button", { name: "Add availability" }).click();
  await resident.getByRole("heading", { name: "Availability", exact: true }).waitFor();
  expect(new URL(resident.url()).hash).toBe("#me");
  await resident.reload();
  await resident.getByRole("heading", { name: "Availability", exact: true }).waitFor();
  await resident.goBack();
  await resident.getByRole("heading", { name: "Me", exact: true }).waitFor();
  await resident.goForward();
  await resident.getByRole("heading", { name: "Availability", exact: true }).waitFor();

  await resident.goto(origin);
  await resident.getByRole("region", { name: "Assigned chores" }).getByRole("button", { name: /^View (?:All )?Tasks$/ }).click();
  await resident.waitForURL(`${origin}/calendar#everyone`);
  const taskScope = resident.getByRole("switch", { name: "Show only my tasks" });
  expect(await taskScope.getAttribute("aria-checked")).toBe("false");
  await taskScope.click();
  await resident.waitForURL(`${origin}/calendar#me`);
  await resident.reload();
  expect(await taskScope.getAttribute("aria-checked")).toBe("true");

  for (const [path, heading] of [["/me/preferences", "Preferences"], ["/swaps", "Swap Requests"], ["/calendar", "Weekly Calendar"]]) {
    const response = await resident.goto(origin + path);
    expect(response?.status()).toBe(200);
    await resident.getByRole("heading", { name: heading, exact: true }).waitFor();
  }
  await resident.getByRole("button", { name: new RegExp(title) }).click();
  await resident.getByRole("button", { name: "Submit proof of completion" }).click();
  await resident.getByRole("heading", { name: title, exact: true }).waitFor();
  expect(new URL(resident.url()).pathname).toBe(`/tasks/${task}`);
  await resident.goBack();
  await resident.getByRole("heading", { name: "Weekly Calendar" }).waitFor();

  const [start, end] = await resident.evaluate(() => {
    const day = new Date();
    day.setDate(day.getDate() - day.getDay() + 3);
    day.setHours(2, 0, 0, 0);
    return [day.toISOString(), new Date(+day + 1_800_000).toISOString()];
  });
  const wanted = await post(overseer.request, "/assignments/tasks/create", { household, chore, interval: { start, end } });
  await post(overseer.request, "/assignments/availability/add", { household, person: owner, ...taskInterval });
  await post(overseer.request, "/assignments/availability/add", { household, person: user, start, end });
  await post(overseer.request, "/assignments/availability/add", { household, person: owner, start, end });
  await post(overseer.request, "/assignments/set", { household, entries: [{ task: wanted.task, assignee: owner }] });
  const swapPath = `/tasks/${wanted.task}/swap?${new URLSearchParams({ household, at: start })}`;
  await resident.goto(`${origin}/calendar#everyone`);
  await resident.getByRole("button", { name: new RegExp(`${title}.*${overseerUsername}`) }).click();
  await resident.getByRole("dialog").getByRole("button", { name: "Swap assignment" }).click();
  await resident.waitForURL(origin + swapPath);
  await resident.getByRole("button", { name: "Send Swap Request" }).waitFor();
  await resident.reload();
  const proposed = resident.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api/assignments/swap/propose" && response.status() === 200);
  await resident.getByRole("button", { name: "Send Swap Request" }).click();
  await proposed;
  await resident.getByText(`Request sent to ${overseerUsername}`).waitFor();
  await resident.goto(`${origin}/swaps`);
  await resident.getByText(`To ${overseerUsername}`, { exact: true }).waitFor();

  const taskPath = `/tasks/${task}?household=${household}`;
  await visitor.goto(origin + taskPath);
  await visitor.getByRole("heading", { name: "Sign in", exact: true }).waitFor();
  expect(new URL(visitor.url()).searchParams.get("next")).toBe(taskPath);
  await visitor.getByRole("button", { name: "Create an account" }).click();
  await visitor.getByRole("heading", { name: "Create account", exact: true }).waitFor();
  expect(new URL(visitor.url()).pathname).toBe("/register");
  await visitor.getByRole("button", { name: "Sign in", exact: true }).click();
  await visitor.getByLabel("Username").fill(username);
  await visitor.getByLabel("Password").fill(password);
  await visitor.getByRole("button", { name: "Sign in", exact: true }).click();
  await visitor.getByRole("heading", { name: title, exact: true }).waitFor();
  expect(visitor.url()).toBe(origin + taskPath);
  await visitor.goto(`${origin}/tasks/${task}/photo?household=${household}`);
  await visitor.getByRole("heading", { name: title, exact: true }).waitFor();
  expect(visitor.url()).toBe(origin + taskPath);
});

test("Me lists household roles and lets an overseer delete an empty household", async () => {
  const overseer = await newPage();
  const resident = await newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  const { username, overseerUsername } = await setupTask(overseer, resident, false);
  const emptyHome = "Quiet loft";
  const sharedHome = "Photo test household";
  await post(resident.request, "/households/create", { name: emptyHome });
  await post(resident.request, "/households/create", { name: "Spare loft" });

  await resident.goto(origin);
  await resident.getByText(`Overseer: ${overseerUsername}`, { exact: true }).waitFor();
  const meTab = resident.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Me", exact: true });
  await meTab.click();
  const list = resident.getByRole("region", { name: "Households" });
  const sharedRow = list.getByRole("listitem").filter({ hasText: sharedHome });
  const emptyRow = list.getByRole("listitem").filter({ hasText: emptyHome });
  await emptyRow.getByRole("img", { name: "Overseer" }).waitFor();
  expect(await list.evaluate(card => new DOMMatrix(getComputedStyle(card).transform).b)).toBe(0);
  expect(await list.evaluate(card => getComputedStyle(card, "::before").backgroundImage)).toContain("radial-gradient");
  const tilts = await list.getByRole("button", { name: /^Delete / }).evaluateAll(notes =>
    notes.map(note => Math.sign(new DOMMatrix(getComputedStyle(note).transform).b)));
  expect(tilts).toEqual([-1, 1]);
  expect(await sharedRow.getByRole("img", { name: "Overseer" }).count()).toBe(0);
  expect(await sharedRow.getByRole("button", { name: `Delete ${sharedHome}` }).count()).toBe(0);

  await emptyRow.getByRole("button", { name: /Quiet loft Overseer/ }).click();
  await resident.getByRole("heading", { name: emptyHome }).waitFor();
  await resident.getByText(`Overseer: ${username}`, { exact: true }).waitFor();
  await meTab.click();
  await emptyRow.getByText("Current", { exact: true }).waitFor();

  const deleteButton = emptyRow.getByRole("button", { name: `Delete ${emptyHome}` });
  await deleteButton.locator("svg.pin").waitFor();
  expect(await deleteButton.evaluate(button => getComputedStyle(button).backgroundColor)).toBe("rgb(242, 189, 179)");
  const confirm = resident.getByRole("alertdialog", { name: "Delete household?" });
  await deleteButton.click();
  const cancel = confirm.getByRole("button", { name: "Cancel" });
  const confirmDelete = confirm.getByRole("button", { name: "Delete household", exact: true });
  await cancel.waitFor();
  expect(await cancel.evaluate(button => document.activeElement === button)).toBe(true);
  expect(await confirm.evaluate(dialog => getComputedStyle(dialog, "::before").backgroundImage)).toContain("radial-gradient");
  await confirmDelete.locator("svg.pin").waitFor();
  expect(await confirmDelete.evaluate(button => getComputedStyle(button).backgroundColor)).toBe("rgb(242, 189, 179)");
  await cancel.click();
  await deleteButton.waitFor();
  await deleteButton.click();
  await confirmDelete.click();
  await list.getByRole("status").filter({ hasText: `${emptyHome} was deleted.` }).waitFor();
  await sharedRow.getByText("Current", { exact: true }).waitFor();
  await resident.reload();
  await sharedRow.getByText("Current", { exact: true }).waitFor();
  expect(await emptyRow.count()).toBe(0);

  await overseer.goto(`${origin}/me`);
  const owned = overseer.getByRole("region", { name: "Households" });
  await owned.getByRole("button", { name: `Delete ${sharedHome}` }).click();
  await overseer.getByRole("alertdialog", { name: "Delete household?" }).getByRole("button", { name: "Delete household" }).click();
  await owned.getByRole("alert").filter({ hasText: "scheduled tasks" }).waitFor();
  await owned.getByRole("button", { name: `Delete ${sharedHome}` }).waitFor();
});

test("Me confirms account deletion with a password and returns to sign-in", async () => {
  const page = await newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  const secondSession = await newPage();
  const username = `delete-${crypto.randomUUID().slice(0, 8)}`;
  const password = "browser-test-password";
  await post(page.request, "/user/register", { username, password });
  await post(secondSession.request, "/user/login", { username, password });
  const { household } = await post(page.request, "/households/create", { name: "Account deletion test household" });

  await Promise.all([page.goto(`${origin}/me`), secondSession.goto(`${origin}/me`)]);
  const deleteButton = page.getByRole("button", { name: "Delete account", exact: true });
  const secondDeleteButton = secondSession.getByRole("button", { name: "Delete account", exact: true });
  await secondDeleteButton.waitFor();
  const dialog = page.getByRole("alertdialog", { name: "Delete account?" });
  const passwordField = dialog.getByLabel("Current password");
  const confirm = dialog.getByRole("button", { name: "Delete account", exact: true });
  let deletionRequests = 0;
  page.on("request", request => {
    if (new URL(request.url()).pathname === "/api/user/delete") deletionRequests++;
  });

  await deleteButton.click();
  await passwordField.fill(password);
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await dialog.waitFor({ state: "hidden" });
  expect(deletionRequests).toBe(0);
  expect(await deleteButton.evaluate(button => document.activeElement === button)).toBe(true);

  await deleteButton.click();
  expect(await passwordField.inputValue()).toBe("");
  await passwordField.fill("incorrect-password");
  const [wrongPassword] = await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === "/api/user/delete"),
    confirm.click(),
  ]);
  expect(wrongPassword.status()).toBe(401);
  await dialog.getByRole("alert").filter({ hasText: "Your password is incorrect." }).waitFor();

  await passwordField.fill(password);
  await confirm.click();
  await dialog.getByRole("alert").filter({ hasText: "Transfer oversight" }).waitFor();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await post(page.request, "/households/remove", { household });

  await deleteButton.click();
  await passwordField.fill(password);
  await confirm.click();
  await page.waitForURL(`${origin}/sign-in`);
  await page.getByRole("heading", { name: "Sign in" }).waitFor();
  expect(deletionRequests).toBe(3);

  await secondDeleteButton.click();
  const expiredDialog = secondSession.getByRole("alertdialog", { name: "Delete account?" });
  await expiredDialog.getByLabel("Current password").fill(password);
  await expiredDialog.getByRole("button", { name: "Delete account", exact: true }).click();
  await secondSession.getByRole("alert").filter({ hasText: "Your session has ended." }).waitFor();
});

test("transfers household ownership and lets the former overseer delete their account", async () => {
  const overseer = await newPage();
  const resident = await newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  const { username, overseerUsername, password, title } = await setupTask(overseer, resident, false);
  const membersPath = `${origin}/households/members`;
  await Promise.all([overseer.goto(origin), resident.goto(membersPath)]);

  const residentMembers = resident.getByRole("region", { name: "Members" });
  const residentRow = residentMembers.getByRole("listitem").filter({ hasText: username });
  const oldOwnerRow = residentMembers.getByRole("listitem").filter({ hasText: overseerUsername });
  await residentRow.waitFor();
  await oldOwnerRow.getByRole("img", { name: "Overseer" }).waitFor();
  expect(await residentMembers.getByRole("button", { name: /Transfer ownership/ }).count()).toBe(0);
  const residentNav = resident.getByRole("navigation", { name: "Main navigation" });
  expect(await residentNav.getByRole("button", { name: "Home", exact: true }).getAttribute("aria-current")).toBe("page");
  await resident.getByRole("main").getByRole("button", { name: "Home", exact: true }).click();
  await resident.waitForURL(`${origin}/home`);

  const householdMembers = overseer.getByRole("region", { name: "Household members" });
  await householdMembers.getByRole("button", { name: "Add member", exact: true }).waitFor();
  await householdMembers.getByRole("button", { name: "View Members", exact: true }).click();
  await overseer.waitForURL(membersPath);
  const members = overseer.getByRole("region", { name: "Members" });
  const transfer = members.getByRole("button", { name: `Transfer ownership to ${username}` });
  const confirmation = overseer.getByRole("alertdialog", { name: "Transfer ownership?" });
  await transfer.click();
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await transfer.click();
  const confirm = confirmation.getByRole("button", { name: "Confirm", exact: true });
  expect(await confirm.evaluate(button => getComputedStyle(button).backgroundColor)).toBe("rgb(200, 227, 168)");
  await confirm.click();

  await members.getByRole("status").filter({ hasText: `${username} is now the overseer.` }).waitFor();
  await members.getByRole("listitem").filter({ hasText: username }).getByRole("img", { name: "Overseer" }).waitFor();
  expect(await members.getByRole("button", { name: /Transfer ownership/ }).count()).toBe(0);
  const residentMembersPanel = resident.getByRole("region", { name: "Household members" });
  expect(await residentMembersPanel.getByRole("button", { name: "Add member", exact: true }).count()).toBe(0);
  await residentMembersPanel.getByRole("button", { name: "View Members", exact: true }).click();
  await residentRow.getByRole("img", { name: "Overseer" }).waitFor();
  await oldOwnerRow.getByRole("button", { name: `Transfer ownership to ${overseerUsername}` }).waitFor();

  const overseerNav = overseer.getByRole("navigation", { name: "Main navigation" });
  await overseerNav.getByRole("button", { name: "Home" }).click();
  await overseer.getByText(`Overseer: ${username}`, { exact: true }).waitFor();
  await overseerNav.getByRole("button", { name: "Me", exact: true }).click();
  await overseer.getByRole("button", { name: "Delete account", exact: true }).click();
  const deletion = overseer.getByRole("alertdialog", { name: "Delete account?" });
  await deletion.getByLabel("Current password").fill(password);
  await deletion.getByRole("button", { name: "Delete account", exact: true }).click();
  await overseer.waitForURL(`${origin}/sign-in`);

  await resident.reload();
  await residentRow.getByRole("img", { name: "Overseer" }).waitFor();
  expect(await oldOwnerRow.count()).toBe(0);
  await residentNav.getByRole("button", { name: "Home" }).click();
  await resident.getByRole("heading", { name: "Photo test household" }).waitFor();
  await resident.getByRole("button", { name: "Manage Chores" }).waitFor();
  await resident.getByRole("region", { name: "Assigned chores" }).getByRole("button", { name: title }).waitFor();
});

test("retries denied camera permission and preserves a capture when a retake is canceled", async () => {
  const resident = await newPage();
  const overseer = await newPage();
  const { title } = await setupTask(overseer, resident, false);
  await resident.addInitScript(() => {
    const request = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    let denied = false;
    navigator.mediaDevices.getUserMedia = constraints => {
      if (denied) return request(constraints);
      denied = true;
      return Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
    };
  });
  await openTask(resident, title);
  await resident.getByRole("button", { name: "Take Photo" }).click();
  const dialog = camera(resident);
  await dialog.getByRole("alert").filter({ hasText: "Allow camera access" }).waitFor();
  await dialog.getByRole("button", { name: "Try camera again" }).click();
  await capturePhoto(resident);
  await resident.getByText("No baseline photo was provided.").waitFor();
  const captured = resident.getByRole("img", { name: "Your captured photo" });
  const original = await captured.getAttribute("src");
  if (!original?.startsWith("blob:")) throw new Error("The captured photo did not have a preview URL.");

  await resident.getByRole("button", { name: "Retake photo" }).click();
  await dialog.getByRole("button", { name: "Capture photo" }).click({ trial: true });
  const stream = await dialog.locator("video").evaluateHandle((video: HTMLVideoElement) => video.srcObject as MediaStream);
  try {
    await resident.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    expect(await stream.evaluate(media => media.getTracks().map(track => track.readyState))).toEqual(["ended"]);
  } finally {
    await stream.dispose();
  }
  expect(await captured.getAttribute("src")).toBe(original);

  await resident.getByRole("button", { name: "Retake photo" }).click();
  await capturePhoto(resident);
  await captured.and(resident.locator(`[src]:not([src="${original}"])`)).waitFor();
});

test("retries a failed submission without uploading the same capture twice", async () => {
  const resident = await newPage();
  const overseer = await newPage();
  const { title } = await setupTask(overseer, resident, false);
  let uploads = 0;
  resident.on("request", request => {
    if (request.method() === "POST" && new URL(request.url()).pathname === "/api/photos") uploads++;
  });
  let failedPhoto: string | undefined;
  await resident.route("**/api/completion/submit", async route => {
    failedPhoto = route.request().postDataJSON().photo;
    await route.fulfill({ status: 500, json: { error: "INTERNAL_ERROR" } });
  }, { times: 1 });

  await openTask(resident, title);
  await resident.getByRole("button", { name: "Take Photo" }).click();
  await capturePhoto(resident);
  const submit = resident.getByRole("button", { name: "Submit for review" });
  await submit.click();
  await resident.getByRole("alert").waitFor();
  await expectDecoded(resident.getByRole("img", { name: "Your captured photo" }));

  const responsePromise = resident.waitForResponse(response => new URL(response.url()).pathname === "/api/completion/submit");
  await submit.click();
  const response = await responsePromise;
  expect(response.ok()).toBe(true);
  expect(failedPhoto).toEqual(expect.any(String));
  expect(response.request().postDataJSON().photo).toBe(failedPhoto);
  expect(uploads).toBe(1);
  await resident.getByText("Submitted", { exact: true }).waitFor();
});

test("auto-assigns a selected local date and reports results without changing weeks", async () => {
  const overseer = await newPage({ timezoneId: "America/New_York", locale: "en-US" });
  const resident = await newPage();
  const { household, chore, user, title } = await setupTask(overseer, resident, false);
  await overseer.goto(`${origin}/calendar#everyone`);
  const { original, covered, uncovered, date, fromBoundary, untilBoundary } = await overseer.evaluate(() => {
    const day = new Date();
    day.setDate(day.getDate() - day.getDay() + 3);
    const intervalAt = (hour: number) => {
      const start = new Date(day);
      start.setHours(hour, 0, 0, 0);
      return { start: start.toISOString(), end: new Date(+start + 1_800_000).toISOString() };
    };
    const date = [
      day.getFullYear(), String(day.getMonth() + 1).padStart(2, "0"), String(day.getDate()).padStart(2, "0"),
    ].join("-");
    day.setHours(0, 0, 0, 0);
    const fromBoundary = day.toISOString();
    const original = intervalAt(9);
    const covered = intervalAt(10);
    const uncovered = intervalAt(11);
    day.setDate(day.getDate() + 1);
    return { original, covered, uncovered, date, fromBoundary, untilBoundary: day.toISOString() };
  });
  await post(overseer.request, "/assignments/availability/add", {
    household, person: user, start: original.start, end: covered.end,
  });
  const { task: manual } = await post(overseer.request, "/assignments/tasks/create", { household, chore, interval: original });
  await post(overseer.request, "/assignments/set", { household, entries: [{ task: manual, assignee: user }] });
  const { task: automatic } = await post(overseer.request, "/assignments/tasks/create", { household, chore, interval: covered });
  const { task: unassigned } = await post(overseer.request, "/assignments/tasks/create", { household, chore, interval: uncovered });

  await overseer.goto(`${origin}/calendar#everyone`);
  const calendar = overseer.getByRole("region", { name: "Household weekly calendar" });
  const week = calendar.locator(".week-range");
  const displayedWeek = await week.innerText();
  const toolbar = calendar.locator(".week-controls");
  await toolbar.getByRole("button", { name: "Auto-assign" }).waitFor();
  expect(await toolbar.locator("button").allTextContents()).toEqual([
    expect.stringContaining("Auto-assign"), expect.stringContaining("Create a task"),
    expect.any(String),
  ]);
  await toolbar.getByRole("switch").waitFor();
  await toolbar.getByRole("button", { name: "Auto-assign" }).click();
  const dialog = overseer.getByRole("dialog", { name: "Auto-assign tasks" });
  const from = dialog.getByLabel("From", { exact: true });
  const until = dialog.getByLabel("Until", { exact: true });
  expect(new Date(`${await from.inputValue()}T12:00:00Z`).getUTCDay()).toBe(0);
  expect(new Date(`${await until.inputValue()}T12:00:00Z`).getUTCDay()).toBe(6);
  await from.fill("2026-12-20");
  await until.fill("2026-12-19");
  await dialog.getByRole("button", { name: "Auto-assign", exact: true }).click();
  await dialog.getByRole("alert").getByText("Until must be on or after From.").waitFor();

  await from.fill(date);
  await until.fill(date);
  const request = overseer.waitForRequest((entry) => entry.url().endsWith("/assignments/weekly"));
  await dialog.getByRole("button", { name: "Auto-assign", exact: true }).click();
  expect((await request).postDataJSON()).toMatchObject({ household, from: fromBoundary, until: untilBoundary });
  const notice = calendar.getByRole("status").filter({ hasText: "task assigned successfully" });
  await notice.getByText("1 task assigned successfully.", { exact: true }).waitFor();
  await notice.getByText("1 task unassigned:", { exact: true }).waitFor();
  const label = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric",
  }).format(new Date(uncovered.start));
  await notice.getByText(`${title} — ${label}`, { exact: true }).waitFor();
  expect(await week.innerText()).toBe(displayedWeek);
  const { tasks: refreshed } = await post(overseer.request, "/assignments/schedule", {
    household, from: fromBoundary, until: untilBoundary,
  });
  expect(refreshed).toEqual(expect.arrayContaining([
    expect.objectContaining({ task: manual, source: "MANUAL", interval: original }),
    expect.objectContaining({ task: automatic, source: "AUTO", interval: covered }),
    expect.objectContaining({ task: unassigned, assignee: null, source: null }),
  ]));
  await calendar.getByText("Auto", { exact: true }).waitFor();
  expect(await calendar.getByText("Manual", { exact: true }).count()).toBeGreaterThan(0);
  const unassignedNote = calendar.getByRole("button", { name: /Wash the dishes.*Unassigned/ });
  await unassignedNote.waitFor();
  expect(await unassignedNote.locator(".assignment-label").count()).toBe(0);
  await notice.getByRole("button", { name: "Dismiss notification" }).click();
  await notice.waitFor({ state: "hidden" });

  await toolbar.getByRole("button", { name: "Auto-assign" }).click();
  await from.fill("2099-01-01");
  await until.fill("2099-01-01");
  await dialog.getByRole("button", { name: "Auto-assign", exact: true }).click();
  const empty = calendar.getByRole("status").filter({ hasText: "0 tasks assigned successfully." });
  await empty.getByText("0 tasks unassigned.", { exact: true }).waitFor();
  expect(await week.innerText()).toBe(displayedWeek);

  await toolbar.getByRole("button", { name: "Auto-assign" }).click();
  const failure = Promise.withResolvers<void>();
  await overseer.route("**/assignments/weekly", async (route) => {
    await failure.promise;
    await route.abort("failed");
  });
  await dialog.getByRole("button", { name: "Auto-assign", exact: true }).click();
  try {
    expect(await dialog.getByRole("button", { name: "Assigning…" }).isDisabled()).toBe(true);
    expect(await from.isDisabled()).toBe(true);
  } finally {
    failure.resolve();
  }
  await dialog.getByRole("alert").getByText(/Could not confirm automatic assignment/).waitFor();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await dialog.waitFor({ state: "hidden" });

  await resident.goto(`${origin}/calendar#everyone`);
  const residentCalendar = resident.getByRole("region", { name: "Household weekly calendar" });
  await residentCalendar.getByText("Manual", { exact: true }).first().waitFor();
  expect(await residentCalendar.getByRole("button", { name: "Auto-assign" }).count()).toBe(0);
});

test("marks Home active in setup and lets a resident share their username to join", async () => {
  const page = await newPage();
  const username = `new-${crypto.randomUUID().slice(0, 8)}`;
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await post(page.request, "/user/register", {
    username,
    password: "browser-test-password",
  });
  await page.goto(`${origin}/home`);
  await page.waitForURL(`${origin}/new`);
  await page.getByRole("heading", { name: "Join a Household" }).waitFor();
  await page.getByRole("button", { name: "Copy username" }).click();
  await page.getByRole("button", { name: "Copied", exact: true }).waitFor();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(username);
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  const home = nav.getByRole("button", { name: "Home", exact: true });
  const me = nav.getByRole("button", { name: "Me", exact: true });
  expect(await home.getAttribute("aria-current")).toBe("page");
  expect(await me.getAttribute("aria-current")).toBeNull();
  await me.click();
  await page.waitForURL(`${origin}/me`);
  expect(await me.getAttribute("aria-current")).toBe("page");
  await page.evaluate(() => navigator.clipboard.writeText(""));
  await page.getByRole("button", { name: "Copy username" }).click();
  await page.getByRole("status").getByText("Username copied.").waitFor();
  const copiedUsername = await page.evaluate(() => navigator.clipboard.readText());
  expect(copiedUsername).toBe(username);
  await home.click();
  await page.waitForURL(`${origin}/new`);
  expect(await home.getAttribute("aria-current")).toBe("page");

  const overseer = await newPage();
  await post(overseer.request, "/user/register", { username: `owner-${username}`, password: "browser-test-password" });
  await post(overseer.request, "/households/create", { name: "Username test household" });
  await overseer.goto(`${origin}/home`);
  await overseer.getByLabel("Add member by username").fill(` ${copiedUsername} `);
  await overseer.getByRole("button", { name: "Add member", exact: true }).click();
  await overseer.getByRole("status").getByText("Added them to the household.").waitFor();
  await page.getByRole("button", { name: "Check Again" }).click();
  await page.waitForURL(`${origin}/home`);
});

test("serves production routes and assets without sending HTML for missing API paths", async () => {
  const page = await newPage();
  for (const path of [
    "/", "/home", "/new", "/households/new", "/households/members", "/calendar", "/catalog",
    "/me", "/me/availability", "/me/preferences", "/swaps", "/sign-in", "/register",
    "/tasks/task-1", "/tasks/task-1/photo", "/tasks/task-1/baseline", "/tasks/task-1/swap",
    "/tasks/task-1/submissions/photo-1", "/tasks/task-1/submissions/photo-1/photo",
    "/home/", "/new/", "/tasks/task-1/swap/",
  ]) {
    const response = await page.request.get(origin + path);
    expect(response.status(), path).toBe(200);
    expect(response.headers()["content-type"], path).toContain("text/html");
  }

  const index = await page.request.get(origin + "/home");
  expect(index.headers()["cache-control"]).toBe("no-cache");
  const html = await index.text();
  const assets = Array.from(html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g), (match) => match[1]);
  expect(assets.length).toBeGreaterThan(0);
  for (const path of assets) {
    const response = await page.request.get(origin + path);
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toContain("immutable");
    expect((await page.request.head(origin + path)).status()).toBe(200);
  }

  for (const path of ["/assets/missing.js", "/unknown"]) {
    const response = await page.request.get(origin + path);
    expect(response.status()).toBe(404);
    expect(response.headers()["content-type"] ?? "").not.toContain("text/html");
  }

  const missingEndpoint = await page.request.post(origin + "/api/unknown", { data: {} });
  expect(missingEndpoint.status()).toBe(404);
  expect(missingEndpoint.headers()["content-type"]).toContain("application/json");

  const health = await page.request.get(origin + "/health");
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ status: "ok" });

  await page.goto(origin + "/calendar/?source=bookmark#everyone");
  await page.getByRole("heading", { name: "Sign in", exact: true }).waitFor();
  expect(new URL(page.url()).searchParams.get("next")).toBe("/calendar?source=bookmark#everyone");
});
