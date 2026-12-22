import { addDays, daysBetween, DEFAULT_DURATION_MINUTES, eventDatesInRange, formatISODate, parseISODate } from "@/lib/dates";

const DAY_MINUTES = 24 * 60;

function timeToMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * When an event runs, in minutes since `originIso`. Counting across days, not
 * within one, is what lets a retreat from Friday 5 PM to Sunday 2 PM clash with
 * Saturday morning, and a party until 2 AM with the next day.
 */
function eventInterval(event, originIso) {
  // Day-only events (no start time) skip the time-overlap check entirely.
  if (!event.startTime) return null;
  const at = (iso, minutes) => daysBetween(originIso, iso) * DAY_MINUTES + minutes;
  const start = at(event.startDate, timeToMinutes(event.startTime));
  if (event.endTime) {
    const end = at(event.endDate, timeToMinutes(event.endTime));
    // An end at or before the start means it runs past midnight
    // (22:00-00:00, say), not backwards.
    return { start, end: end <= start ? end + DAY_MINUTES : end };
  }
  // With no end time, a multi-day event runs through its last day.
  const end = event.endDate > event.startDate ? at(event.endDate, DAY_MINUTES) : start + DEFAULT_DURATION_MINUTES;
  return { start, end };
}

function isHostChapterEvent(event, chapterName) {
  return (event.host ?? "").trim().toLowerCase() === chapterName.trim().toLowerCase();
}

function intervalsOverlap(
  a,
  b,
) {
  return a.start < b.end && b.start < a.end;
}

/**
 * Computes time-overlap conflicts.
 * Game days are excluded by construction — they're never in `events`.
 * `chapterName` decides which events count as the chapter's own.
 */
export function computeConflicts(
  events,
  chapterName,
) {
  // Compared only with events on nearby days: each event is listed on its own
  // days and the day after, since it can run past midnight.
  const originIso = events.reduce((min, e) => (e.startDate < min ? e.startDate : min), events[0]?.startDate ?? "");
  const byDate = new Map();
  for (const event of events) {
    const interval = eventInterval(event, originIso);
    if (!interval) continue;
    const dayAfter = formatISODate(addDays(parseISODate(event.endDate), 1));
    for (const date of eventDatesInRange(event.startDate, dayAfter)) {
      const list = byDate.get(date) ?? [];
      list.push({ event, interval });
      byDate.set(date, list);
    }
  }

  // eventId -> otherEventId -> severity, deduped across multi-day overlaps.
  const conflictsByEvent = new Map();
  const record = (id, otherId, severity) => {
    const existing = conflictsByEvent.get(id) ?? new Map();
    existing.set(otherId, severity);
    conflictsByEvent.set(id, existing);
  };

  for (const dayEvents of byDate.values()) {
    for (let i = 0; i < dayEvents.length; i++) {
      for (let j = i + 1; j < dayEvents.length; j++) {
        const { event: a, interval: intervalA } = dayEvents[i];
        const { event: b, interval: intervalB } = dayEvents[j];
        if (!intervalsOverlap(intervalA, intervalB)) continue;

        const aHost = isHostChapterEvent(a, chapterName);
        const bHost = isHostChapterEvent(b, chapterName);
        // Only the host chapter's own events generate conflicts.
        if (!aHost && !bHost) continue;

        const severity = aHost && bHost ? "major" : "warning";
        record(a.id, b.id, severity);
        record(b.id, a.id, severity);
      }
    }
  }

  const result = new Map();
  for (const [id, others] of conflictsByEvent) {
    result.set(
      id,
      [...others.entries()].map(([otherEventId, severity]) => ({
        otherEventId,
        severity,
      })),
    );
  }
  return result;
}

export function worstSeverity(
  conflicts,
) {
  if (!conflicts || conflicts.length === 0) return null;
  return conflicts.some((c) => c.severity === "major") ? "major" : "warning";
}
