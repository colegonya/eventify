import { describe, it, expect } from "vitest";
import { computeConflicts } from "@/lib/conflicts";

const event = (overrides) => ({
  startDate: "2026-10-30",
  endDate: "2026-10-30",
  startTime: null,
  endTime: null,
  host: "Pike",
  ...overrides,
});

describe("computeConflicts", () => {
  it("rates an overlap between two of the chapter's own events as major", () => {
    const events = [
      event({ id: "a", startTime: "21:00" }),
      event({ id: "b", startTime: "22:00" }),
      event({ id: "theirs", startTime: "21:30", host: "Fiji" }),
    ];

    const conflicts = computeConflicts(events, "Pike");

    expect(conflicts.get("a")).toContainEqual({ otherEventId: "b", severity: "major" });
    expect(conflicts.get("a")).toContainEqual({ otherEventId: "theirs", severity: "warning" });
  });

  it("treats an end time at or before the start as running past midnight, not backwards", () => {
    const events = [
      event({ id: "party", startTime: "22:00", endTime: "00:00" }),
      event({ id: "afters", startTime: "23:00" }),
    ];

    const conflicts = computeConflicts(events, "Pike");

    // Without the past-midnight rollover the first event's interval collapses and
    // the overlap goes undetected entirely.
    expect(conflicts.get("party")).toContainEqual({ otherEventId: "afters", severity: "major" });
  });

  it("catches an event in the middle of a multi-day one, whatever the clock times", () => {
    const events = [
      event({ id: "retreat", startDate: "2026-10-30", startTime: "17:00", endDate: "2026-11-01", endTime: "14:00" }),
      event({ id: "saturday", startDate: "2026-10-31", endDate: "2026-10-31", startTime: "10:00", endTime: "12:00" }),
      event({ id: "friday-lunch", startTime: "11:00", endTime: "13:00" }),
      event({ id: "sunday-dinner", startDate: "2026-11-01", endDate: "2026-11-01", startTime: "18:00" }),
    ];

    const conflicts = computeConflicts(events, "Pike");

    expect(conflicts.get("retreat")).toEqual([{ otherEventId: "saturday", severity: "major" }]);
  });

  it("catches a party that runs into the next day's early event", () => {
    const events = [
      event({ id: "party", startTime: "22:00", endTime: "02:00" }),
      event({ id: "next", startDate: "2026-10-31", endDate: "2026-10-31", startTime: "01:00" }),
    ];

    expect(computeConflicts(events, "Pike").get("party")).toEqual([{ otherEventId: "next", severity: "major" }]);
  });

  it("ignores day-only events, which carry no time to compare", () => {
    const events = [event({ id: "a" }), event({ id: "b" })];

    expect(computeConflicts(events, "Pike").size).toBe(0);
  });

  it("treats an event with no host as someone else's instead of failing", () => {
    const events = [event({ id: "a", startTime: "18:00", host: undefined }), event({ id: "b", startTime: "18:30" })];

    expect(computeConflicts(events, "Pike").get("b")).toEqual([{ otherEventId: "a", severity: "warning" }]);
  });
});
