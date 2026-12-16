import { describe, it, expect } from "vitest";
import { buildFeedEvents, parseFeedRange } from "@/lib/eventFeed";
import { daysBetween, isRealIsoDate } from "@/lib/dates";

const categories = new Map([
  ["social", { id: "social", label: "Social" }],
  ["other", { id: "other", label: "Other org", isOtherOrgCategory: true }],
]);
const base = { host: "Pike", notes: "secret", expectedSpendCents: 5000, revenueCents: 100, startTime: "20:00", endTime: "23:00" };
const range = { from: "2027-02-01", to: "2027-02-28" };

describe("buildFeedEvents", () => {
  it("keeps only confirmed events", () => {
    const events = [
      { ...base, id: "a", name: "Formal", category: "social", status: "confirmed", startDate: "2027-02-12", endDate: "2027-02-12" },
      { ...base, id: "b", name: "Maybe", category: "social", status: "tentative", startDate: "2027-02-13", endDate: "2027-02-13" },
    ];
    expect(buildFeedEvents(events, categories, range).map((e) => e.id)).toEqual(["a"]);
  });

  it("drops other orgs' events and events outside the range, keeps overlaps", () => {
    const events = [
      { ...base, id: "o", category: "other", status: "confirmed", startDate: "2027-02-10", endDate: "2027-02-10" },
      { ...base, id: "late", category: "social", status: "confirmed", startDate: "2027-03-01", endDate: "2027-03-01" },
      { ...base, id: "span", category: "social", status: "confirmed", startDate: "2027-01-30", endDate: "2027-02-02" },
    ];
    expect(buildFeedEvents(events, categories, range).map((e) => e.id)).toEqual(["span"]);
  });

  it("never includes notes or budget fields, and marks day-only events", () => {
    const [e] = buildFeedEvents(
      [{ ...base, id: "d", name: "Retreat", category: "social", status: "confirmed", startDate: "2027-02-05", endDate: "2027-02-06", startTime: null, endTime: null }],
      categories,
      range,
    );
    expect(Object.keys(e).sort()).toEqual(["allDay", "category", "endDate", "endTime", "host", "id", "name", "startDate", "startTime"]);
    expect(e).toMatchObject({ allDay: true, startTime: null, category: "Social" });
  });
});

describe("parseFeedRange", () => {
  const parse = (q) => parseFeedRange(new URLSearchParams(q), isRealIsoDate, daysBetween);
  it("accepts a normal range", () => {
    expect(parse("from=2027-02-01&to=2027-03-15")).toEqual({ from: "2027-02-01", to: "2027-03-15" });
  });
  it("rejects missing, fake, reversed and oversized ranges", () => {
    expect(parse("").error).toBeTruthy();
    expect(parse("from=2027-02-30&to=2027-03-01").error).toBeTruthy();
    expect(parse("from=2027-03-02&to=2027-03-01").error).toBeTruthy();
    expect(parse("from=2027-01-01&to=2028-01-01").error).toBeTruthy();
  });
});
