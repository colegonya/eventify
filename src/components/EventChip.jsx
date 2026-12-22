import { formatTime } from "@/lib/timeGrid";
import { blockStyle, ConflictIcon, eventTitle, FALLBACK_COLOR, rowHover } from "@/components/calendar/EventMark";

/**
 * An event in a month cell. A timed, one-day event is a dot, its time and its
 * name. An all-day or multi-day one is a solid bar.
 */
export function EventChip({ event, severity, category, iso }) {
  const multiDay = event.endDate > event.startDate;
  const title = eventTitle(event, category, severity);
  const color = category?.color ?? FALLBACK_COLOR;
  const tentative = event.status === "tentative";

  if (!event.startTime || multiDay) {
    const style = blockStyle(event, category);
    const starts = !iso || iso === event.startDate;
    const ends = !iso || iso === event.endDate;
    return (
      <span
        title={title}
        style={style}
        className={`event-hover flex h-[22px] items-center gap-1 px-1.5 text-xs font-semibold ${starts ? "rounded-l-md" : "-ml-1.5"} ${ends ? "rounded-r-md" : "-mr-1.5"}`}
      >
        <ConflictIcon severity={severity} color={style.color} />
        {/* A bar that carries on from yesterday is named once per week. */}
        <span className={`truncate ${starts || new Date(`${iso}T00:00:00Z`).getUTCDay() === 0 ? "" : "text-transparent"}`}>{event.name}</span>
      </span>
    );
  }

  return (
    <span title={title} style={rowHover(color)} className="event-hover flex h-[22px] items-center gap-1.5 rounded-md px-1 text-xs">
      <span
        aria-hidden
        className="h-2 w-2 shrink-0 rounded-full"
        style={tentative ? { border: `2px solid ${color}` } : { background: color }}
      />
      <span className="tabular-figures shrink-0 text-brand-ink/70">{formatTime(event.startTime, true)}</span>
      <span className={`min-w-0 flex-1 truncate font-medium ${tentative ? "text-brand-ink/70" : "text-brand-ink"}`}>
        {event.name}
      </span>
      <ConflictIcon severity={severity} />
    </span>
  );
}
