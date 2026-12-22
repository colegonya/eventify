import Link from "next/link";
import { dayLabel, formatISODate, getMonthGridDates, isSameMonth, monthLabel } from "@/lib/dates";

/** The small month in the sidebar. Each date opens that day. */
export function MiniMonth({ month, todayIso, highlighted, dayHref }) {
  return (
    <div>
      <p className="mb-1 px-1 text-[13px] font-semibold text-brand-ink">{monthLabel(month)}</p>
      <div className="grid grid-cols-7 text-center text-xs">
        {["S", "M", "T", "W", "T", "F", "S"].map((letter, i) => (
          <span key={i} aria-hidden className="py-1 text-[11px] font-semibold text-brand-ink/70">
            {letter}
          </span>
        ))}
        {getMonthGridDates(month).map((date) => {
          const iso = formatISODate(date);
          return (
            <Link
              key={iso}
              href={dayHref(iso)}
              prefetch={false}
              aria-label={dayLabel(iso)}
              className={`tabular-figures flex h-7 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                iso === todayIso
                  ? "bg-brand-primary font-bold text-brand-primary-ink"
                  : highlighted.has(iso)
                    ? "bg-brand-primary/10 text-brand-ink"
                    : `hover:bg-brand-ink/5 ${isSameMonth(date, month) ? "text-brand-ink" : "text-brand-ink/50"}`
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
