import { test, expect } from "@playwright/test";
import { testRedis } from "./support.mjs";

// A loading page has to be the shape of the page it stands in for, so nothing
// jumps when the data arrives. Compares the title, where the first row of
// panels sits, and how many are in it, before and after.

const PAGES = ["Budget", "Contacts", "Drinks", "Categories", "Settings", "Notes"];
const SIZES = { laptop: { width: 1440, height: 900 }, phone: { width: 375, height: 812 } };

const TIDY = {
  id: "e2e-tidy",
  label: "E2E Tidy",
  startDate: "2031-01-10",
  endDate: "2031-05-20",
  maxBudgetCents: 1000000,
  sortOrder: 9100,
};
const inTidy = (id, record) => ({ [id]: { id, semesterId: TIDY.id, ...record } });

test.beforeAll(async () => {
  const redis = testRedis();
  await redis.hset("v2:semesters", { [TIDY.id]: TIDY });
  await redis.set("onboardingChecklistDismissed", true);
  const { chapterName } = await redis.get("branding");
  await redis.hset(`v2:events:${TIDY.id}`, inTidy("e2e-tidy-event", {
    name: "Tidy Mixer",
    host: chapterName,
    category: Object.keys(await redis.hgetall("v2:categories"))[0],
    status: "confirmed",
    startDate: "2031-02-01",
    endDate: "2031-02-01",
    expectedSpendCents: 50000,
    actualSpend: [],
  }));
  await redis.hset(`v2:contacts:${TIDY.id}`, Object.assign({}, ...["Alpha", "Beta", "Gamma"].map((org, i) =>
    inTidy(`e2e-tidy-${i}`, { org, position: "Chair", status: "Reached Out", phone: "", meetingDate: null, notes: "", sortOrder: i }),
  )));
});

test.afterAll(async () => {
  const redis = testRedis();
  await redis.hdel("v2:semesters", TIDY.id);
  await redis.del(`v2:events:${TIDY.id}`, `v2:contacts:${TIDY.id}`);
});

/**
 * Holds back page data until released, the copies the tabs load ahead included,
 * the way a click straight after a slow page load would find them. Prefetches
 * of a page's outline go through: they carry the skeleton.
 */
async function holdPages(page) {
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await page.route(
    (url) => url.searchParams.has("_rsc"),
    async (route) => {
      if (!route.request().headers()["next-router-prefetch"]) await held;
      await route.continue();
    },
  );
  return release;
}

/** The title's box, and the boxes of the panels in the first row. */
function measure() {
  const box = (el) => {
    const { x, y, width } = el.getBoundingClientRect();
    return { x: Math.round(x), y: Math.round(y), width: Math.round(width) };
  };
  const panels = [...document.querySelectorAll("main .rounded-xl.border")]
    .filter((el) => el.getClientRects().length && !el.parentElement.closest(".rounded-xl.border"))
    .map(box);
  return { title: box(document.querySelector("main h2")), firstRow: panels.filter((p) => p.y === panels[0].y) };
}

for (const [size, viewport] of Object.entries(SIZES)) {
  for (const name of PAGES) {
    test(`the ${name} skeleton matches the page: ${size}`, async ({ page }, testInfo) => {
      await page.setViewportSize(viewport);
      const release = await holdPages(page);
      await page.goto(`/calendar?semester=${TIDY.id}`);
      const nav = page.getByRole("navigation").filter({ visible: true });
      const link = nav.getByRole("link", { name, exact: true });
      if (!(await link.count())) await nav.getByText("More").click();
      // The skeleton comes with the prefetch, which starts once the link shows.
      await expect(link).toBeVisible();
      await page.waitForTimeout(700);
      await link.click();

      const skeleton = page.locator(`[data-skeleton="${name}"]`);
      await expect(skeleton).toBeVisible();
      const before = await page.evaluate(measure);
      await testInfo.attach("skeleton", { body: await page.screenshot(), contentType: "image/png" });
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${size}-a.png` });

      release();
      await expect(skeleton).toHaveCount(0);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${size}-b.png` });
      const after = await page.evaluate(measure);

      expect(before.title).toEqual(after.title);
      expect(before.firstRow.length).toBe(after.firstRow.length);
      before.firstRow.forEach((panel, i) => {
        expect(panel.x).toBe(after.firstRow[i].x);
        expect(panel.width).toBe(after.firstRow[i].width);
        expect(Math.abs(panel.y - after.firstRow[i].y), "panel moved down or up").toBeLessThanOrEqual(8);
      });
    });
  }
}
