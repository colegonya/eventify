import { test, expect } from "@playwright/test";
import { isoDaysFromToday, uniqueName } from "./support.mjs";

const today = isoDaysFromToday(0);
const month = today.slice(0, 7);

test("quick add saves an event from a day on the calendar", async ({ page }) => {
  const name = uniqueName("E2E Quick");
  await page.goto(`/calendar?month=${month}`);
  await page.getByRole("button", { name: `Add event on ${today}` }).click();

  const quick = page.getByRole("dialog", { name: "Quick add event" });
  await quick.getByLabel("Title").fill(name);
  await quick.getByLabel("Starts").fill("19:00");
  await quick.getByRole("button", { name: "Save" }).click();
  await expect(quick).toBeHidden();
  await expect(page.getByRole("button", { name })).toBeVisible();

  // The same event is on the hours in Day view.
  await page.goto(`/calendar?view=day&day=${today}`);
  await page.getByRole("button", { name }).click();
  await expect(page.getByRole("complementary", { name: "Event details" })).toContainText("7 PM");
});

test("More options carries what was typed into the full editor", async ({ page }) => {
  await page.goto(`/calendar?month=${month}`);
  await page.getByRole("button", { name: `Add event on ${today}` }).click();
  const quick = page.getByRole("dialog", { name: "Quick add event" });
  await quick.getByLabel("Title").fill("E2E carried over");
  await quick.getByLabel("Expected spend ($)").fill("42");
  await quick.getByRole("button", { name: "More options" }).click();

  const dialog = page.getByRole("dialog", { name: "Add Event" });
  await expect(dialog.getByLabel("Name", { exact: true })).toHaveValue("E2E carried over");
  await expect(dialog.getByLabel("Expected spend ($)")).toHaveValue("42");
  await expect(dialog.getByLabel("Start date")).toHaveValue(today);

  // A carried-over title isn't thrown away without asking.
  await page.keyboard.press("Escape");
  await expect(dialog.getByText("Discard your changes?")).toBeVisible();
});

test("switching a category off hides its events", async ({ page }) => {
  const name = uniqueName("E2E Filtered");
  await page.goto(`/calendar?month=${month}`);
  await page.getByRole("button", { name: `Add event on ${today}` }).click();
  const quick = page.getByRole("dialog", { name: "Quick add event" });
  await quick.getByLabel("Title").fill(name);
  await quick.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name })).toBeVisible();

  await page.getByRole("checkbox", { name: "Mixer" }).uncheck();
  await expect(page.getByRole("button", { name })).toHaveCount(0);
});

test("pointing at an event changes how it looks in every view", async ({ page }) => {
  const name = uniqueName("E2E Hover");
  await page.goto(`/calendar?month=${month}`);
  await page.getByRole("button", { name: `Add event on ${today}` }).click();
  const quick = page.getByRole("dialog", { name: "Quick add event" });
  await quick.getByLabel("Title").fill(name);
  await quick.getByRole("button", { name: "Save" }).click();
  await expect(quick).toBeHidden();

  for (const view of [`month=${month}`, `view=week&week=${today}`, `view=day&day=${today}`]) {
    await page.goto(`/calendar?${view}`);
    const event = page.getByTitle(name);
    await expect(event).toHaveCSS("box-shadow", "none");
    await event.hover();
    await expect(event).not.toHaveCSS("box-shadow", "none");
  }
});

test("Day view shows one day on a computer", async ({ page }) => {
  await page.goto("/calendar?view=day&day=2027-03-10");
  await expect(page.getByRole("button", { name: "Add event on 2027-03-10" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add event on 2027-03-11" })).toBeHidden();
  await expect(page.getByRole("heading", { level: 2, name: "Wednesday, March 10" })).toBeVisible();
});
