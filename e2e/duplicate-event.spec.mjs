import { test, expect } from "@playwright/test";
import { expectAccessible, isoDaysFromToday, testRedis, uniqueName } from "./support.mjs";

const NEXT = {
  id: "e2e-copy-next",
  label: "E2E Copy Next",
  startDate: isoDaysFromToday(200),
  endDate: isoDaysFromToday(300),
  maxBudgetCents: 200000,
  sortOrder: Number.MAX_SAFE_INTEGER,
};

test.beforeEach(async () => {
  await testRedis().hset("v2:semesters", { [NEXT.id]: NEXT });
});

test.afterEach(async () => {
  await testRedis().hdel("v2:semesters", NEXT.id);
  await testRedis().del(`v2:events:${NEXT.id}`);
});

test("duplicating an event files the copy in the next semester and leaves the original alone", async ({ page }) => {
  const name = uniqueName("E2E Formal");
  const month = isoDaysFromToday(0).slice(0, 7);
  const dialog = page.getByRole("dialog");

  await page.goto(`/calendar?month=${month}`);
  await page.getByRole("button", { name: "Add event", exact: true }).click();
  await dialog.getByLabel("Name", { exact: true }).fill(name);
  await dialog.getByLabel("Start date").fill(isoDaysFromToday(0));
  await dialog.getByLabel("Expected spend ($)").fill("800");
  await dialog.getByLabel("Notes").fill("Book the bus early");
  await dialog.getByText("Confirmed", { exact: true }).click();
  await dialog.getByRole("button", { name: "Save event" }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name }).click();
  await dialog.getByRole("button", { name: "Duplicate event" }).click();
  await expect(dialog.getByRole("heading", { name: "Duplicate Event" })).toBeVisible();
  await expect(dialog.getByLabel("Start date")).toBeFocused();
  await expect(dialog.getByLabel("Name", { exact: true })).toHaveValue(name);
  await expectAccessible(page, "the duplicate editor");

  // It can't be saved until it has a date of its own.
  await dialog.getByRole("button", { name: "Save event" }).click();
  await expect(dialog).toBeVisible();
  const date = isoDaysFromToday(210);
  await dialog.getByLabel("Start date").fill(date);
  await expect(dialog.getByText(`This date is in ${NEXT.label}`)).toBeVisible();
  await dialog.getByRole("button", { name: "Save event" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(`in ${NEXT.label}`)).toBeVisible();

  const copies = Object.values((await testRedis().hgetall(`v2:events:${NEXT.id}`)) ?? {});
  expect(copies).toHaveLength(1);
  expect(copies[0]).toMatchObject({
    name,
    semesterId: NEXT.id,
    startDate: date,
    endDate: date,
    status: "tentative",
    expectedSpendCents: 80000,
    notes: "Book the bus early",
  });

  await page.reload();
  await page.getByRole("button", { name }).click();
  await expect(dialog.getByRole("radio", { name: "Confirmed" })).toBeChecked();
  await expect(dialog.getByLabel("Start date")).toHaveValue(isoDaysFromToday(0));
});
