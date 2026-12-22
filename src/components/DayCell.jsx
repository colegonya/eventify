"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { EventChip } from "@/components/EventChip";
import { useEditor } from "@/components/EditorProvider";
import { DRAG_MIME, FALLBACK_COLOR } from "@/components/calendar/EventMark";
import { CalendarLink } from "@/components/calendar/CalendarLink";
import { buildCalendarHref } from "@/lib/calendarUrl";
import { worstSeverity } from "@/lib/conflicts";

// The same breakpoint as Tailwind's md, where cells start listing events.
const isWide = () => window.matchMedia("(min-width: 768px)").matches;

// A row and the 1px gap under it.
const ROW = 23;

/** How many rows fit in an element, kept up to date as it changes size. */
function useRowsThatFit(ref) {
  const [fits, setFits] = useState(Infinity);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { height } = entry.contentRect;
      setFits(height > 0 ? Math.floor((height + 1) / ROW) : Infinity);
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return fits;
}

export function DayCell({
  date,
  iso,
  events,
  rows,
  firstIso,
  lastIso,
  categoriesById,
  dimmed,
  isToday,
  selected,
  onSelect,
  conflicts,
}) {
  const { openEvent, openQuick, moveEvent } = useEditor();
  const [dragOver, setDragOver] = useState(false);
  const [draggingId, setDraggingId] = useState(null);
  const searchParams = useSearchParams();
  const listRef = useRef(null);
  const fits = useRowsThatFit(listRef);
  // A full day gives its last row to a link that says how much isn't showing.
  const crowded = rows.length > fits;
  const visibleRows = Math.max(fits - 1, 0);
  const moreCount = crowded ? rows.slice(visibleRows).filter(Boolean).length : 0;

  // The line between days is a shadow, not a border, so a bar can cross it.
  return (
    <div
      data-today={isToday ? "" : undefined}
      onClick={(e) => {
        // Events and the other controls handle their own clicks.
        if (e.target.closest("button, a")) return;
        if (isWide()) openQuick({ date: iso, anchor: { x: e.clientX, y: e.clientY } });
        else onSelect(iso);
      }}
      onDragOver={(e) => {
        // Only a dragged event carries our MIME type; ignore everything else.
        if (!e.dataTransfer.types.includes(DRAG_MIME)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (!dragOver) setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragOver(false);
      }}
      onDrop={(e) => {
        const raw = e.dataTransfer.getData(DRAG_MIME);
        if (!raw) return;
        e.preventDefault();
        setDragOver(false);
        const { eventId, fromIso } = JSON.parse(raw);
        if (fromIso === iso) return;
        moveEvent(eventId, fromIso, iso);
      }}
      className={`group flex min-h-0 cursor-pointer flex-col overflow-hidden border-t border-paper-line px-0.5 pt-1 md:px-1.5 md:shadow-[inset_1px_0_0_var(--color-paper-line)] ${
        dragOver ? "bg-brand-primary/5 ring-2 ring-inset ring-brand-primary" : dimmed ? "md:bg-brand-ink/[0.02]" : ""
      }`}
    >
      <div className="flex shrink-0 items-center justify-center md:justify-between">
        <button
          type="button"
          onClick={() => (isWide() ? openQuick({ date: iso }) : onSelect(iso))}
          aria-label={`Show ${iso}`}
          aria-pressed={selected}
          className={`tabular-figures inline-flex h-8 min-w-8 items-center justify-center rounded-full text-base outline-none focus-visible:ring-2 focus-visible:ring-brand-primary md:h-6 md:min-w-6 md:text-xs md:font-medium ${
            isToday
              ? "bg-brand-primary font-bold text-brand-primary-ink"
              : `${selected ? "max-md:bg-brand-primary/10 max-md:font-bold" : ""} ${dimmed ? "text-brand-ink/65" : "text-brand-ink"}`
          }`}
        >
          {date.getUTCDate()}
        </button>
        <button
          type="button"
          onClick={() => openQuick({ date: iso })}
          aria-label={`Add event on ${iso}`}
          title="Add event on this day"
          className="hidden h-6 w-6 items-center justify-center rounded-md text-base leading-none text-brand-ink/0 group-hover:text-brand-ink/60 hover:bg-brand-ink/5 focus-visible:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40 md:inline-flex pointer-coarse:text-brand-ink/50"
        >
          +
        </button>
      </div>

      {/* Phone: one dot per event. The list under the grid carries the names. */}
      <div aria-hidden className="mt-0.5 flex h-1.5 justify-center gap-0.5 md:hidden">
        {events.slice(0, 4).map((event) => (
          <span
            key={event.id}
            className="h-1.5 w-1.5 rounded-full"
            style={{ background: categoriesById.get(event.category)?.color ?? FALLBACK_COLOR }}
          />
        ))}
      </div>

      <div ref={listRef} className="@container -mx-1.5 hidden min-h-0 flex-1 basis-0 flex-col md:flex">
        <div
          className="flex flex-col gap-px overflow-y-auto px-1.5 [--bar-day:100cqw] [--bar-gutter:0.375rem]"
          style={crowded ? { height: visibleRows * ROW } : { maxHeight: "100%" }}
        >
          {rows.map((row, i) => {
            // Kept clear so a bar on the days either side stays level.
            if (!row) return <div key={`gap-${i}`} aria-hidden className="h-[22px] shrink-0" />;
            const { marker, event } = row;
            return marker ? (
              <div
                key={marker.id}
                className="h-[22px] shrink-0 truncate rounded-md bg-brand-ink/5 px-1.5 text-[11px] leading-[22px] text-brand-ink/80"
                title={marker.label}
              >
                {marker.label}
              </div>
            ) : (
              <div
                key={event.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData(DRAG_MIME, JSON.stringify({ eventId: event.id, fromIso: iso }));
                  setDraggingId(event.id);
                }}
                onDragEnd={() => setDraggingId(null)}
                className={`shrink-0 cursor-grab rounded-md active:cursor-grabbing ${
                  draggingId === event.id ? "shadow-[var(--shadow-lifted)]" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => openEvent(event.id)}
                  className="block w-full rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  <EventChip
                    event={event}
                    iso={iso}
                    firstIso={firstIso}
                    lastIso={lastIso}
                    severity={worstSeverity(conflicts.get(event.id))}
                    category={categoriesById.get(event.category)}
                  />
                </button>
              </div>
            );
          })}
        </div>
        {crowded && (
          <CalendarLink
            href={buildCalendarHref(searchParams, { view: "day", day: iso, month: null, week: null })}
            aria-label={`${moreCount} more on ${iso}`}
            className="mx-1.5 truncate rounded-md px-1.5 text-xs leading-[22px] font-medium text-brand-ink/75 transition-colors hover:bg-brand-ink/5 hover:text-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-primary"
          >
            +{moreCount} more
          </CalendarLink>
        )}
      </div>
    </div>
  );
}
