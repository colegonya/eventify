import { describe, expect, it } from "vitest";
import { eventSpan, firstHour, formatTime, formatTimeRange, fromMinutes, isAllDay, layoutDay } from "@/lib/timeGrid";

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
