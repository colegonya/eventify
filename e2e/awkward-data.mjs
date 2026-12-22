import { testRedis } from "./support.mjs";

// Data that is allowed but hard to lay out: names at their longest, one word
// with nowhere to break, a crowded day, events that cross a semester's edge,
// and amounts at the far ends.

const fill = (text, length) => text.repeat(Math.ceil(length / text.length)).slice(0, length).trim();
export const LONG_NAME = fill("The Annual Spring Philanthropy Gala and Silent Auction ", 120);
export const ONE_WORD = fill("Supercalifragilistic", 120);

// Far from the setup project's semester, so no other test sees these dates.
export const AWKWARD = {
  id: "e2e-awkward",
  label: fill("Spring and Summer Terms Combined ", 60),
  startDate: "2030-01-10",
  endDate: "2030-05-20",
  maxBudgetCents: 1000000,
  sortOrder: 9000,
};
export const NEIGHBOR = {
  id: "e2e-neighbor",
  label: "Awkward Neighbor",
  startDate: "2030-05-21",
  endDate: "2030-08-01",
  maxBudgetCents: 0,
  sortOrder: 9001,
};
export const CROWDED_DAY = "2030-03-15";

const categories = [
  { id: "e2e-long", label: fill("Interfraternity Council Sanctioned Service ", 60), color: "#0d9488" },
  { id: "e2e-word", label: fill("Wwwwwwwwww", 60), color: "#fef9c3" },
].map((category, i) => ({
  netsRevenue: false,
  excludeFromBudgetTotal: false,
  isOtherOrgCategory: false,
  sortOrder: 9000 + i,
  ...category,
}));

const paid = (amountCents) => [{ id: "paid", name: LONG_NAME, amountCents }];

const event = (id, name, startDate, extra = {}) => ({
  id: `e2e-awkward-${id}`,
  semesterId: AWKWARD.id,
  name,
  category: "e2e-long",
  host: ONE_WORD,
  status: "confirmed",
  startDate,
  endDate: startDate,
  startTime: null,
  endTime: null,
  location: "",
  notes: "",
  expectedSpendCents: null,
  expectedSpendApproval: "pending",
  actualSpend: [],
  hostShareFraction: null,
  revenueCents: null,
  actualRevenueCents: null,
  drinkOrder: null,
  ...extra,
});

const events = [
  event("long", LONG_NAME, CROWDED_DAY, {
    startTime: "18:30",
    endTime: "23:59",
    location: ONE_WORD,
    notes: ONE_WORD,
    expectedSpendCents: 100000000,
    actualSpend: paid(100000000),
    hostShareFraction: 0.3333,
  }),
  event("word", ONE_WORD, CROWDED_DAY, { category: "e2e-word", startTime: "19:00", expectedSpendCents: 1 }),
  event("deleted-category", "Category is gone", "2030-03-20", { category: "not-a-category", expectedSpendCents: 0 }),
  event("across-months", "Across two months", "2030-03-29", { endDate: "2030-04-03" }),
  event("across-terms", "Across two terms", "2030-05-18", { endDate: "2030-05-23" }),
  event("overnight", "Overnight", "2030-03-16", { startTime: "22:00", endTime: "02:00" }),
  ...Array.from({ length: 12 }, (_, i) =>
    event(`crowd-${i}`, i % 3 ? `Crowded ${i}` : LONG_NAME, CROWDED_DAY, {
      startTime: i % 4 ? `${17 + (i % 4)}:00` : null,
      status: i % 2 ? "tentative" : "confirmed",
      expectedSpendCents: i * 777,
    }),
  ),
];

const markers = [LONG_NAME, ONE_WORD, "Finals"].map((label, i) => ({
  id: `e2e-awkward-${i}`,
  semesterId: AWKWARD.id,
  label,
  date: CROWDED_DAY,
}));

const contacts = [
  [LONG_NAME, LONG_NAME, "Not Reached Out"],
  [ONE_WORD, ONE_WORD, "Reached Out"],
  ["", "No org", "Responded/Meeting Set"],
].map(([org, position, status], i) => ({
  id: `e2e-awkward-${i}`,
  semesterId: AWKWARD.id,
  org,
  position,
  status,
  phone: "(555) 010-0100",
  meetingDate: i ? "2026-01-05" : null,
  notes: i ? "" : LONG_NAME.repeat(10),
  sortOrder: i,
}));

const equipment = [ONE_WORD, LONG_NAME].map((name, i) => ({
  id: `e2e-awkward-${i}`,
  name,
  priority: i,
  link: `https://example.com/${ONE_WORD}`,
  notes: "",
  expectedCostCents: 100000000,
  expectedCostApproval: "pending",
  actualSpend: paid(100000000),
  purchasedSemesterId: AWKWARD.id,
  sortOrder: 9000 + i,
}));

const drinkGroup = { id: "e2e-awkward", label: fill(ONE_WORD, 60), sortOrder: 9000 };
const drinkItem = {
  id: "e2e-awkward",
  groupId: drinkGroup.id,
  name: fill(LONG_NAME, 60),
  price: "9999.99",
  sortOrder: 9000,
};

const shared = {
  "v2:semesters": [AWKWARD, NEIGHBOR],
  "v2:categories": categories,
  "v2:equipment": equipment,
  "v2:drinkGroups": [drinkGroup],
  "v2:drinkItems": [drinkItem],
};
const own = { events, markers, contacts };

const byId = (records) => Object.fromEntries(records.map((record) => [record.id, record]));

export async function addAwkwardData() {
  const batch = testRedis().multi();
  for (const [key, records] of Object.entries(shared)) batch.hset(key, byId(records));
  for (const [kind, records] of Object.entries(own)) batch.hset(`v2:${kind}:${AWKWARD.id}`, byId(records));
  batch.hset("v2:semesterNotes", { [AWKWARD.id]: { text: `${ONE_WORD}${ONE_WORD}\n${LONG_NAME.repeat(20)}` } });
  await batch.exec();
}

export async function removeAwkwardData() {
  const batch = testRedis().multi();
  for (const [key, records] of Object.entries(shared)) batch.hdel(key, ...records.map((r) => r.id));
  for (const kind of Object.keys(own)) batch.del(`v2:${kind}:${AWKWARD.id}`);
  batch.hdel("v2:semesterNotes", AWKWARD.id);
  await batch.exec();
}
