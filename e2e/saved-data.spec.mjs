import { test, expect } from "@playwright/test";
import { E2E_PASSCODE, E2E_SERVER_ENV } from "./env.mjs";
import { isoDaysFromToday, testRedis, uniqueName } from "./support.mjs";

// Everything an officer can save, checked in two places: the record in Redis,
// and the page after a reload. Events, contacts and notes have specs of their own.

const redis = testRedis();
const records = async (key) => Object.values((await redis.hgetall(key)) ?? {});
const find = async (key, test) => (await records(key)).find(test);
const saved = (page) => expect(page.getByText("Saved", { exact: true })).toBeVisible();

async function currentSemester() {
  return find("v2:semesters", (s) => s.label === "E2E Semester");
}

async function addEvent(fields) {
  const semester = await currentSemester();
  const id = uniqueName("e2e-saved").replaceAll(" ", "-");
  const category = await find("v2:categories", (c) => !c.isOtherOrgCategory);
  const { chapterName } = await redis.get("branding");
  const event = {
    id,
    semesterId: semester.id,
    name: uniqueName("Saved Event"),
    category: category.id,
    host: chapterName,
    status: "confirmed",
    startDate: isoDaysFromToday(3),
    endDate: isoDaysFromToday(3),
    startTime: "19:00",
    endTime: "22:00",
    location: "",
    notes: "",
    expectedSpendCents: null,
    expectedSpendApproval: "pending",
    actualSpend: [],
    ...fields,
  };
  await redis.hset(`v2:events:${semester.id}`, { [id]: event });
  return event;
}

test("equipment saves, changes and deletes", async ({ page }) => {
  const name = uniqueName("Speaker");
  await page.goto("/budget");
  await page.getByRole("button", { name: "+ Add item" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByLabel("Expected cost ($)").fill("125.50");
  await dialog.getByRole("button", { name: "Save item" }).click();
  await expect(dialog).toHaveCount(0);
  expect(await find("v2:equipment", (e) => e.name === name)).toMatchObject({ expectedCostCents: 12550 });

  await page.reload();
  await page.getByRole("button", { name }).filter({ visible: true }).click();
  await expect(dialog.getByLabel("Expected cost ($)")).toHaveValue("125.50");
  await dialog.getByRole("button", { name: "+ Add line item" }).click();
  await dialog.getByLabel("Line item amount").fill("99.99");
  await dialog.getByRole("button", { name: "Save item" }).click();
  await expect(dialog).toHaveCount(0);
  const bought = await find("v2:equipment", (e) => e.name === name);
  expect(bought.actualSpend).toEqual([expect.objectContaining({ amountCents: 9999 })]);
  expect(bought.purchasedSemesterId).toBe((await currentSemester()).id);

  await page.getByRole("button", { name }).filter({ visible: true }).click();
  await dialog.getByRole("button", { name: "Delete item" }).click();
  await dialog.getByRole("button", { name: "Confirm delete" }).click();
  await expect(dialog).toHaveCount(0);
  expect(await find("v2:equipment", (e) => e.name === name)).toBeUndefined();
});

test("recording spend adds the payment to the event", async ({ page }) => {
  const event = await addEvent({ expectedSpendCents: 20000 });
  await page.goto("/budget");
  await page.getByRole("button", { name: `Record spend for ${event.name}` }).filter({ visible: true }).click();
  await page.getByLabel("Paid ($)").filter({ visible: true }).fill("45.25");
  await page.getByLabel("For (optional)").filter({ visible: true }).fill("Ice");
  await page.getByRole("button", { name: "Save", exact: true }).filter({ visible: true }).last().click();
  await expect(page.getByText("✓ Saved").filter({ visible: true })).toBeVisible();

  const stored = await redis.hget(`v2:events:${event.semesterId}`, event.id);
  expect(stored.expectedSpendCents).toBe(20000);
  expect(stored.actualSpend).toEqual([expect.objectContaining({ name: "Ice", amountCents: 4525 })]);
  await page.reload();
  await expect(page.getByText("$45.25").filter({ visible: true }).first()).toBeVisible();

  // With a balance left the row still asks; once covered it only offers more.
  await page.getByRole("button", { name: `Record spend for ${event.name}` }).filter({ visible: true }).click();
  await page.getByLabel("Paid ($)").filter({ visible: true }).fill("154.75");
  await page.getByRole("button", { name: "Save", exact: true }).filter({ visible: true }).last().click();
  await expect(page.getByRole("button", { name: `Add payment for ${event.name}` }).filter({ visible: true })).toHaveText("Add payment");
});

test("a calendar marker saves, and a half-filled one says what's missing", async ({ page }) => {
  const label = uniqueName("Homecoming");
  await page.goto("/calendar");
  await page.getByRole("button", { name: "Markers" }).filter({ visible: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "+ Add marker" }).click();
  await dialog.getByLabel("Marker label").last().fill(label);
  await expect(dialog.getByText("Add a date to save the new marker.")).toBeVisible();
  await dialog.getByLabel("Marker date").last().fill(isoDaysFromToday(0));
  await saved(dialog);

  const key = `v2:markers:${(await currentSemester()).id}`;
  expect(await find(key, (m) => m.label === label)).toMatchObject({ date: isoDaysFromToday(0) });
  await page.reload();
  await expect(page.getByText(label).filter({ visible: true }).first()).toBeVisible();

  await page.getByRole("button", { name: "Markers" }).filter({ visible: true }).click();
  await dialog.getByRole("button", { name: `Remove ${label}` }).click();
  await saved(dialog);
  expect(await find(key, (m) => m.label === label)).toBeUndefined();
});

test("a drink group, its item and an autofill quantity save", async ({ page }) => {
  const group = uniqueName("Seltzer");
  const item = uniqueName("Lime");
  await page.goto("/drinks");
  await page.getByRole("button", { name: "+ Add group" }).click();
  await page.getByLabel("Group name").last().fill(group);
  await page.getByRole("button", { name: "+ Add item" }).last().click();
  await page.getByLabel("Item name").last().fill(item);
  await page.getByLabel(/^Price per unit/).last().fill("18.75");
  await saved(page);
  const storedGroup = await find("v2:drinkGroups", (g) => g.label === group);
  const storedItem = await find("v2:drinkItems", (i) => i.name === item);
  expect(storedItem.groupId).toBe(storedGroup.id);
  expect(Number(storedItem.price)).toBe(18.75);

  await page.reload();
  const quantity = page.getByLabel(new RegExp(`^${item} typical quantity`)).first();
  if (!(await quantity.isVisible())) await page.locator("main details summary").first().click();
  await quantity.fill("6");
  await saved(page);
  await expect
    .poll(async () => (await records("v2:drinkPresets")).some((preset) => preset[storedItem.id] === 6))
    .toBe(true);
});

test("a category saves with its flags, and removing it deletes it", async ({ page }) => {
  const label = uniqueName("Retreats");
  await page.goto("/categories");
  await page.getByRole("button", { name: "+ Add category" }).click();
  await page.getByLabel("Category name").last().fill(label);
  await page.getByLabel("Exclude from budget").last().check();
  await saved(page);
  expect(await find("v2:categories", (c) => c.label === label)).toMatchObject({
    excludeFromBudgetTotal: true,
    netsRevenue: false,
  });

  await page.reload();
  await expect(page.getByLabel("Exclude from budget").last()).toBeChecked();
  await page.getByRole("button", { name: `Remove ${label}` }).click();
  await saved(page);
  expect(await find("v2:categories", (c) => c.label === label)).toBeUndefined();
});

test("a semester can be added, changed and deleted along with its data", async ({ page }) => {
  const label = uniqueName("Term");
  await page.goto("/settings");
  const add = page.locator("form").filter({ has: page.getByRole("button", { name: "Add semester" }) });
  await add.getByRole("textbox").first().fill(label);
  await add.getByLabel("Starts").fill("2032-01-10");
  await add.getByLabel("Ends").fill("2032-05-20");
  await add.getByLabel("Max budget ($)").fill("1500.00");
  await add.getByRole("button", { name: "Add semester" }).click();
  await expect.poll(() => find("v2:semesters", (s) => s.label === label)).toMatchObject({
    startDate: "2032-01-10",
    endDate: "2032-05-20",
    maxBudgetCents: 150000,
  });
  const { id } = await find("v2:semesters", (s) => s.label === label);

  await page.goto("/settings");
  const row = page.locator("form").filter({ has: page.locator(`input[name="semesterId"][value="${id}"]`) }).first();
  await row.getByLabel("Max budget ($)").fill("2000.00");
  await row.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: `Saved ${label}` })).toBeVisible();
  expect((await redis.hget("v2:semesters", id)).maxBudgetCents).toBe(200000);

  await redis.hset(`v2:contacts:${id}`, { gone: { id: "gone", semesterId: id, position: "x", org: "" } });
  page.once("dialog", (dialog) => dialog.accept());
  await row.getByRole("button", { name: "Delete" }).click();
  await expect.poll(() => redis.hget("v2:semesters", id)).toBeNull();
  expect(await redis.exists(`v2:contacts:${id}`)).toBe(0);
});

test("dismissing the setup checklist sticks", async ({ page }) => {
  const before = await redis.get("onboardingChecklistDismissed");
  await redis.del("onboardingChecklistDismissed");
  await page.goto("/settings");
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByText("Finish setting up")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { level: 2, name: "Settings" })).toBeVisible();
  await expect(page.getByText("Finish setting up")).toHaveCount(0);
  if (!before) await redis.del("onboardingChecklistDismissed");
});

test("the export and the feed carry the event, and the feed needs its token", async ({ page, request }) => {
  const event = await addEvent({ name: uniqueName("Exported") });
  await page.goto("/calendar");
  // From the page, which has the session cookie.
  const file = await page.evaluate(async (semesterId) => {
    const response = await fetch(`/calendar/export?semester=${semesterId}`);
    return { type: response.headers.get("content-type"), text: await response.text() };
  }, event.semesterId);
  expect(file.type).toContain("text/calendar");
  expect(file.text).toContain(event.name);

  const url = `/api/feed/events?from=${isoDaysFromToday(-1)}&to=${isoDaysFromToday(10)}`;
  expect((await request.get(url)).status()).toBe(401);
  const feed = await request.get(url, {
    headers: { Authorization: `Bearer ${E2E_SERVER_ENV.EVENTIFY_FEED_TOKEN}` },
  });
  expect((await feed.json()).events.map((e) => e.name)).toContain(event.name);
});

test("changing the passcode signs everyone else out and the new one works", async ({ page, browser, baseURL }) => {
  const NEW_PASSCODE = "a-new-passcode";
  try {
    const other = await browser.newContext({ baseURL, storageState: await page.context().storageState() });
    const otherPage = await other.newPage();
    await otherPage.goto("/notes");
    await expect(otherPage).toHaveURL(/\/notes/);

    await page.goto("/settings");
    await page.getByLabel("New passcode").fill(NEW_PASSCODE);
    await page.getByLabel("Type it again").fill(NEW_PASSCODE);
    await page.getByRole("button", { name: "Change passcode" }).click();
    await expect(page.getByText("Passcode changed.")).toBeVisible();

    await otherPage.goto("/notes");
    await expect(otherPage).toHaveURL(/\/login/);
    await otherPage.getByLabel("Passcode").fill(E2E_PASSCODE);
    await otherPage.getByRole("button", { name: "Enter" }).click();
    await expect(otherPage.getByText("Incorrect passcode. Try again.")).toBeVisible();
    await otherPage.getByLabel("Passcode").fill(NEW_PASSCODE);
    await otherPage.getByRole("button", { name: "Enter" }).click();
    await expect(otherPage).not.toHaveURL(/\/login/);
    await other.close();
  } finally {
    // Back to SITE_PASSCODE, so the saved session the other tests use is good again.
    await redis.del("authPasscode");
  }
});
