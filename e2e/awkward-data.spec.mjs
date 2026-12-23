import { test, expect } from "@playwright/test";
import { addAwkwardData, AWKWARD, CROWDED_DAY, NEIGHBOR, removeAwkwardData } from "./awkward-data.mjs";

// Every page, filled with the longest names and biggest amounts the app
// accepts, at the sizes people use it. Nothing may run off the side.

const SIZES = {
  laptop: { width: 1280, height: 800 },
  tablet: { width: 768, height: 1024 },
  phone: { width: 375, height: 812 },
  "small phone": { width: 320, height: 640 },
};

const month = CROWDED_DAY.slice(0, 7);
const PAGES = {
  month: `/calendar?semester=${AWKWARD.id}&month=${month}`,
  week: `/calendar?semester=${AWKWARD.id}&view=week&week=${CROWDED_DAY}`,
  day: `/calendar?semester=${AWKWARD.id}&view=day&day=${CROWDED_DAY}`,
  "event editor": `/calendar?semester=${AWKWARD.id}&month=${month}&event=e2e-awkward-long`,
  budget: `/budget?semester=${AWKWARD.id}`,
  "budget without a cap": `/budget?semester=${NEIGHBOR.id}`,
  "equipment editor": `/budget?semester=${AWKWARD.id}&equipment=e2e-awkward-0`,
  contacts: `/contacts?semester=${AWKWARD.id}`,
  notes: `/notes?semester=${AWKWARD.id}`,
  drinks: "/drinks",
  categories: "/categories",
  settings: "/settings",
};

/**
 * Everything that sticks out: scroll areas that move sideways, content past
 * the screen's edge, and text spilling out of its own box. The phone
 * navigation is meant to scroll sideways, and a multi-day event's name is
 * written across its whole bar, with each day's piece cutting off the rest
 * ([data-clips]). A phone's week cuts its narrow markers off the same way.
 * Day view keeps the days either side out of sight, and inert, for a swipe.
 */
function findOverflow() {
  const width = document.documentElement.clientWidth;
  const describe = (el) =>
    `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40)}"`;
  const problems = [document.documentElement, document.querySelector("main")]
    .filter((el) => el.scrollWidth > el.clientWidth + 1)
    .map((el) => `${el.tagName.toLowerCase()} scrolls sideways: ${el.scrollWidth} in ${el.clientWidth}`);

  for (const el of document.querySelectorAll("header *, main *")) {
    const box = el.getBoundingClientRect();
    if (box.width <= 1 || box.height <= 1 || el.closest(".sr-only, [data-clips], [inert], nav")) continue;
    if (box.right > width + 1 || box.left < -1) problems.push(`${describe(el)} is off screen`);
    const style = getComputedStyle(el);
    const hasText = [...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
    const mayClip = style.display === "inline" || style.textOverflow === "ellipsis";
    if (hasText && !mayClip && !el.matches("textarea, select") && el.scrollWidth > el.clientWidth + 2) {
      problems.push(`${describe(el)} spills out of its box`);
    }
  }
  return problems;
}

test.beforeAll(addAwkwardData);
test.afterAll(removeAwkwardData);

for (const [size, viewport] of Object.entries(SIZES)) {
  test(`nothing runs off the side with awkward data: ${size}`, async ({ page }) => {
    test.setTimeout(90_000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
    await page.setViewportSize(viewport);

    for (const [name, path] of Object.entries(PAGES)) {
      await page.goto(path);
      await expect(page.locator("main h2").first()).toBeVisible();
      if (name.endsWith("editor")) await expect(page.getByRole("dialog")).toBeVisible();
      expect.soft(await page.evaluate(findOverflow), `${name} at ${size}`).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}

test("a crowded day in the month says how much isn't showing, and opens that day", async ({ page }) => {
  await page.goto(PAGES.month);
  // Twelve events, two more long ones, and three markers.
  const more = page.getByRole("link", { name: new RegExp(`more on ${CROWDED_DAY}`) });
  const hidden = Number((await more.textContent()).match(/\d+/)[0]);
  expect(hidden).toBeGreaterThan(8);

  await more.click();
  await expect(page).toHaveURL(new RegExp(`view=day&day=${CROWDED_DAY}`));
  for (const name of ["Crowded 1", "Crowded 11", "Finals"]) {
    await expect(page.getByText(name, { exact: true }).filter({ visible: true }).first()).toBeVisible();
  }
});

test("an event that crosses into the next semester shows in both, and saves to its own", async ({ page }) => {
  for (const semester of [AWKWARD, NEIGHBOR]) {
    await page.goto(`/calendar?semester=${semester.id}&month=2030-05`);
    await expect(page.getByRole("button", { name: /Across two terms/ }).first()).toBeVisible();
  }

  await page.getByRole("button", { name: /Across two terms/ }).first().click();
  const dialog = page.getByRole("dialog");
  const edit = dialog.getByRole("button", { name: /Edit/ });
  if (await edit.count()) await edit.first().click();
  await expect(page.locator('input[name="semesterId"]')).toHaveValue(AWKWARD.id);

  // It's in the other semester's budget, not this one's.
  await page.goto(PAGES["budget without a cap"]);
  await expect(page.getByText("Across two terms")).toHaveCount(0);
});
