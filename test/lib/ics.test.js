import { describe, it, expect } from "vitest";
import { buildICS } from "@/lib/ics";

const categoriesById = new Map([
  ["mixer", { id: "mixer", label: "Mixer", isOtherOrgCategory: false }],
  ["other", { id: "other", label: "Other Org Event", isOtherOrgCategory: true }],
]);

const event = (overrides) => ({
  id: "e1",
  name: "Fall Mixer",
  category: "mixer",
  host: "Pike",
  startDate: "2026-10-24",
  endDate: "2026-10-24",
  startTime: null,
  endTime: null,
  status: "confirmed",
  notes: "",
  ...overrides,
});

const build = (events, timeZone = "America/Los_Angeles") =>
  buildICS(events, "Fall 2026", categoriesById, "Pike", timeZone);
const lineOf = (ics, prefix) =>
  ics.split("\r\n").find((l) => l.startsWith(prefix));

describe("buildICS", () => {
  it("leaves out events the chapter isn't hosting", () => {
    const ics = build([
      event({ id: "ours" }),
      event({ id: "theirs", category: "other", name: "Their Formal" }),
    ]);

    expect(ics).toContain("UID:ours@social-calendar");
    expect(ics).not.toContain("Their Formal");
  });

  it("writes a day-only event as a DATE range ending the next day", () => {
    // DTEND is exclusive for all-day events, so a one-day event ends on the
    // 25th. Writing the 24th would make it vanish from most calendar clients.
    const ics = build([event()]);

    expect(lineOf(ics, "DTSTART;VALUE=DATE:")).toBe("DTSTART;VALUE=DATE:20261024");
    expect(lineOf(ics, "DTEND;VALUE=DATE:")).toBe("DTEND;VALUE=DATE:20261025");
  });

  it("rolls DTEND past midnight rather than emitting a negative duration", () => {
    const ics = build([event({ startTime: "22:00", endTime: "00:30" })]);

    expect(lineOf(ics, "DTSTART:")).toBe("DTSTART:20261025T050000Z");
    // 10pm to 12:30am Pacific. Same calendar date in, next date out: a VEVENT whose end precedes its
    // start gets rejected or mis-rendered on import.
    expect(lineOf(ics, "DTEND:")).toBe("DTEND:20261025T073000Z");
  });

  it("gives a start-time-only event the default duration", () => {
    const ics = build([event({ startTime: "21:00" })]);

    expect(lineOf(ics, "DTEND:")).toBe("DTEND:20261025T070000Z");
  });

  it("writes times as exact moments in the organization's time zone", () => {
    const evening = event({ startTime: "20:00", endTime: "22:00" });

    expect(lineOf(build([evening]), "DTSTART:")).toBe("DTSTART:20261025T030000Z");
    expect(lineOf(build([evening], "America/New_York"), "DTSTART:")).toBe("DTSTART:20261025T000000Z");
    expect(lineOf(build([evening], "Asia/Kolkata"), "DTEND:")).toBe("DTEND:20261024T163000Z");
  });

  it("follows daylight saving, so 8pm stays 8pm after the clocks change", () => {
    const after = event({ startDate: "2026-11-07", endDate: "2026-11-07", startTime: "20:00", endTime: "22:00" });

    expect(lineOf(build([after]), "DTSTART:")).toBe("DTSTART:20261108T040000Z");
  });

  it("never ends an event before it starts on the night an hour is skipped", () => {
    // 2:30am doesn't exist on 2027-03-14 in Los Angeles, so it moves to 3:30,
    // past the 3:00 end.
    const skipped = event({ startDate: "2027-03-14", endDate: "2027-03-14", startTime: "02:30", endTime: "03:00" });
    const ics = build([skipped]);

    expect(lineOf(ics, "DTSTART:")).toBe("DTSTART:20270314T103000Z");
    expect(lineOf(ics, "DTEND:") > "DTEND:20270314T103000Z").toBe(true);
  });

  it("escapes the characters that would otherwise break a field in two", () => {
    const ics = build([
      event({ name: "Formal; black tie, fancy", notes: "line one\nline two" }),
    ]);

    expect(lineOf(ics, "SUMMARY:")).toBe("SUMMARY:Formal\\; black tie\\, fancy");
    expect(ics).toContain("line one\\nline two");
  });

  it("keeps an emoji intact when it lands on a fold boundary", () => {
    // Folding slices by UTF-16 code unit while measuring UTF-8 bytes, so a
    // surrogate pair straddling the 75-octet limit can be cut in half. Each
    // half then encodes as U+FFFD and the emoji is silently destroyed. The
    // padding below puts the pair exactly on that boundary.
    const name = `${"A".repeat(64)}🎉${"B".repeat(20)}`;
    const ics = build([event({ name })]);

    const roundTripped = Buffer.from(ics, "utf8").toString("utf8");
    expect(roundTripped).not.toContain("�");
    expect(roundTripped).toContain("🎉");
  });

  it("folds a long line at the octet limit with a leading-space continuation", () => {
    const ics = build([event({ name: "A".repeat(200) })]);

    for (const line of ics.split("\r\n")) {
      expect(Buffer.byteLength(line, "utf8")).toBeLessThanOrEqual(75);
    }
    expect(ics).toContain("\r\n ");
  });

  it("marks a tentative event TENTATIVE and a confirmed one CONFIRMED", () => {
    expect(build([event()])).toContain("STATUS:CONFIRMED");
    expect(build([event({ status: "tentative" })])).toContain("STATUS:TENTATIVE");
  });
});
