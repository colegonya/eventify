import { test, expect } from "@playwright/test";
import { testRedis } from "./support.mjs";

// Seeded rather than typed in: a week with a five-day marker, and a trip that
// starts inside it and runs past the end of the week.
const SEMESTER = {
  id: "e2e-bars",
  label: "E2E Bars",
  startDate: "2031-01-10",
  endDate: "2031-05-20",
  maxBudgetCents: 0,
  sortOrder: 99,
};
const EVENT = {
  id: "e2e-retreat",
  name: "E2E Retreat with a name far too long to fit in one day of the week",
  category: "retreat",
  status: "confirmed",
  startDate: "2031-03-27", // A Thursday.
  endDate: "2031-03-30",
  startTime: null,
  endTime: null,
  expectedSpendCents: 0,
  actualSpend: [],
  notes: "",
};
const MARKERS = ["24", "25", "26", "27", "28"].map((day) => ({
  id: `e2e-break-${day}`,
  date: `2031-03-${day}`,
  label: "E2E Break",
}));

test.beforeEach(async () => {
  const redis = testRedis();
  await redis.hset("v2:semesters", { [SEMESTER.id]: SEMESTER });
  await redis.hset(`v2:events:${SEMESTER.id}`, { [EVENT.id]: EVENT });
  await redis.hset(`v2:markers:${SEMESTER.id}`, Object.fromEntries(MARKERS.map((m) => [m.id, m])));
});

test.afterEach(async () => {
  const redis = testRedis();
  await redis.hdel("v2:semesters", SEMESTER.id);
  await redis.del(`v2:events:${SEMESTER.id}`, `v2:markers:${SEMESTER.id}`);
});

/** Checks the week's pieces, Thursday to Saturday, form one level, unbroken bar. */
async function expectOneBar(pieces) {
  await expect(pieces.first()).toBeVisible();
  const boxes = await pieces.evaluateAll((els) => els.slice(0, 3).map((el) => el.getBoundingClientRect().toJSON()));
  expect(boxes).toHaveLength(3);
  for (const [left, right] of [
    [boxes[0], boxes[1]],
    [boxes[1], boxes[2]],
  ]) {
    expect(Math.abs(left.top - right.top)).toBeLessThan(0.5);
    expect(Math.abs(left.right - right.left)).toBeLessThan(0.5);
  }
}

test("a multi-day event stays on one unbroken row in Month and Week view", async ({ page }) => {
  await page.goto(`/calendar?semester=${SEMESTER.id}&month=2031-03`);
  await expectOneBar(page.locator('.event-hover[title^="E2E Retreat"]'));

  await page.goto(`/calendar?semester=${SEMESTER.id}&view=week&week=2031-03-27`);
  await expectOneBar(page.locator('.event-hover[title^="E2E Retreat"]'));

  // The long name mustn't push Saturday off the screen.
  const grid = page.locator("#calendar-grid");
  expect(await grid.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
});
