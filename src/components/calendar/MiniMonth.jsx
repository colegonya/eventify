"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { calendarLinks } from "@/lib/calendarNav";
import { dayLabel, formatISODate, getMonthGridDates, isSameMonth, monthLabel, shiftYearMonth } from "@/lib/dates";

const arrowClass =
  "flex h-7 w-7 items-center justify-center rounded-full text-lg text-brand-ink/75 transition-colors hover:bg-brand-ink/5 hover:text-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary";

/**
 * The small month in the sidebar. In Month view its arrows turn the big
 * calendar too. In Week and Day they only look ahead, and the big calendar
 * moves once a date is picked. Render it keyed on `month`, so it comes back to
 * the month on screen whenever the big calendar moves.
 */
export function MiniMonth({ month, view, todayIso, highlighted, semesters, semester }) {
  const router = useRouter();
  const [shown, setShown] = useState(month);
  const links = calendarLinks(semesters, semester);
  const dateLink = view === "week" ? links.week : links.day;

  const turn = (delta) => {
    const target = shiftYearMonth(shown, delta);
    setShown(target);
    if (view === "month") router.push(links.month(target));
  };

  return (
    <div>
      <div className="mb-1 flex items-center">
        <Link
          href={links.month(shown)}
          prefetch={false}
          title="Open this month"
          className="mr-auto rounded-md px-1 py-0.5 text-[13px] font-semibold text-brand-ink hover:bg-brand-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
        >
          {monthLabel(shown)}
        </Link>
        <button type="button" onClick={() => turn(-1)} aria-label="Back one month" className={arrowClass}>
          <span aria-hidden>‹</span>
        </button>
        <button type="button" onClick={() => turn(1)} aria-label="Forward one month" className={arrowClass}>
          <span aria-hidden>›</span>
        </button>
      </div>
      <div className="grid grid-cols-7 text-center text-xs">
        {["S", "M", "T", "W", "T", "F", "S"].map((letter, i) => (
          <span key={i} aria-hidden className="py-1 text-[11px] font-semibold text-brand-ink/70">
            {letter}
          </span>
        ))}
        {getMonthGridDates(shown).map((date) => {
          const iso = formatISODate(date);
          return (
            <Link
              key={iso}
              href={dateLink(iso)}
              prefetch={false}
              aria-label={dayLabel(iso)}
              className={`tabular-figures flex h-7 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                iso === todayIso
                  ? "bg-brand-primary font-bold text-brand-primary-ink"
                  : highlighted.includes(iso)
                    ? "bg-brand-primary/10 text-brand-ink hover:bg-brand-primary/20"
                    : `hover:bg-brand-ink/10 ${isSameMonth(date, shown) ? "text-brand-ink" : "text-brand-ink/50"}`
              }`}
            >
              {date.getUTCDate()}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
