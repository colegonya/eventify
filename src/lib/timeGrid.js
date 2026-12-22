import { DEFAULT_DURATION_MINUTES } from "@/lib/dates";

const DAY_MINUTES = 24 * 60;

export function toMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/** "18:30" from minutes past midnight, held inside one day. */
export function fromMinutes(total) {
  const clamped = Math.max(0, Math.min(DAY_MINUTES - 1, total));
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(Math.floor(clamped / 60))}:${pad(clamped % 60)}`;
}

/** "6:30 PM", or "6:30p" when compact. */
export function formatTime(time, compact = false) {
  const total = toMinutes(time);
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  const hour = hours % 12 || 12;
  const clock = minutes ? `${hour}:${String(minutes).padStart(2, "0")}` : `${hour}`;
  const half = hours < 12 ? "AM" : "PM";
  return compact ? `${clock}${half[0].toLowerCase()}` : `${clock} ${half}`;
}

export function formatTimeRange(event) {
  if (!event.startTime) return "All day";
  if (!event.endTime) return formatTime(event.startTime);
  return `${formatTime(event.startTime)} – ${formatTime(event.endTime)}`;
}

/** Whether an event belongs in the all-day row rather than on the hours. */
export function isAllDay(event) {
  return !event.startTime || event.endDate > event.startDate;
}

/**
 * Start and end in minutes. A blank end runs for the default duration, and
 * anything past midnight is cut off at the bottom of the day.
 */
export function eventSpan(event) {
  const start = toMinutes(event.startTime);
  let end = event.endTime ? toMinutes(event.endTime) : start + DEFAULT_DURATION_MINUTES;
  if (end <= start) end = DAY_MINUTES;
  return { start, end: Math.min(end, DAY_MINUTES) };
}

/**
 * Places one day's timed events side by side where they overlap. Each result
 * has a column index and the number of columns in its overlapping group.
 */
export function layoutDay(events) {
  const items = events
    .map((event) => ({ event, ...eventSpan(event) }))
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const placed = [];
  let group = [];
  let columnEnds = [];
  let groupEnd = 0;
  const flush = () => {
    for (const item of group) placed.push({ ...item, columns: columnEnds.length });
    group = [];
    columnEnds = [];
  };

  for (const item of items) {
    if (item.start >= groupEnd) flush();
    let column = columnEnds.findIndex((end) => end <= item.start);
    if (column === -1) column = columnEnds.length;
    columnEnds[column] = item.end;
    groupEnd = Math.max(groupEnd, item.end);
    group.push({ ...item, column });
  }
  flush();
  return placed;
}

/** The hour to scroll to: just above the earliest event, or the morning. */
export function firstHour(events) {
  const starts = events.filter((e) => !isAllDay(e)).map((e) => toMinutes(e.startTime));
  if (starts.length === 0) return 8;
  return Math.max(0, Math.floor(Math.min(...starts) / 60) - 1);
}

/**
 * Gives everything in one week a row, so an event running over several days
 * stays on the same row the whole way across. Takes the week's dates, a
 * function from a date to its events in display order, and the markers.
 * Returns each date's rows from the top, each `{ marker }`, `{ event }`, or
 * null where a bar on the neighboring days needs the row kept clear.
 *
 * A marker repeated on consecutive days ("Spring Break") is kept level too.
 * One-day items then fill the first free row, which closes most of the gaps.
 */
export function layoutWeekRows(isos, eventsOn, markers) {
  const long = [];
  const short = [];

  const runs = [];
  isos.forEach((iso, day) => {
    for (const marker of markers.filter((m) => m.date === iso)) {
      const run = runs.find((r) => r.label === marker.label && r.cells.length + r.day === day);
      if (run) run.cells.push({ marker });
      else runs.push({ label: marker.label, day, from: iso, cells: [{ marker }] });
    }
  });
  for (const run of runs) (run.cells.length > 1 ? long : short).push(run);

  const bars = new Map();
  isos.forEach((iso, day) => {
    for (const event of eventsOn(iso)) {
      if (event.endDate === event.startDate) short.push({ day, cells: [{ event }] });
      else if (bars.has(event.id)) bars.get(event.id).cells.push({ event });
      else bars.set(event.id, { day, from: event.startDate, cells: [{ event }] });
    }
  });
  long.push(...bars.values());
  long.sort((a, b) => a.from.localeCompare(b.from) || b.cells.length - a.cells.length);

  const days = isos.map(() => []);
  for (const { day, cells } of [...long, ...short]) {
    let row = 0;
    while (cells.some((_, i) => days[day + i][row])) row++;
    cells.forEach((cell, i) => (days[day + i][row] = cell));
  }
  return new Map(isos.map((iso, day) => [iso, Array.from(days[day], (cell) => cell ?? null)]));
}
