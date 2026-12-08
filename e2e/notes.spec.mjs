import { test, expect } from "@playwright/test";
import { isoDaysFromToday, testRedis, uniqueName } from "./support.mjs";

const NEXT = {
  id: "e2e-notes-next",
  label: "E2E Notes Next",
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
  await testRedis().del("v2:semesterNotes");
});

const saved = (page) => page.getByText("Saved", { exact: true });

test("multi-line notes autosave and are still there after a reload", async ({ page }) => {
  const text = `${uniqueName("Book the formal venue")}\n\n- call the DJ\n- order shirts`;

  await page.goto("/notes");
  await page.getByLabel("Notes for E2E Semester").fill(text);
  await expect(saved(page)).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Notes for E2E Semester")).toHaveValue(text);
});

test("switching semesters shows that semester's notes", async ({ page }) => {
  await page.goto("/notes");
  await page.getByLabel("Notes for E2E Semester").fill("This term's notes");
  await expect(saved(page)).toBeVisible();

  await page.getByLabel("Select semester").selectOption(NEXT.label);
  const next = page.getByLabel(`Notes for ${NEXT.label}`);
  await expect(next).toHaveValue("");
  await next.fill("Next term's notes");
  await expect(saved(page)).toBeVisible();

  await page.getByLabel("Select semester").selectOption("E2E Semester");
  await expect(page.getByLabel("Notes for E2E Semester")).toHaveValue("This term's notes");
  await page.getByLabel("Select semester").selectOption(NEXT.label);
  await expect(next).toHaveValue("Next term's notes");
});
