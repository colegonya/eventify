import { formatTime } from "@/lib/timeGrid";
import { barPiece, ConflictIcon, eventTitle, FALLBACK_COLOR, rowHover } from "@/components/calendar/EventMark";

/**
 * An event in a month cell. A timed, one-day event is a dot, its time and its
 * name. An all-day or multi-day one is a solid bar.
 */
export function EventChip({ event, severity, category, iso, firstIso, lastIso }) {
  const multiDay = event.endDate > event.startDate;
  const title = eventTitle(event, category, severity);
  const color = category?.color ?? FALLBACK_COLOR;
  const tentative = event.status === "tentative";

  if (!event.startTime || multiDay) {
    const { className, style, nameStyle } = barPiece(event, category, iso, firstIso, lastIso);
    return (
      <span
        title={title}
        style={style}
        className={`event-hover flex h-[22px] items-center px-1.5 text-xs font-semibold ${className}`}
      >
        <span data-clips style={nameStyle} className="flex shrink-0 items-center gap-1">
          <ConflictIcon severity={severity} color={style.color} />
          <span className="truncate">{event.name}</span>
        </span>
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
