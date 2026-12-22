import { test, expect } from "@playwright/test";

const heading = (page, name) => page.getByRole("heading", { level: 2, name });

test("the small month's arrows turn the big calendar in Month view", async ({ page }) => {
  await page.goto("/calendar?month=2027-03");
  // Faster than the page can follow, to check it ends on the last one asked for.
  await page.getByRole("button", { name: "Forward one month" }).click();
  await page.getByRole("button", { name: "Forward one month" }).click();
  await expect(heading(page, "May 2027")).toBeVisible();
  await expect(page.getByRole("link", { name: "May 2027" })).toBeVisible();

  await page.getByRole("button", { name: "Back one month" }).click();
  await expect(heading(page, "April 2027")).toBeVisible();
});

test("in Week view the small month looks ahead, and picking a date goes to its week", async ({ page }) => {
  await page.goto("/calendar?view=week&week=2027-03-10");
  await page.getByRole("button", { name: "Forward one month" }).click();
  await expect(page.getByRole("link", { name: "April 2027" })).toBeVisible();
  await expect(heading(page, "Mar 7 - 13, 2027")).toBeVisible();

  await page.getByRole("link", { name: "Wednesday, April 14" }).click();
  await expect(heading(page, "Apr 11 - 17, 2027")).toBeVisible();
});
