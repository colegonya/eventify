import { test, expect } from "@playwright/test";
import { isoDaysFromToday, testRedis, uniqueName } from "./support.mjs";

// The tabs load each other's pages ahead of time, and the calendar loads the
// event editor's data, so neither click waits for the server. The page that
// shows first can be old, so it can't be edited until a new copy replaces it.

const tab = (page, name) => page.getByRole("navigation").filter({ visible: true }).getByRole("link", { name, exact: true });
// The pages loaded ahead, the editor's data, and a moment to store them.
async function loadAhead(page, path) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(700);
  await page.waitForLoadState("networkidle");
}

/** Holds back everything the server sends from here on, until released. */
async function holdServer(page) {
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await page.route(
    (url) => url.searchParams.has("_rsc") || url.pathname === "/calendar/editor-data",
    async (route) => {
      await held;
      await route.continue();
    },
  );
  return release;
}

async function currentSemester(page) {
  await page.goto("/notes");
  return page.locator('form input[name="semesterId"]').first().inputValue();
}

test("every tab opens without waiting for the server", async ({ page }) => {
  for (const name of ["Budget", "Contacts", "Notes", "Drinks", "Categories", "Settings"]) {
    await loadAhead(page, "/calendar");
    // Drinks, Categories and Settings load once the pointer is on their tab.
    await tab(page, name).hover();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
    const release = await holdServer(page);
    await tab(page, name).click();
    await expect(page.getByRole("heading", { level: 2, name, exact: true })).toBeVisible();
    await expect(page.locator("[data-skeleton]")).toHaveCount(0);
    release();
    await expect(page.locator("main [inert]")).toHaveCount(0);
    await page.unrouteAll({ behavior: "wait" });
  }
});

test("notes another officer changed can't be overwritten from a copy loaded ahead", async ({ page }) => {
  const redis = testRedis();
  const semesterId = await currentSemester(page);
  const before = await redis.hget("v2:semesterNotes", semesterId);
  const old = uniqueName("Old note");
  const changed = uniqueName("Changed by another officer");

  try {
    await redis.hset("v2:semesterNotes", { [semesterId]: { text: old } });
    await loadAhead(page, `/calendar?semester=${semesterId}`);
    await redis.hset("v2:semesterNotes", { [semesterId]: { text: changed } });

    const release = await holdServer(page);
    await tab(page, "Notes").click();
    const notes = page.locator('textarea[name="notes"]');
    await expect(notes).toHaveValue(old);
    await expect(page.locator("main [inert]")).toHaveCount(1);
    release();

    await expect(notes).toHaveValue(changed);
    await expect(page.locator("main [inert]")).toHaveCount(0);
    await notes.press("End");
    await notes.pressSequentially(" plus mine");
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();
    expect((await redis.hget("v2:semesterNotes", semesterId)).text).toBe(`${changed} plus mine`);
  } finally {
    if (before) await redis.hset("v2:semesterNotes", { [semesterId]: before });
    else await redis.hdel("v2:semesterNotes", semesterId);
  }
});

test("a contact another officer added shows after opening the tab", async ({ page }) => {
  const redis = testRedis();
  const semesterId = await currentSemester(page);
  const position = uniqueName("E2E Added elsewhere");
  try {
    await loadAhead(page, `/calendar?semester=${semesterId}`);
    await redis.hset(`v2:contacts:${semesterId}`, {
      "e2e-ahead": { id: "e2e-ahead", semesterId, org: "", position, status: "Reached Out", phone: "", meetingDate: null, notes: "", sortOrder: Date.now() },
    });
    await tab(page, "Contacts").click();
    await expect(page.locator(`input[name="contactPosition"][value="${position}"]`)).toBeVisible();
  } finally {
    await redis.hdel(`v2:contacts:${semesterId}`, "e2e-ahead");
  }
});

test("the event editor opens without waiting for the server", async ({ page }) => {
  await loadAhead(page, `/calendar?month=${isoDaysFromToday(0).slice(0, 7)}`);
  const release = await holdServer(page);
  await page.getByRole("button", { name: "Add event", exact: true }).click();
  await expect(page.getByRole("dialog").getByLabel("Name", { exact: true })).toBeVisible();
  release();
});
