import { test, expect } from "@playwright/test";
import { isoDaysFromToday, testRedis } from "./support.mjs";

// The setup project's "E2E Semester" contains today. These add the terms on
// either side of it, the way a chapter's list looks after a few rollovers.
const PAST = {
  id: "e2e-past",
  label: "E2E Past",
  startDate: isoDaysFromToday(-300),
  endDate: isoDaysFromToday(-150),
  maxBudgetCents: 100000,
  sortOrder: -1, // Stored first, like any older semester.
};
const NEXT = {
  id: "e2e-next",
  label: "E2E Next",
  startDate: isoDaysFromToday(200),
  endDate: isoDaysFromToday(300),
  maxBudgetCents: 200000,
  sortOrder: Number.MAX_SAFE_INTEGER,
};

const openSemester = (page) => page.getByLabel("Select semester").locator("option:checked");

test.beforeEach(async () => {
  await testRedis().hset("v2:semesters", { [PAST.id]: PAST, [NEXT.id]: NEXT });
});

test.afterEach(async () => {
  await testRedis().hdel("v2:semesters", PAST.id, NEXT.id);
});

test("every page opens on the current semester, not the oldest", async ({ page }) => {
  for (const path of ["/calendar", "/budget", "/contacts", "/notes"]) {
    await page.goto(path);
    await expect(openSemester(page)).toHaveText("E2E Semester");
  }
});

test("the chosen semester stays chosen across tabs", async ({ page }) => {
  await page.goto("/calendar");
  await page.getByLabel("Select semester").selectOption("E2E Next");
  await expect(page).toHaveURL(/semester=e2e-next/);

  const nav = page.getByRole("navigation");
  // Drinks has no semester of its own, but passing through it keeps the choice.
  for (const tab of ["Budget", "Drinks", "Contacts", "Notes", "Calendar"]) {
    await nav.getByRole("link", { name: tab }).click();
    await expect(page).toHaveURL(new RegExp(`/${tab.toLowerCase()}\\?semester=e2e-next`));
    if (tab !== "Drinks") await expect(openSemester(page)).toHaveText("E2E Next");
  }
});

test("paging into the next semester's months switches to it, and Today comes back", async ({ page }) => {
  const [year, month] = NEXT.startDate.split("-").map(Number);
  const monthBefore = new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
  const semesters = await testRedis().hgetall("v2:semesters");
  const current = Object.values(semesters).find((s) => s.label === "E2E Semester");

  await page.goto(`/calendar?semester=${current.id}&month=${monthBefore}`);
  await expect(openSemester(page)).toHaveText("E2E Semester");
  await page.getByRole("link", { name: "Next month" }).click();
  await expect(openSemester(page)).toHaveText("E2E Next");

  await page.getByRole("button", { name: "Add event", exact: true }).click();
  await expect(page.getByRole("dialog").locator('input[name="semesterId"]')).toHaveValue(NEXT.id);
  await page.keyboard.press("Escape");

  await page.getByRole("link", { name: "Today" }).click();
  await expect(openSemester(page)).toHaveText("E2E Semester");
});

test("choosing a semester answers at once and shows a skeleton while it loads", async ({ page }) => {
  await page.goto("/calendar");
  await expect(openSemester(page)).toHaveText("E2E Semester");

  let release;
  const held = new Promise((resolve) => (release = resolve));
  await page.route(
    (url) => url.searchParams.has("_rsc"),
    async (route) => {
      await held;
      await route.continue();
    },
  );
  await page.getByLabel("Select semester").selectOption("E2E Next");
  await expect(openSemester(page)).toHaveText("E2E Next");
  await expect(page.getByText("Loading calendar")).toBeAttached();
  // A new event would still be filed under the semester being left.
  await expect(page.getByRole("button", { name: "Add event", exact: true })).toBeDisabled();

  release();
  await expect(page.getByText("Loading calendar")).toHaveCount(0);
  await expect(page).toHaveURL(/semester=e2e-next/);
  await expect(page.getByRole("button", { name: "Add event", exact: true })).toBeEnabled();
});
