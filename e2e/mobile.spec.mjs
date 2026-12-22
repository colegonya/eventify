import { test, expect } from "@playwright/test";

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
  await page.getByRole("link", { name: "Saturday, March 13" }).tap();
  await expect(column("2027-03-14")).toBeInViewport();
  const strip = await page.getByRole("link", { name: "Wednesday, March 10" }).boundingBox();
  await swipe(page, { from: 300, to: 80, y: strip.y + strip.height / 2 });
  await expect(column("2027-03-20")).toBeInViewport();

  await page.goto("/calendar?view=week&week=2027-03-10");
  await expect(heading(page, "Mar 7 - 13, 2027")).toBeVisible();
  for (const iso of ["2027-03-07", "2027-03-13"]) await expect(column(iso)).toBeInViewport({ ratio: 1 });
  await swipe(page, { from: 300, to: 80, y: 450 });
  await expect(heading(page, "Mar 14 - 20, 2027")).toBeVisible();
  await swipe(page, { from: 80, to: 300, y: 450 });
  await expect(heading(page, "Mar 7 - 13, 2027")).toBeVisible();
});
