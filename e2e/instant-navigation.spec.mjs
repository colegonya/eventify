import { test, expect } from "@playwright/test";

const heading = (page, name) => page.getByRole("heading", { level: 2, name });

/** Holds back everything the server sends for a page, until released. */
async function holdServer(page) {
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await page.route(
    (url) => url.searchParams.has("_rsc"),
    async (route) => {
      await held;
      await route.continue();
    },
  );
  return release;
}

test("moving within a semester doesn't wait for the server", async ({ page }) => {
  await page.goto("/calendar?month=2027-03");
  await expect(heading(page, "March 2027")).toBeVisible();
  const release = await holdServer(page);

  await page.getByRole("link", { name: "Next month" }).click();
  await expect(heading(page, "April 2027")).toBeVisible();
  await page.getByRole("link", { name: "Week", exact: true }).click();
  await expect(page.getByRole("link", { name: "Next week" })).toBeVisible();
  await expect(page).toHaveURL(/view=week/);

  await page.goBack();
  await expect(heading(page, "April 2027")).toBeVisible();
  release();
});
