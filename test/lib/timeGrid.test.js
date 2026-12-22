import { describe, expect, it } from "vitest";
import { eventSpan, firstHour, formatTime, formatTimeRange, fromMinutes, isAllDay, layoutDay, layoutWeekRows } from "@/lib/timeGrid";

const event = (startTime, endTime = null, extra = {}) => ({
  id: `${startTime}-${endTime}`,
  startDate: "2026-12-18",
  endDate: "2026-12-18",
  startTime,
  endTime,
  ...extra,
});

describe("time grid", () => {
  it("writes times on a 12-hour clock", () => {
    expect(formatTime("00:00")).toBe("12 AM");
    expect(formatTime("12:05")).toBe("12:05 PM");
    expect(formatTime("18:30", true)).toBe("6:30p");
    expect(formatTimeRange(event(null))).toBe("All day");
    expect(formatTimeRange(event("19:00"))).toBe("7 PM");
    expect(formatTimeRange(event("19:00", "21:30"))).toBe("7 PM – 9:30 PM");
  });

  it("keeps a clicked time inside the day", () => {
    expect(fromMinutes(-30)).toBe("00:00");
    expect(fromMinutes(19 * 60 + 30)).toBe("19:30");
    expect(fromMinutes(25 * 60)).toBe("23:59");
  });

  it("puts untimed and multi-day events in the all-day row", () => {
    expect(isAllDay(event(null))).toBe(true);
    expect(isAllDay(event("19:00", null, { endDate: "2026-12-20" }))).toBe(true);
    expect(isAllDay(event("19:00"))).toBe(false);
  });

  it("gives a blank end three hours and cuts overnight events at midnight", () => {
    expect(eventSpan(event("10:00"))).toEqual({ start: 600, end: 780 });
    expect(eventSpan(event("22:00", "01:00"))).toEqual({ start: 1320, end: 1440 });
    expect(eventSpan(event("23:00"))).toEqual({ start: 1380, end: 1440 });
  });

  it("sets overlapping events side by side and reuses a freed column", () => {
    const placed = layoutDay([
      event("21:00", "23:00"),
      event("22:00", "23:30"),
      event("23:00", "23:45"),
      event("09:00", "10:00"),
    ]);
    expect(placed.map((p) => [p.event.startTime, p.column, p.columns])).toEqual([
      ["09:00", 0, 1],
      ["21:00", 0, 2],
      ["22:00", 1, 2],
      ["23:00", 0, 2],
    ]);
  });

  it("scrolls to an hour before the first timed event", () => {
    expect(firstHour([])).toBe(8);
    expect(firstHour([event(null), event("18:30")])).toBe(17);
    expect(firstHour([event("00:15")])).toBe(0);
  });
});

describe("layoutWeekRows", () => {
  const week = ["21", "22", "23", "24", "25", "26", "27"].map((d) => `2027-03-${d}`);
  const spanning = (id, startDate, endDate = startDate) => ({ id, startDate, endDate, startTime: null });
  const layout = (events, markers = []) => {
    const rows = layoutWeekRows(week, (iso) => events.filter((e) => e.startDate <= iso && iso <= e.endDate), markers);
    return Object.fromEntries(
      [...rows].map(([iso, cells]) => [iso.slice(-2), cells.map((c) => (c ? (c.marker?.label ?? c.event.id) : null))]),
    );
  };
  const springBreak = ["22", "23", "24", "25", "26"].map((d) => ({ id: d, date: `2027-03-${d}`, label: "Break" }));

  it("keeps a bar on one row when a marker stops partway through it", () => {
    const rows = layout([spanning("retreat", "2027-03-25", "2027-03-28")], springBreak);
    expect(rows).toMatchObject({ 24: ["Break"], 25: ["Break", "retreat"], 26: ["Break", "retreat"], 27: [null, "retreat"] });
  });

  it("keeps a bar on one row when an earlier bar ends partway through it", () => {
    const rows = layout([spanning("a", "2027-03-21", "2027-03-23"), spanning("b", "2027-03-23", "2027-03-25")]);
    expect(rows).toMatchObject({ 22: ["a"], 23: ["a", "b"], 24: [null, "b"], 25: [null, "b"], 26: [] });
  });

  it("puts one-day items in the free rows, and bars above them", () => {
    const rows = layout(
      [spanning("lunch", "2027-03-27"), spanning("retreat", "2027-03-25", "2027-03-28"), spanning("carried", "2027-03-18", "2027-03-21")],
      [...springBreak, { id: "x", date: "2027-03-21", label: "Holiday" }],
    );
    expect(rows).toMatchObject({ 21: ["carried", "Holiday"], 27: ["lunch", "retreat"] });
  });
});
