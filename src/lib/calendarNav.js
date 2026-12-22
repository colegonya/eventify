import { buildCalendarHref } from "@/lib/calendarUrl";
import { formatISODate, getWeekGridDates } from "@/lib/dates";

const byStartDate = (a, b) => a.startDate.localeCompare(b.startDate);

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
 * Links to a month, week or day. Moving to another range also moves to the
 * semester it belongs to. Kept free of server and validation code, because the
 * sidebar's small month builds these in the browser.
 */
export function calendarLinks(semesters, current) {
  const link = (from, to, patch) =>
    buildCalendarHref(new URLSearchParams(), {
      semester: semesterForRange(semesters, current, from, to).id,
      ...patch,
    });
  return {
    month: (month) => link(`${month}-01`, `${month}-31`, { month }),
    week: (iso) => {
      const days = getWeekGridDates(iso);
      return link(formatISODate(days[0]), formatISODate(days[6]), { view: "week", week: iso });
    },
    day: (iso) => link(iso, iso, { view: "day", day: iso }),
  };
}
