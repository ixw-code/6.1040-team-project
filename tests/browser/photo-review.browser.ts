import { afterAll, afterEach, beforeAll, expect, test } from "bun:test";
import { chromium, type APIRequestContext, type Browser, type BrowserContextOptions, type Locator, type Page } from "playwright";
import { MongoClient } from "mongodb";
import { createServer } from "node:net";
import { baselinePng } from "../helpers/photoFixtures.ts";

let app: ReturnType<typeof Bun.spawn> | undefined;
let browser: Browser;
let mongo: MongoClient | undefined;
let database: string;
let origin: string;

beforeAll(async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Set MONGODB_URI to run the browser tests.");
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
  const password = "browser-test-password";
  const [, { user }] = await Promise.all([
    post(overseer.request, "/user/register", { username: `overseer-${suffix}`, password }),
    post(resident.request, "/user/register", { username, password }),
  ]);
  const { household } = await post(overseer.request, "/households/create", { name: "Photo test household" });
  await post(overseer.request, "/households/residents/add", { household, person: user });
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
  await post(overseer.request, "/assignments/set", {
    household,
    entries: [{ task, assignee: user }],
  });
  return { title, user, username, household };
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

  await openAvailability(overseer);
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

test("captures, compares, rejects, resubmits, and approves a real photo submission", async () => {
  const overseer = await newPage();
  const resident = await newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  const { title, user, username } = await setupTask(overseer, resident, true);
  await openTask(resident, title);
  const takePhoto = resident.getByRole("button", { name: "Take Photo" });
  await takePhoto.click();
  await capturePhoto(resident);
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
