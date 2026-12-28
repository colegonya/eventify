import { test, expect } from "@playwright/test";
import { isoDaysFromToday, testRedis, uniqueName } from "./support.mjs";

async function eventNamed(name) {
  const redis = testRedis();
  for (const key of await redis.keys("v2:events:*")) {
    const found = Object.values((await redis.hgetall(key)) ?? {}).find((e) => e.name === name);
    if (found) return found;
  }
  throw new Error(`No saved event named ${name}`);
}

test("the calendar and budget load at phone size", async ({ page }) => {
  await page.goto("/calendar");
  await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
  await expect(page.getByRole("navigation").getByRole("link", { name: "Calendar" })).toBeVisible();

  await page.getByRole("navigation").getByRole("link", { name: "Budget" }).click();
  await expect(page).toHaveURL(/\/budget/);
  await expect(page.getByText(/Expected Spend/i).first()).toBeVisible();
});

test("on a phone, Today brings today's column into view", async ({ page }) => {
  await page.goto("/calendar?month=2027-03");
  await page.getByRole("link", { name: "Today" }).click();
  await expect(page.locator("[data-today]")).toBeInViewport();
});

test("on a phone, the event editor fits the screen and Save is reachable without scrolling", async ({ page }) => {
  await page.goto("/calendar");
  await page.getByRole("button", { name: "Add event", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "+ Add line item" }).click();

  await expect(dialog.getByRole("button", { name: "Save event" })).toBeInViewport({ ratio: 1 });
  const remove = dialog.getByRole("button", { name: "Remove line item 1" });
  await remove.scrollIntoViewIfNeeded();
  const [form, button] = await Promise.all([dialog.locator("form").boundingBox(), remove.boundingBox()]);
  expect(button.x + button.width).toBeLessThanOrEqual(form.x + form.width);
});

test("on a phone, every button in an event's header fits on one row", async ({ page }) => {
  await page.goto("/calendar");
  await page.getByRole("button", { name: "Add event", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const name = uniqueName("E2E Phone header");
  await dialog.getByLabel("Name", { exact: true }).fill(name);
  await dialog.getByLabel("Start date").fill(isoDaysFromToday(0));
  await dialog.getByRole("button", { name: "Save event" }).click();
  await expect(dialog).toBeHidden();
  const event = await eventNamed(name);
  await page.goto(`/calendar?semester=${event.semesterId}&event=${event.id}`);

  await expect(dialog.getByRole("button", { name: "Duplicate event" })).toBeVisible();
  // All in one frame: the dialog slides up as it opens.
  const boxes = await dialog.getByRole("button", { name: /^(Close|Duplicate event|Delete event|Save event)$/ }).evaluateAll(
    (buttons) => buttons.map((button) => button.getBoundingClientRect().toJSON()),
  );
  expect(boxes).toHaveLength(4);
  const middles = boxes.map((b) => b.y + b.height / 2);
  expect(Math.max(...middles) - Math.min(...middles)).toBeLessThan(4);
  const save = boxes.at(-1);
  expect(save.x + save.width).toBeLessThanOrEqual(375);
});

/** A real finger, through the browser's own input, so scrolling competes for it. */
async function startSwipe(page, { from, to, y = 300, endY = y }) {
  const client = await page.context().newCDPSession(page);
  const send = (type, touchPoints) => client.send("Input.dispatchTouchEvent", { type, touchPoints });
  await send("touchStart", [{ x: from, y }]);
  for (let step = 1; step <= 8; step++) {
    await send("touchMove", [{ x: from + ((to - from) * step) / 8, y: y + ((endY - y) * step) / 8 }]);
  }
  return {
    async lift() {
      await send("touchEnd", []);
      await client.detach();
    },
  };
}

async function swipe(page, path) {
  const finger = await startSwipe(page, path);
  await finger.lift();
}

const heading = (page, name) => page.getByRole("heading", { level: 2, name });

test("on a phone, swiping turns the month, and scrolling or tapping doesn't", async ({ page }) => {
  await page.goto("/calendar?month=2027-03");
  await expect(heading(page, "March 2027")).toBeVisible();
  await swipe(page, { from: 300, to: 80 });
  await expect(heading(page, "April 2027")).toBeVisible();
  await swipe(page, { from: 80, to: 300 });
  await expect(heading(page, "March 2027")).toBeVisible();
  // From the list of the day's events, which scrolls by itself.
  await swipe(page, { from: 300, to: 80, y: 620 });
  await expect(heading(page, "April 2027")).toBeVisible();

  await swipe(page, { from: 200, to: 170, y: 400, endY: 200 });
  await page.getByRole("button", { name: "Show 2027-04-14" }).tap();
  await expect(page.getByText("Wednesday, April 14")).toBeVisible();
  await expect(heading(page, "April 2027")).toBeVisible();
});

test("on a phone, Day view shows two days, Week view all seven, and both swipe", async ({ page }) => {
  await page.goto("/calendar?view=day&day=2027-03-10");
  const column = (iso) => page.getByRole("button", { name: `Add event on ${iso}` });
  await expect(heading(page, "March 2027")).toBeVisible();
  await expect(column("2027-03-10")).toBeInViewport();
  await expect(column("2027-03-11")).toBeInViewport();

  // Partway through a swipe the days have moved and the hours haven't.
  const hour = page.locator("#calendar-grid").getByText("10 AM", { exact: true });
  const left = async (locator) => (await locator.boundingBox()).x;
  const before = { hour: await left(hour), first: await left(column("2027-03-10")), day: await left(column("2027-03-11")) };
  const finger = await startSwipe(page, { from: 300, to: 200, y: 450 });
  expect(await left(hour)).toBe(before.hour);
  expect(await left(column("2027-03-11"))).toBeCloseTo(before.day - 100, 0);

  // Letting go moves one day: the second becomes the first.
  await finger.lift();
  await expect(column("2027-03-12")).toBeInViewport({ ratio: 1 });
  await expect.poll(() => left(column("2027-03-11"))).toBeCloseTo(before.first, 0);
  await swipe(page, { from: 80, to: 300, y: 450 });
  await expect.poll(() => left(column("2027-03-10"))).toBeCloseTo(before.first, 0);

  // The strip goes to any day of the week, and swipes a week at a time.
  const [sunday, saturday] = ["Sunday, March 7", "Saturday, March 13"].map((name) => page.getByRole("link", { name }));
  expect(await left(sunday)).toBeLessThan(20);
  expect(await left(saturday)).toBeGreaterThan(300);
  await page.getByRole("link", { name: "Saturday, March 13" }).tap();
  await expect(column("2027-03-14")).toBeInViewport();
  const strip = await page.getByRole("link", { name: "Wednesday, March 10" }).boundingBox();
  await swipe(page, { from: 300, to: 80, y: strip.y + strip.height / 2 });
  await expect(column("2027-03-20")).toBeInViewport();

  await page.goto("/calendar?view=week&week=2027-03-10");
  await expect(heading(page, "Mar 7 - 13, 2027")).toBeVisible();
  for (const iso of ["2027-03-07", "2027-03-13"]) await expect(column(iso)).toBeInViewport({ ratio: 1 });
  const week = { hour: await left(hour), sunday: await left(column("2027-03-07")), saturday: await left(column("2027-03-13")) };

  // The hours stay still here too, and nothing scrolls sideways under the swipe.
  const push = () => page.locator("#calendar-grid").evaluate((el) => (el.scrollLeft = el.scrollWidth));
  const drag = await startSwipe(page, { from: 300, to: 200, y: 450 });
  await push();
  expect(await left(hour)).toBe(week.hour);
  expect(await left(column("2027-03-13"))).toBeCloseTo(week.saturday - 100, 0);
  await drag.lift();
  await push();
  await expect(heading(page, "Mar 14 - 20, 2027")).toBeVisible();
  expect(await left(hour)).toBe(week.hour);
  await expect.poll(() => left(column("2027-03-14"))).toBeCloseTo(week.sunday, 0);
  await swipe(page, { from: 80, to: 300, y: 450 });
  await expect(heading(page, "Mar 7 - 13, 2027")).toBeVisible();
  await expect.poll(() => left(column("2027-03-07"))).toBeCloseTo(week.sunday, 0);
});

test("on a phone, a day swipe held and let go lands at once, even while the server is slow", async ({ page }) => {
  // The Saturday before a week that crosses into April.
  await page.goto("/calendar?view=day&day=2027-03-27");
  const column = (iso) => page.getByRole("button", { name: `Add event on ${iso}` });
  const left = async (iso) => Math.round((await column(iso).boundingBox()).x);
  await expect(column("2027-03-27")).toBeInViewport({ ratio: 1 });
  const rest = [await left("2027-03-27"), await left("2027-03-28")];

  const lands = async (first, second, name) => {
    // Well short of the second a swipe waits before giving up.
    await expect(page.locator('[aria-current="date"]')).toHaveAccessibleName(name, { timeout: 500 });
    await expect.poll(async () => [await left(first), await left(second)]).toEqual(rest);
  };
  const holdAndLetGo = async (path) => {
    const finger = await startSwipe(page, { y: 450, ...path });
    await page.waitForTimeout(600);
    await finger.lift();
  };

  // Every answer from the server waits, so the refresh after the first swipe
  // is still going during all the others.
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await page.route(
    (url) => url.searchParams.has("_rsc"),
    async (route) => {
      await held;
      await route.continue();
    },
  );
  const refreshing = page.waitForRequest((request) => request.url().includes("_rsc="));
  await swipe(page, { from: 300, to: 180, y: 450 });
  await lands("2027-03-28", "2027-03-29", "Sunday, March 28");
  await refreshing;

  const forward = { from: 300, to: 160 };
  const back = { from: 100, to: 240 };
  await holdAndLetGo(forward);
  await lands("2027-03-29", "2027-03-30", "Monday, March 29");
  await holdAndLetGo(back);
  await lands("2027-03-28", "2027-03-29", "Sunday, March 28");
  await holdAndLetGo(back); // Into the week before.
  await lands("2027-03-27", "2027-03-28", "Saturday, March 27");
  await holdAndLetGo({ from: 300, to: 260 }); // Too short to turn.
  await lands("2027-03-27", "2027-03-28", "Saturday, March 27");

  for (let i = 0; i < 4; i++) await swipe(page, { ...forward, y: 450 });
  await lands("2027-03-31", "2027-04-01", "Wednesday, March 31");
  await holdAndLetGo(forward); // Into the next month.
  await lands("2027-04-01", "2027-04-02", "Thursday, April 1");
  await expect(heading(page, "April 2027")).toBeVisible();

  release();
  await page.waitForTimeout(500);
  await lands("2027-04-01", "2027-04-02", "Thursday, April 1");
  await page.goBack();
  await lands("2027-03-31", "2027-04-01", "Wednesday, March 31");
});

test("on a phone, the day grid can't scroll sideways out of step with the strip", async ({ page }) => {
  await page.goto("/calendar?view=day&day=2027-04-30");
  const grid = page.locator("#calendar-grid");
  const left = async (iso) => Math.round((await page.getByRole("button", { name: `Add event on ${iso}` }).boundingBox()).x);
  await expect(page.locator('[aria-current="date"]')).toHaveAccessibleName("Friday, April 30");
  const rest = [await left("2027-04-30"), await left("2027-05-01")];

  // An iPhone scrolled the hidden days into view itself, by exactly one day.
  const push = () => grid.evaluate((el) => (el.scrollLeft = el.scrollWidth));
  await push();
  expect(await grid.evaluate((el) => el.scrollLeft)).toBe(0);
  expect([await left("2027-04-30"), await left("2027-05-01")]).toEqual(rest);

  const finger = await startSwipe(page, { from: 350, to: 60, y: 450 });
  await push();
  await finger.lift();
  await push();
  await expect(page.locator('[aria-current="date"]')).toHaveAccessibleName("Saturday, May 1");
  await expect.poll(async () => [await left("2027-05-01"), await left("2027-05-02")]).toEqual(rest);
});
