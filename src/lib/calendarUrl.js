import { isRealIsoDate, isRealYearMonth } from "@/lib/dates";

export const CALENDAR_PARAM_KEYS = [
  "semester",
  "month",
  "view",
  "week",
  "day",
  "event",
  "new",
  "date",
  "time",
];

const NAV_KEYS = ["semester", "month", "view", "week", "day"];
const EDITOR_KEYS = ["event", "new", "date", "time"];

/**
 * Builds a /calendar href from the current query params plus a patch.
 * Only the known calendar keys survive; anything else in `current` is dropped.
 * Touching a nav key (semester/month/view/week) always clears the editor
 * keys (event/new/date), regardless of what `current` or `patch` say about
 * them, so navigating away always discards an in-progress edit.
 */
export function buildCalendarHref(
  current,
  patch,
) {
  const touchesNav = NAV_KEYS.some((key) => key in patch);
  const next = new URLSearchParams();

  for (const key of CALENDAR_PARAM_KEYS) {
    if (touchesNav && EDITOR_KEYS.includes(key)) continue;

    const patchedValue = key in patch ? patch[key] : undefined;
    if (patchedValue !== undefined) {
      if (patchedValue !== null) next.set(key, patchedValue);
      continue;
    }

    const currentValue = current.get(key);
    if (currentValue !== null) next.set(key, currentValue);
  }

  const query = next.toString();
  return query ? `/calendar?${query}` : "/calendar";
}

/** Whether two sets of query params show the same part of the calendar. */
export function isSamePlace(a, b) {
  return NAV_KEYS.every((key) => a.get(key) === b.get(key));
}

/**
 * The calendar's view from its query params, with anything unusable replaced
 * by the default. Links get truncated or mangled when they're pasted into
 * group chats, and ?month=garbage used to render "undefined NaN" over an empty
 * grid while ?week=garbage crashed the page. Next.js hands over an array for a
 * repeated key, which counts as unusable too.
 */
export function readCalendarParams(params, defaultMonth) {
  const view = params.view === "week" || params.view === "day" ? params.view : "month";
  const month = isRealYearMonth(params.month) ? params.month : defaultMonth;
  const week = isRealIsoDate(params.week) ? params.week : `${month}-01`;
  if (view !== "day") return { view, month, week };
  const day = isRealIsoDate(params.day) ? params.day : `${month}-01`;
  return { view, month, week, day };
}
