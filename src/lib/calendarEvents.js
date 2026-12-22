import { addDays, formatISODate, parseISODate } from "@/lib/dates";

/** Chronological within a day; day-only events (no start time) sort last. */
export function compareByStartTime(a, b) {
  if (a.startTime === null && b.startTime === null) return 0;
  if (a.startTime === null) return 1;
  if (b.startTime === null) return -1;
  return a.startTime.localeCompare(b.startTime);
}

/**
 * The event moved by a whole number of days. A multi-day event keeps its
 * length, whichever of its days was grabbed.
 */
export function shiftEvent(event, deltaDays) {
  const shift = (iso) => formatISODate(addDays(parseISODate(iso), deltaDays));
  return { ...event, startDate: shift(event.startDate), endDate: shift(event.endDate) };
}

/**
 * The semesters whose events can show up in `semester`'s months: the one before
 * it and the one after. An event filed under fall can run past New Year.
 */
export function neighborSemesters(semesters, semester) {
  const sorted = [...semesters].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const i = sorted.findIndex((s) => s.id === semester.id);
  return [sorted[i - 1], sorted[i + 1]].filter(Boolean);
}

// Covers the rest of the semester's first and last months, and the days of the
// next month a month grid shows.
const EDGE_DAYS = 45;

/**
 * The events filed under another semester that belong on screen with this one:
 * those near its dates, and those dated outside their own semester, which would
 * otherwise show nowhere.
 */
export function visitingEvents(events, semester, semesters) {
  const shift = (iso, days) => formatISODate(addDays(parseISODate(iso), days));
  const from = shift(semester.startDate, -EDGE_DAYS);
  const to = shift(semester.endDate, EDGE_DAYS);
  const byId = new Map(semesters.map((s) => [s.id, s]));
  return events.filter((e) => {
    if (e.startDate <= to && e.endDate >= from) return true;
    const own = byId.get(e.semesterId);
    return Boolean(own) && (e.startDate < own.startDate || e.endDate > own.endDate);
  });
}
