import { describe, it, expect } from "vitest";
import { compareByStartTime, neighborSemesters, shiftEvent, visitingEvents } from "@/lib/calendarEvents";

describe("compareByStartTime", () => {
  it("orders by start time, with day-only events last", () => {
    const events = [{ startTime: null }, { startTime: "19:00" }, { startTime: "09:30" }, { startTime: null }];
    expect(events.sort(compareByStartTime).map((e) => e.startTime)).toEqual(["09:30", "19:00", null, null]);
  });
});

describe("shiftEvent", () => {
  it("moves both ends by the same number of days, across a month", () => {
    const event = { id: "a", name: "Formal", startDate: "2026-09-29", endDate: "2026-10-01" };
    expect(shiftEvent(event, 3)).toEqual({ id: "a", name: "Formal", startDate: "2026-10-02", endDate: "2026-10-04" });
  });

  it("moves backward too, and leaves the original alone", () => {
    const event = { startDate: "2026-03-01", endDate: "2026-03-01" };
    expect(shiftEvent(event, -1)).toEqual({ startDate: "2026-02-28", endDate: "2026-02-28" });
    expect(event.startDate).toBe("2026-03-01");
  });
});

describe("events from other semesters", () => {
  const fall = { id: "fall", startDate: "2026-08-24", endDate: "2026-12-20" };
  const spring = { id: "spring", startDate: "2027-01-10", endDate: "2027-05-20" };
  const nextFall = { id: "next-fall", startDate: "2027-08-24", endDate: "2027-12-20" };
  const semesters = [spring, nextFall, fall];
  const event = (id, semesterId, startDate, endDate = startDate) => ({ id, semesterId, startDate, endDate });
  const ids = (events) => events.map((e) => e.id);

  it("looks at the semester on each side, in date order", () => {
    expect(ids(neighborSemesters(semesters, spring))).toEqual(["fall", "next-fall"]);
    expect(ids(neighborSemesters(semesters, fall))).toEqual(["spring"]);
  });

  it("brings in events near this semester's dates and leaves the rest", () => {
    const events = [
      event("october", "fall", "2026-10-10"),
      event("winter-retreat", "fall", "2026-12-19", "2027-01-12"),
      event("finals", "fall", "2026-12-18"),
    ];
    expect(ids(visitingEvents(events, spring, semesters))).toEqual(["winter-retreat", "finals"]);
  });

  it("brings in an event dated outside its own semester, which would show nowhere else", () => {
    const events = [event("summer", "spring", "2027-07-01"), event("march", "spring", "2027-03-01")];
    expect(ids(visitingEvents(events, nextFall, semesters))).toEqual(["summer"]);
  });
});
