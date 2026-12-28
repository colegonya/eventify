"use client";

import { useState } from "react";
import { DayCell } from "@/components/DayCell";
import { useEditor } from "@/components/EditorProvider";
import { ConflictIcon, FALLBACK_COLOR } from "@/components/calendar/EventMark";
import { useShownEvents } from "@/components/calendar/useShownEvents";
import { worstSeverity } from "@/lib/conflicts";
import { dayLabel, formatISODate, isSameMonth, parseISODate } from "@/lib/dates";
import { formatTime, layoutWeekRows } from "@/lib/timeGrid";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Phone only: the chosen day's events under the grid. */
function DayList({ iso, events, markers, categoriesById, conflicts }) {
  const { openEvent } = useEditor();
  return (
    <section className="min-h-28 flex-1 overflow-y-auto border-t border-paper-line bg-brand-ink/[0.02] px-4 pt-3 pb-24 md:hidden">
      <h3 className="text-xs font-semibold tracking-wide text-brand-ink/70 uppercase">{dayLabel(iso)}</h3>
      {markers.map((marker) => (
        <p key={marker.id} className="mt-2 rounded-md bg-brand-ink/5 px-2 py-1 text-sm text-brand-ink">
          {marker.label}
        </p>
      ))}
      {events.length === 0 && <p className="py-4 text-sm text-brand-ink/70">Nothing planned.</p>}
      <ul className="divide-y divide-paper-line">
        {events.map((event) => {
          const category = categoriesById.get(event.category);
          return (
            <li key={event.id}>
              <button
                type="button"
                onClick={() => openEvent(event.id)}
                className="flex min-h-12 w-full items-stretch gap-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <span className="tabular-figures w-16 shrink-0 text-right text-xs font-semibold text-brand-ink">
                  {event.startTime ? formatTime(event.startTime) : "All day"}
                </span>
                <span className="w-1 shrink-0 rounded-full" style={{ background: category?.color ?? FALLBACK_COLOR }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-brand-ink">{event.name}</span>
                  <span className="block text-xs text-brand-ink/70">
                    {category?.label ?? "Uncategorized"}
                    {event.status === "tentative" ? " · Tentative" : ""}
                  </span>
                </span>
                <ConflictIcon severity={worstSeverity(conflicts.get(event.id))} />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function MonthView({ dates, month, todayIso, events, markers, categories, conflicts }) {
  const categoriesById = new Map(categories.map((c) => [c.id, c]));
  const byDate = useShownEvents(events);
  const markersOn = (iso) => markers.filter((m) => m.date === iso);
  const isos = dates.map(formatISODate);
  const rows = new Map();
  for (let i = 0; i < isos.length; i += 7) {
    const week = layoutWeekRows(isos.slice(i, i + 7), (iso) => byDate.get(iso) ?? [], markers);
    for (const [iso, dayRows] of week) rows.set(iso, dayRows);
  }
  const [selected, setSelected] = useState(todayIso.startsWith(month) ? todayIso : `${month}-01`);

  return (
    <div className="swipes-sideways flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div
        className="grid shrink-0 grid-cols-7 [grid-template-rows:auto_repeat(var(--weeks),3.25rem)] md:flex-[1_0_auto] md:[grid-template-rows:auto_repeat(var(--weeks),minmax(5.25rem,1fr))]"
        style={{ "--weeks": dates.length / 7 }}
      >
        {WEEKDAYS.map((label) => (
          <div
            key={label}
            className="border-paper-line py-1.5 text-center text-[11px] font-semibold text-brand-ink/70 md:border-t md:border-l md:text-xs"
          >
            {label}
          </div>
        ))}
        {dates.map((date, i) => {
          const iso = isos[i];
          return (
            <DayCell
              key={iso}
              date={date}
              iso={iso}
              events={byDate.get(iso) ?? []}
              rows={rows.get(iso)}
              firstIso={isos[i - (i % 7)]}
              lastIso={isos[i - (i % 7) + 6]}
              categoriesById={categoriesById}
              dimmed={!isSameMonth(parseISODate(iso), month)}
              isToday={iso === todayIso}
              selected={iso === selected}
              onSelect={setSelected}
              conflicts={conflicts}
            />
          );
        })}
      </div>
      <DayList
        iso={selected}
        events={byDate.get(selected) ?? []}
        markers={markersOn(selected)}
        categoriesById={categoriesById}
        conflicts={conflicts}
      />
    </div>
  );
}
