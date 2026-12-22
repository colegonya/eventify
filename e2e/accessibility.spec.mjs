import { test, expect } from "@playwright/test";
import { expectAccessible } from "./support.mjs";

const PATHS = ["/calendar", "/calendar?view=week", "/calendar?new=1", "/budget", "/contacts", "/notes", "/categories", "/drinks", "/settings"];

for (const path of PATHS) {
  test(`no accessibility problems: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    if (path.includes("new=1")) {
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      // Mid-fade colors read as low contrast.
      await dialog.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
    }
    await expectAccessible(page, path);
  });
}
