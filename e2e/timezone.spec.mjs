import { test, expect } from "@playwright/test";
import { testRedis, uniqueName } from "./support.mjs";

const todayIn = (timeZone) =>
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

test("setup records the browser's time zone, and the calendar marks today in it", async ({ page }) => {
  // The setup project runs as a browser in Los Angeles.
  await page.goto("/settings");
  await expect(page.getByLabel("Time zone")).toHaveValue("America/Los_Angeles");

  // Servers run on UTC, which is already tomorrow from 5pm Pacific. The
  // marker has to follow Pacific time whenever this runs.
  const today = todayIn("America/Los_Angeles");
  await page.goto(`/calendar?month=${today.slice(0, 7)}`);
  await expect(page.locator("[data-today]")).toHaveCount(1);
  await expect(page.locator("[data-today]")).toContainText(String(Number(today.slice(8, 10))));
});

test("changing the time zone in Settings is saved", async ({ page }) => {
  await page.goto("/settings");
  const zone = page.getByLabel("Time zone");
  const saved = page.getByRole("status").filter({ hasText: "Saved organization details" });
  await zone.selectOption("America/New_York");
  await page.getByRole("button", { name: "Save organization details" }).click();
  // The page is already on /settings, so wait for the save itself before reloading.
  await expect(saved).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Time zone")).toHaveValue("America/New_York");

  // Put it back for the rest of the suite.
  await page.getByLabel("Time zone").selectOption("America/Los_Angeles");
  await page.getByRole("button", { name: "Save organization details" }).click();
  // The page is already on /settings, so wait for the save itself before reloading.
  await expect(saved).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Time zone")).toHaveValue("America/Los_Angeles");
});

test("the calendar export follows the time zone in Settings", async ({ page }) => {
  const redis = testRedis();
  const all = async (key) => Object.values((await redis.hgetall(key)) ?? {});
  const semester = (await all("v2:semesters")).find((s) => s.label === "E2E Semester");
  const category = (await all("v2:categories")).find((c) => !c.isOtherOrgCategory);
  const id = uniqueName("e2e-zone").replaceAll(" ", "-");
  const key = `v2:events:${semester.id}`;
  await redis.hset(key, {
    [id]: {
      id,
      semesterId: semester.id,
      name: uniqueName("Zoned Event"),
      category: category.id,
      host: "E2E",
      status: "confirmed",
      startDate: "2026-10-24",
      endDate: "2026-10-24",
      startTime: "20:00",
      endTime: "22:00",
      location: "",
      notes: "",
      expectedSpendCents: null,
      expectedSpendApproval: "pending",
      actualSpend: [],
    },
  });
  const exportedStart = async () => {
    // From the page, which has the session cookie.
    const text = await page.evaluate(
      async (semesterId) => (await fetch(`/calendar/export?semester=${semesterId}`)).text(),
      semester.id,
    );
    return text.split(`UID:${id}@`)[1].match(/DTSTART:(\S+)/)[1];
  };
  const chooseZone = async (zone) => {
    await page.goto("/settings");
    await page.getByLabel("Time zone").selectOption(zone);
    await page.getByRole("button", { name: "Save organization details" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved organization details" })).toBeVisible();
  };

  // 8pm in Los Angeles is 03:00 UTC the next day; 8pm in New York is 00:00.
  await page.goto("/settings");
  expect(await exportedStart()).toBe("20261025T030000Z");
  try {
    await chooseZone("America/New_York");
    expect(await exportedStart()).toBe("20261025T000000Z");
  } finally {
    // Put things back for the rest of the suite.
    await chooseZone("America/Los_Angeles");
    await redis.hdel(key, id);
  }
});
