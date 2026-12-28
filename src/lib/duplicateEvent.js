import { centsToDollarsInput } from "@/lib/money";
import { daysBetween } from "@/lib/dates";

/**
 * What the editor starts with when an event is duplicated. The plan carries
 * over. What happened the first time doesn't: actual spend, revenue collected,
 * the budget approval and the Confirmed status all belong to the original.
 */
export function duplicateDraft(event) {
  return {
    isCopy: true,
    lengthDays: daysBetween(event.startDate, event.endDate || event.startDate),
    name: event.name,
    startTime: event.startTime,
    endTime: event.endTime,
    category: event.category,
    host: event.host,
    status: "tentative",
    notes: event.notes,
    expectedSpend: centsToDollarsInput(event.expectedSpendCents ?? null),
    hostShareFraction: event.hostShareFraction ?? null,
    revenueCents: event.revenueCents ?? null,
  };
}

/**
 * The semester a copy is filed under: the one on screen if it covers the date,
 * or else whichever one does. Last fall's formal, copied to a spring date,
 * counts toward spring's budget. A date no semester covers stays with the one
 * on screen, the same as any new event.
 */
export function semesterForCopy(semesters, shown, startDate) {
  const covers = (s) => s.startDate <= startDate && startDate <= s.endDate;
  if (!startDate || covers(shown)) return shown;
  return semesters.find(covers) ?? shown;
}
