"use client";

import { useEffect, useRef, useState } from "react";
import { useEditor } from "@/components/EditorProvider";
import { barPiece, blockStyle, ConflictIcon, DRAG_MIME, eventTitle } from "@/components/calendar/EventMark";
import { useShownEvents } from "@/components/calendar/useShownEvents";
import { centsToDisplay } from "@/lib/budget";
import { CONFLICT_LABELS } from "@/lib/constants";
import { worstSeverity } from "@/lib/conflicts";
import { addDays, dayLabel, formatISODate, shortDayLabel } from "@/lib/dates";
import { firstHour, formatTime, formatTimeRange, fromMinutes, isAllDay, layoutDay, layoutWeekRows } from "@/lib/timeGrid";

const HOUR = 48;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

function EventDetails({ event, category, severity, onClose }) {
  const { openEvent } = useEditor();
  const spent = (event.actualSpend ?? []).reduce((sum, item) => sum + item.amountCents, 0);
  return (
    <aside aria-label="Event details" className="hidden w-80 shrink-0 flex-col gap-3 overflow-y-auto border-t border-l border-paper-line p-5 lg:flex">
      <button type="button" onClick={onClose} aria-label="Close details" className="-m-2 self-end rounded-md p-2 text-brand-ink/70 hover:bg-brand-ink/5">
        ✕
      </button>
      <h3 className="text-xl font-semibold wrap-anywhere text-brand-ink">{event.name}</h3>
      <p className="-mt-2 text-sm text-brand-ink/70">
        {dayLabel(event.startDate)} · {formatTimeRange(event)}
      </p>
      {severity && (
        <p className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">
          <ConflictIcon severity={severity} />
          {CONFLICT_LABELS[severity]}
        </p>
      )}
      <p className="text-sm text-brand-ink">
        {category?.label ?? "Uncategorized"} · {event.status === "tentative" ? "Tentative" : "Confirmed"}
      </p>
      <p className="tabular-figures text-sm text-brand-ink">
        {event.expectedSpendCents != null ? `${centsToDisplay(event.expectedSpendCents)} expected` : "No expected spend yet"}
        <span className="block text-brand-ink/70">{centsToDisplay(spent)} spent so far</span>
      </p>
      {event.notes && <p className="text-sm wrap-anywhere whitespace-pre-wrap text-brand-ink">{event.notes}</p>}
      <button
        type="button"
        onClick={() => openEvent(event.id)}
        className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-brand-primary-ink transition-all hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
      >
        Edit event
      </button>
    </aside>
  );
}

/**
 * Week and Day: days across, hours down. A phone fits the whole week, and shows
 * two days in Day view. Day is always given both, and the second is hidden on a
 * wider screen. Day also draws a day on either side, out of sight, for a swipe
 * to pull in (see SwipePager).
 */
export function TimeGridView({ dayView, dates, todayIso, events, markers, categories, conflicts }) {
  const { openEvent, openQuick, moveEvent } = useEditor();
  const categoriesById = new Map(categories.map((c) => [c.id, c]));
  const byDate = useShownEvents(events);
  const shown = dates.map(formatISODate);
  const columnDates = dayView ? [addDays(dates[0], -1), ...dates, addDays(dates[1], 1)] : dates;
  const isos = columnDates.map(formatISODate);
  const offscreen = (iso) => !shown.includes(iso);
  const scroller = useRef(null);
  const [selectedId, setSelectedId] = useState(null);

  const allDayOn = (iso) => (byDate.get(iso) ?? []).filter(isAllDay);
  // The days on screen are laid out alone, so a neighbor can't leave a gap.
  const allDayRows = new Map([...layoutWeekRows(isos, allDayOn, markers), ...layoutWeekRows(shown, allDayOn, markers)]);
  const range = shown.join();
  const placed = useRef(false);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 768px)").matches;
    // Going from day to day on a phone keeps the hours where they are.
    if (dayView && !wide && placed.current) return;
    placed.current = true;
    const visible = dayView && wide ? shown.slice(0, 1) : shown;
    scroller.current.scrollTop = firstHour(visible.flatMap((iso) => byDate.get(iso) ?? [])) * HOUR;
    // Only when the range changes, so adding an event doesn't move the page.
  }, [range]); // eslint-disable-line react-hooks/exhaustive-deps

  const select = (id) => {
    if (dayView && window.matchMedia("(min-width: 1024px)").matches) setSelectedId(id);
    else openEvent(id);
  };

  const drop = (iso) => ({
    onDragOver: (e) => {
      if (e.dataTransfer.types.includes(DRAG_MIME)) e.preventDefault();
    },
    onDrop: (e) => {
      const raw = e.dataTransfer.getData(DRAG_MIME);
      if (!raw) return;
      e.preventDefault();
      const { eventId, fromIso } = JSON.parse(raw);
      if (fromIso !== iso) moveEvent(eventId, fromIso, iso);
    },
  });

  const drag = (event, iso) => ({
    draggable: true,
    onDragStart: (e) => {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData(DRAG_MIME, JSON.stringify({ eventId: event.id, fromIso: iso }));
    },
  });

  const block = (event) => {
    const category = categoriesById.get(event.category);
    const severity = worstSeverity(conflicts.get(event.id));
    const style = blockStyle(event, category);
    return { category, severity, style, title: eventTitle(event, category, severity) };
  };

  const selected = dayView ? events.find((e) => e.id === selectedId) : null;
  const columns = dayView
    ? "grid-cols-[3.5rem_repeat(4,calc((100%-3.5rem)/2))] md:grid-cols-[3.5rem_minmax(0,1fr)]"
    : "grid-cols-[2.75rem_repeat(7,minmax(0,1fr))] md:grid-cols-[3.5rem_repeat(7,minmax(0,1fr))]";
  const dayColumn = (iso) => (dayView ? `max-md:transform-[translateX(-100%)] ${iso === shown[0] ? "" : "md:hidden"}` : "");

  return (
    <div className="flex min-h-0 flex-1">
      <div
        id="calendar-grid"
        ref={scroller}
        onScroll={(e) => {
          // For browsers too old to know overflow-x: clip.
          if (e.currentTarget.scrollLeft !== 0) e.currentTarget.scrollLeft = 0;
        }}
        className="swipes-sideways min-h-0 flex-1 overflow-x-hidden overflow-y-auto"
      >
        {/* Clipped here, so the days waiting either side give the scroller
            nothing to scroll sideways to. An iPhone does even when it's hidden. */}
        <div className={`grid overflow-x-clip ${columns}`}>
          {/* Day names and the all-day row stay put while the hours scroll. */}
          <div className="sticky top-0 left-0 z-30 row-span-1 flex items-end justify-end border-b border-paper-line bg-background px-1.5 py-1 text-[10px] text-brand-ink/70">
            all-day
          </div>
          {isos.map((iso, i) => {
            const today = iso === todayIso;
            return (
              <div
                key={iso}
                data-day-column={dayView ? "" : undefined}
                data-today={today && !offscreen(iso) ? "" : undefined}
                inert={offscreen(iso)}
                {...drop(iso)}
                className={`@container sticky top-0 z-20 flex min-w-0 flex-col gap-0.5 border-b border-paper-line bg-background px-0.5 py-1 shadow-[inset_1px_0_0_var(--color-paper-line)] [--bar-day:calc(100cqw+0.25rem)] [--bar-gutter:0.125rem] ${dayColumn(iso)} ${offscreen(iso) ? "overflow-hidden [contain:size]" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => openQuick({ date: iso })}
                  aria-label={`Add event on ${iso}`}
                  className="flex flex-col items-center rounded-md outline-none hover:bg-brand-ink/5 focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  {dayView && (
                    <span className={`py-1 text-xs font-semibold md:hidden ${today ? "text-brand-primary" : "text-brand-ink/70"}`}>
                      {shortDayLabel(iso)}
                    </span>
                  )}
                  <span className={`text-[11px] font-semibold text-brand-ink/70 uppercase ${dayView ? "max-md:hidden" : ""}`}>
                    {WEEKDAYS[columnDates[i].getUTCDay()]}
                  </span>
                  <span
                    className={`tabular-figures flex h-8 w-8 items-center justify-center rounded-full text-lg font-semibold ${dayView ? "max-md:hidden" : ""} ${
                      today ? "bg-brand-primary text-brand-primary-ink" : "text-brand-ink"
                    }`}
                  >
                    {columnDates[i].getUTCDate()}
                  </span>
                </button>
                {allDayRows.get(iso).map((row, i) => {
                  // Kept clear so a bar on the days either side stays level.
                  if (!row) return <div key={`gap-${i}`} aria-hidden className="h-[22px]" />;
                  const { marker, event } = row;
                  if (marker) {
                    return (
                      <div
                        key={marker.id}
                        title={marker.label}
                        data-clips={dayView ? undefined : ""}
                        className={`h-[22px] truncate rounded-md bg-brand-ink/5 px-1.5 text-[11px] leading-[22px] text-brand-ink/80 ${dayView ? "" : "max-md:px-1 max-md:text-clip"}`}
                      >
                        {marker.label}
                      </div>
                    );
                  }
                  const { category, severity, title } = block(event);
                  const { className, style, nameStyle } = offscreen(iso)
                    ? barPiece(event, category, iso, iso, iso)
                    : barPiece(event, category, iso, shown[0], shown.at(-1));
                  return (
                    <button
                      key={event.id}
                      type="button"
                      title={title}
                      style={style}
                      {...drag(event, iso)}
                      onClick={() => select(event.id)}
                      className={`event-hover flex h-[22px] min-w-0 items-center px-1.5 text-left text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${className}`}
                    >
                      <span data-clips style={nameStyle} className="flex shrink-0 items-center gap-1">
                        <ConflictIcon severity={severity} color={style.color} />
                        <span className="truncate max-md:text-clip">{event.name}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })}

          <div className="sticky left-0 z-10 bg-background" style={{ height: 24 * HOUR }}>
            {HOURS.map((hour) => (
              <div key={hour} className="relative text-right" style={{ height: HOUR }}>
                {hour > 0 && (
                  <span className="absolute -top-2 right-1.5 text-[11px] text-brand-ink/70">{formatTime(fromMinutes(hour * 60))}</span>
                )}
              </div>
            ))}
          </div>
          {isos.map((iso) => (
            <div
              key={iso}
              data-day-column={dayView ? "" : undefined}
              inert={offscreen(iso)}
              {...drop(iso)}
              onClick={(e) => {
                if (e.target !== e.currentTarget) return;
                const offset = e.clientY - e.currentTarget.getBoundingClientRect().top;
                const start = Math.floor((offset / HOUR) * 2) * 30;
                openQuick({
                  date: iso,
                  startTime: fromMinutes(start),
                  endTime: fromMinutes(start + 60),
                  anchor: { x: e.clientX, y: e.clientY },
                });
              }}
              className={`relative min-w-0 cursor-pointer border-l border-paper-line ${dayColumn(iso)}`}
              style={{
                height: 24 * HOUR,
                backgroundImage: `repeating-linear-gradient(to bottom, transparent 0 ${HOUR - 1}px, var(--color-paper-line) ${HOUR - 1}px ${HOUR}px)`,
              }}
            >
              {layoutDay((byDate.get(iso) ?? []).filter((e) => !isAllDay(e))).map(({ event, start, end, column, columns: count }) => {
                const { severity, style, title } = block(event);
                return (
                  <button
                    key={event.id}
                    type="button"
                    title={title}
                    {...drag(event, iso)}
                    onClick={() => select(event.id)}
                    style={{
                      ...style,
                      top: (start / 60) * HOUR + 1,
                      height: Math.max(((end - start) / 60) * HOUR - 3, 20),
                      left: `calc(${(column / count) * 100}% + 2px)`,
                      width: `calc(${100 / count}% - 4px)`,
                    }}
                    className={`event-hover absolute flex flex-col items-start justify-start overflow-hidden ${dayView ? "" : "max-md:rounded-md max-md:px-1 max-md:text-[11px]"} rounded-lg px-1.5 py-1 text-left text-xs leading-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-1`}
                  >
                    <span className={`flex max-w-full items-start gap-1 font-semibold ${dayView ? "" : "max-md:flex-col"}`}>
                      <ConflictIcon severity={severity} color={event.status === "tentative" ? undefined : style.color} />
                      <span className="min-w-0 wrap-anywhere">{event.name}</span>
                    </span>
                    {/* No room for the time in a week on a phone; the hours beside it say when. */}
                    <span className={`mt-0.5 text-[11px] ${dayView ? "" : "max-md:hidden"}`}>{formatTimeRange(event)}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      {selected && (
        <EventDetails
          event={selected}
          category={categoriesById.get(selected.category)}
          severity={worstSeverity(conflicts.get(selected.id))}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}
