// The read-only feed of Confirmed events that another app (myalphasigma's
// Calendar page) pulls. Pure functions only: the route handler does the I/O.

const MAX_RANGE_DAYS = 120;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates ?from=&to= (inclusive YYYY-MM-DD). Returns { from, to } or
 * { error } with a message safe to send back.
 */
export function parseFeedRange(searchParams, isRealIsoDate, daysBetween) {
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";
  if (!ISO_DATE.test(from) || !ISO_DATE.test(to) || !isRealIsoDate(from) || !isRealIsoDate(to)) {
    return { error: "from and to must be real dates like 2027-02-01." };
  }
  if (to < from) return { error: "to can't be before from." };
  if (daysBetween(from, to) > MAX_RANGE_DAYS) {
    return { error: `The range can't be longer than ${MAX_RANGE_DAYS} days.` };
  }
  return { from, to };
}

/**
 * Only Confirmed events, only ones overlapping [from, to], never another
 * org's events (same rule as the .ics export). Every field is copied by name,
 * so a field added to events later (budget, notes) can't leak out by accident.
 */
export function buildFeedEvents(events, categoriesById, { from, to }) {
  return events
    .filter((e) => e.status === "confirmed")
    .filter((e) => !categoriesById.get(e.category)?.isOtherOrgCategory)
    .filter((e) => e.startDate <= to && e.endDate >= from)
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || (a.startTime ?? "").localeCompare(b.startTime ?? ""))
    .map((e) => ({
      id: e.id,
      name: e.name,
      category: categoriesById.get(e.category)?.label ?? "Uncategorized",
      host: e.host,
      startDate: e.startDate,
      endDate: e.endDate,
      startTime: e.startTime ?? null,
      endTime: e.endTime ?? null,
      allDay: !e.startTime,
    }));
}
