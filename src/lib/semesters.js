import { addDays, formatISODate, parseISODate } from "@/lib/dates";
import { dollars, isRealIsoDate, LIMITS } from "@/lib/validation";

const requiredBudget = dollars("a budget", { required: true });

/**
 * Semester ids show up in URLs (?semester=...) and Redis keys, so they're
 * slugs of the label rather than UUIDs — easier to read when something needs
 * debugging. Uniqueness is enforced against the existing list, since two
 * semesters sharing an id would share their events.
 */
export function semesterIdFromLabel(label, existingIds) {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "semester";
  if (!existingIds.has(base)) return base;
  let n = 2;
  while (existingIds.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

/**
 * Returns an error code instead of throwing: Next redacts thrown server-action
 * messages in production, so a throw would show the exec board a generic
 * "something went wrong" instead of what they actually got wrong. The caller
 * redirects back with ?error=<code>, the same pattern loginAction uses.
 *
 * The budget is required. A blank one used to save as a $0 cap, which reads
 * as "already over budget" on the first dollar spent.
 */
export function parseSemesterFields(formData) {
  const label = String(formData.get("label") ?? "").trim();
  const startDate = String(formData.get("startDate") ?? "").trim();
  const endDate = String(formData.get("endDate") ?? "").trim();

  if (!label) return { error: "name" };
  if (label.length > LIMITS.shortName) return { error: "nameLength" };
  if (!isRealIsoDate(startDate) || !isRealIsoDate(endDate)) return { error: "dates" };
  if (endDate < startDate) return { error: "order" };

  const budget = requiredBudget.safeParse(String(formData.get("maxBudget") ?? ""));
  if (!budget.success) return { error: "budget" };

  return { fields: { label, startDate, endDate, maxBudgetCents: budget.data } };
}

/** The Budget page's cap field alone: cents, or null when it isn't a usable amount. */
export function parseMaxBudget(value) {
  const budget = requiredBudget.safeParse(String(value ?? ""));
  return budget.success ? budget.data : null;
}

const byStartDate = (a, b) => a.startDate.localeCompare(b.startDate);

/**
 * The semester a page shows: the one the URL names, or else the one `todayIso`
 * falls in, the next one coming up, or the last one to finish, in that order.
 * The fallback used to be the first in the list, which is the oldest, so every
 * new term sent officers back to the previous one. `semesters` is never empty
 * (see requireSemesters).
 */
export function resolveSemester(semesters, requestedId, todayIso) {
  const requested = semesters.find((s) => s.id === requestedId);
  if (requested) return requested;

  const sorted = [...semesters].sort(byStartDate);
  return (
    sorted.findLast((s) => s.startDate <= todayIso && todayIso <= s.endDate) ??
    sorted.find((s) => s.startDate > todayIso) ??
    sorted.reduce((latest, s) => (s.endDate > latest.endDate ? s : latest))
  );
}

/**
 * The semester to show when the calendar moves to a range of dates. Stays on
 * `current` unless the range is outside it and inside another one. Without
 * this, paging from December into January kept the fall semester open, and an
 * event added there was filed under fall.
 */
export function semesterForRange(semesters, current, startIso, endIso) {
  const covers = (s) => s.startDate <= endIso && startIso <= s.endDate;
  if (covers(current)) return current;
  return [...semesters].sort(byStartDate).find(covers) ?? current;
}

/**
 * The month (YYYY-MM) the calendar opens a semester on: today's, from a week
 * before the semester starts until it ends. Earlier than that it's the first
 * month, and afterwards the last, so a semester never opens on a month that
 * belongs to a different one.
 */
export function landingMonth(semester, todayIso) {
  const nearStartIso = formatISODate(addDays(parseISODate(semester.startDate), -7));
  if (todayIso < nearStartIso) return semester.startDate.slice(0, 7);
  if (todayIso > semester.endDate) return semester.endDate.slice(0, 7);
  return todayIso.slice(0, 7);
}
