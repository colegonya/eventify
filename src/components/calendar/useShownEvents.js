"use client";

import { useEditor } from "@/components/EditorProvider";
import { useCategoryFilter } from "@/components/calendar/FilterProvider";
import { compareByStartTime } from "@/lib/calendarEvents";
import { eventDatesInRange } from "@/lib/dates";

/**
 * Events by date, with a just-dropped event already on its new days (see
 * moveEvent in EditorProvider) and switched-off categories left out.
 * Multi-day events come first so their bars line up across cells.
 */
export function useShownEvents(events) {
  const { movedEvents } = useEditor();
  const { hidden } = useCategoryFilter();
  const byDate = new Map();
  for (const original of events) {
    const event = movedEvents.get(original.id) ?? original;
    if (hidden.has(event.category)) continue;
    for (const date of eventDatesInRange(event.startDate, event.endDate)) {
      const list = byDate.get(date) ?? [];
      list.push(event);
      byDate.set(date, list);
    }
  }
  const spans = (e) => (e.endDate > e.startDate ? 0 : 1);
  for (const list of byDate.values()) list.sort((a, b) => spans(a) - spans(b) || compareByStartTime(a, b));
  return byDate;
}
