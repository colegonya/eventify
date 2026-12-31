import {
  addDays,
  parseISODate,
  formatISODate,
  zonedTimeConverter,
  DEFAULT_DURATION_MINUTES,
} from "@/lib/dates";

function escapeText(text) {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

const isHighSurrogate = (code) => code >= 0xd800 && code <= 0xdbff;
const isLowSurrogate = (code) => code >= 0xdc00 && code <= 0xdfff;

// RFC 5545 line folding: no line may exceed 75 octets; continuations start with a space.
function foldLine(line) {
  const bytes = Buffer.byteLength(line, "utf8");
  if (bytes <= 75) return line;

  const folded = [];
  let rest = line;
  let limit = 75;
  while (Buffer.byteLength(rest, "utf8") > limit) {
    let end = limit;
    while (Buffer.byteLength(rest.slice(0, end), "utf8") > limit) end--;
    // The search above counts bytes but cuts by UTF-16 code unit, and a lone
    // surrogate measures 3 bytes where the whole pair measures 4 — so the
    // limit can be satisfied by a cut straight through an astral character.
    // Both halves then encode as U+FFFD and an emoji in an event name is
    // destroyed in the export. Step back one unit to keep the pair together.
    if (end > 1 && isHighSurrogate(rest.charCodeAt(end - 1)) && isLowSurrogate(rest.charCodeAt(end))) {
      end--;
    }
    folded.push(rest.slice(0, end));
    rest = rest.slice(end);
    limit = 74; // continuation lines lose one octet to the leading space
  }
  folded.push(rest);
  return folded.join("\r\n ");
}

function dateStamp(iso) {
  return iso.replace(/-/g, "");
}

function utcDateTimeStamp(date) {
  return (
    date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z"
  );
}

/**
 * Times are saved as typed, in the organization's own time zone, so they're
 * written here as exact UTC moments. Without a zone, a calendar app reads 8pm as
 * 8pm wherever its owner happens to be. All-day events stay plain dates.
 */
export function buildICS(
  events,
  semesterLabel,
  categoriesById,
  chapterName,
  timeZone,
) {
  const toInstant = zonedTimeConverter(timeZone);
  const hostEvents = events.filter((e) => !categoriesById.get(e.category)?.isOtherOrgCategory);
  const now = utcDateTimeStamp(new Date());

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${chapterName} Social Calendar//EN`,
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeText(`${chapterName} Events - ${semesterLabel}`)}`,
  ];

  for (const event of hostEvents) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${event.id}@social-calendar`);
    lines.push(`DTSTAMP:${now}`);

    if (event.startTime) {
      const start = toInstant(event.startDate, event.startTime);
      let end = null;
      if (event.endTime) {
        // An explicit end time at or before the start time on the same date
        // means the event runs past midnight (22:00-00:00, say), not
        // backwards. Roll DTEND forward a day so it's never before DTSTART --
        // real calendar clients can reject or badly mis-render a
        // negative-duration VEVENT on import. Zero-padded values sort the
        // same as text as they do as times.
        const sortable = (date, time) => `${date}T${time.padStart(5, "0")}`;
        const endsNextDay = sortable(event.endDate, event.endTime) <= sortable(event.startDate, event.startTime);
        const endDate = endsNextDay ? formatISODate(addDays(parseISODate(event.endDate), 1)) : event.endDate;
        end = toInstant(endDate, event.endTime);
      }
      // Covers a missing end time, and a start in the hour the clocks skip,
      // which can move past its own end.
      if (!end || end <= start) end = new Date(start.getTime() + DEFAULT_DURATION_MINUTES * 60_000);
      lines.push(`DTSTART:${utcDateTimeStamp(start)}`);
      lines.push(`DTEND:${utcDateTimeStamp(end)}`);
    } else {
      const exclusiveEnd = formatISODate(addDays(parseISODate(event.endDate), 1));
      lines.push(`DTSTART;VALUE=DATE:${dateStamp(event.startDate)}`);
      lines.push(`DTEND;VALUE=DATE:${dateStamp(exclusiveEnd)}`);
    }

    lines.push(`SUMMARY:${escapeText(event.name)}`);
    lines.push(`CATEGORIES:${escapeText(categoriesById.get(event.category)?.label ?? "Uncategorized")}`);
    lines.push(`STATUS:${event.status === "confirmed" ? "CONFIRMED" : "TENTATIVE"}`);

    const descriptionParts = [`Host: ${event.host}`];
    if (event.notes.trim()) descriptionParts.push(event.notes.trim());
    lines.push(`DESCRIPTION:${descriptionParts.map(escapeText).join("\\n\\n")}`);

    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");

  return lines.map(foldLine).join("\r\n") + "\r\n";
}
