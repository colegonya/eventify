"use client";

import { CalendarLink } from "@/components/calendar/CalendarLink";
import { SwipePager } from "@/components/calendar/SwipePager";
import { dayLabel, formatISODate, getWeekGridDates } from "@/lib/dates";

/**
 * Phone only: the week above Day view's two days. Tapping a date goes there,
 * and swiping goes a week at a time. The band joins the two days on screen; on
 * a Saturday it runs off the edge, since Sunday is in the next week.
 */
export function DayStrip({ day, todayIso, dayHref, onPrevious, onNext }) {
  const isos = getWeekGridDates(day).map(formatISODate);
  const at = isos.indexOf(day);
  return (
    <SwipePager pageKey={isos[0]} onPrevious={onPrevious} onNext={onNext} className="shrink-0 border-b border-paper-line md:hidden">
      <div className="swipes-sideways grid grid-cols-7 pb-2">
        {isos.map((iso, i) => {
          const today = iso === todayIso;
          const color = i === at
            ? today ? "bg-brand-primary font-bold text-brand-primary-ink" : "bg-brand-ink font-bold text-background"
            : today ? "font-bold text-brand-primary" : i % 6 === 0 ? "text-brand-ink/70" : "text-brand-ink";
          return (
            <CalendarLink
              key={iso}
              href={dayHref(iso)}
              aria-label={dayLabel(iso)}
              aria-current={i === at ? "date" : undefined}
              className="flex flex-col items-center gap-0.5 outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-inset"
            >
              <span aria-hidden className="text-[11px] font-semibold text-brand-ink/70">
                {"SMTWTFS"[i]}
              </span>
              <span className="relative flex w-full justify-center">
                {(i === at || i === at + 1) && (
                  <span
                    aria-hidden
                    className={`absolute inset-y-0 bg-brand-ink/10 ${
                      i === at ? "right-0 left-[calc(50%-1.125rem)] rounded-l-full" : "right-[calc(50%-1.125rem)] left-0 rounded-r-full"
                    }`}
                  />
                )}
                <span className={`tabular-figures relative flex h-9 w-9 items-center justify-center rounded-full text-lg ${color}`}>
                  {Number(iso.slice(-2))}
                </span>
              </span>
            </CalendarLink>
          );
        })}
      </div>
    </SwipePager>
  );
}
