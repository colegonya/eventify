import { describe, it, expect } from "vitest";
import {
  landingMonth,
  parseSemesterFields,
  resolveSemester,
  semesterIdFromLabel,
} from "@/lib/semesters";
import { calendarLinks, semesterForRange } from "@/lib/calendarNav";

const formData = (fields) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
};

describe("semesterIdFromLabel", () => {
  it("slugs a label into something readable in a URL", () => {
    expect(semesterIdFromLabel("Fall 2026", new Set())).toBe("fall-2026");
  });

  it("collapses punctuation and trims stray separators", () => {
    expect(semesterIdFromLabel("  Spring/Summer '27!  ", new Set())).toBe("spring-summer-27");
  });

  it("falls back to a usable id when the label has nothing to slug", () => {
    expect(semesterIdFromLabel("!!!", new Set())).toBe("semester");
  });

  it("suffixes a duplicate rather than colliding", () => {
    // Two semesters sharing an id would share their events, since the id is
    // the Redis key. This is the guard against silently merging two terms.
    expect(semesterIdFromLabel("Fall 2026", new Set(["fall-2026"]))).toBe("fall-2026-2");
  });

  it("keeps counting past the first taken suffix", () => {
    const taken = new Set(["fall-2026", "fall-2026-2", "fall-2026-3"]);

    expect(semesterIdFromLabel("Fall 2026", taken)).toBe("fall-2026-4");
  });
});

describe("parseSemesterFields", () => {
  const valid = { label: "Fall 2026", startDate: "2026-08-24", endDate: "2026-12-12", maxBudget: "10000" };

  it("returns the parsed fields for a complete form", () => {
    const result = parseSemesterFields(formData({ ...valid, maxBudget: "10000" }));

    expect(result.error).toBeUndefined();
    expect(result.fields).toEqual({
      label: "Fall 2026",
      startDate: "2026-08-24",
      endDate: "2026-12-12",
      maxBudgetCents: 1000000,
    });
  });

  it("refuses a blank or unusable budget instead of saving a $0 cap", () => {
    // This used to default to 0, which made every term read as over budget on
    // the first dollar spent.
    for (const maxBudget of ["", "   ", "abc", "-50"]) {
      expect(parseSemesterFields(formData({ ...valid, maxBudget })).error).toBe("budget");
    }
    expect(parseSemesterFields(formData({ ...valid, maxBudget: "0" })).fields.maxBudgetCents).toBe(0);
  });

  it("refuses dates that aren't real, and names that are too long", () => {
    expect(parseSemesterFields(formData({ ...valid, startDate: "2026-02-30" })).error).toBe("dates");
    expect(parseSemesterFields(formData({ ...valid, endDate: "someday" })).error).toBe("dates");
    expect(parseSemesterFields(formData({ ...valid, label: "x".repeat(61) })).error).toBe("nameLength");
  });

  it("names which field was wrong instead of throwing", () => {
    // Next redacts thrown server-action messages in production, so an error
    // code is what lets the page say something more useful than "went wrong".
    expect(parseSemesterFields(formData({ ...valid, label: "   " })).error).toBe("name");
    expect(parseSemesterFields(formData({ ...valid, startDate: "" })).error).toBe("dates");
    expect(parseSemesterFields(formData({ ...valid, endDate: "" })).error).toBe("dates");
  });

  it("rejects a term that ends before it starts", () => {
    const result = parseSemesterFields(
      formData({ ...valid, startDate: "2026-12-12", endDate: "2026-08-24" }),
    );

    expect(result.error).toBe("order");
    expect(result.fields).toBeUndefined();
  });

  it("accepts a single-day term", () => {
    const result = parseSemesterFields(
      formData({ ...valid, startDate: "2026-08-24", endDate: "2026-08-24" }),
    );

    expect(result.error).toBeUndefined();
  });

  it("trims surrounding whitespace off the label it stores", () => {
    expect(parseSemesterFields(formData({ ...valid, label: "  Fall 2026  " })).fields.label).toBe(
      "Fall 2026",
    );
  });
});

describe("choosing a semester", () => {
  // In the order they're stored: oldest first, which is what made the oldest
  // one open by default no matter the date.
  const fall = { id: "fall-2026", startDate: "2026-08-17", endDate: "2026-12-11" };
  const spring = { id: "spring-2027", startDate: "2027-01-11", endDate: "2027-05-07" };
  const semesters = [fall, spring];

  describe("resolveSemester", () => {
    it("opens the semester the URL names, whatever the date", () => {
      expect(resolveSemester(semesters, "fall-2026", "2027-02-01")).toBe(fall);
      expect(resolveSemester(semesters, "spring-2027", "2026-10-01")).toBe(spring);
    });

    it("opens the semester containing today, first and last day included", () => {
      expect(resolveSemester(semesters, undefined, "2026-12-11")).toBe(fall);
      expect(resolveSemester(semesters, undefined, "2027-01-11")).toBe(spring);
      expect(resolveSemester(semesters, undefined, "2027-05-07")).toBe(spring);
    });

    it("opens the next semester between terms", () => {
      expect(resolveSemester(semesters, undefined, "2026-12-12")).toBe(spring);
    });

    it("opens the soonest one when several are still ahead", () => {
      const nextFall = { id: "fall-2027", startDate: "2027-08-16", endDate: "2027-12-10" };
      expect(resolveSemester([nextFall, fall, spring], undefined, "2026-12-20")).toBe(spring);
    });

    it("opens the most recent semester once all of them are over", () => {
      expect(resolveSemester([spring, fall], undefined, "2027-07-01")).toBe(spring);
    });

    it("opens the later-starting one when two contain today", () => {
      const mayTerm = { id: "may-2027", startDate: "2027-05-01", endDate: "2027-05-30" };
      expect(resolveSemester([spring, mayTerm], undefined, "2027-05-03")).toBe(mayTerm);
    });

    it("ignores a semester that no longer exists", () => {
      expect(resolveSemester(semesters, "deleted", "2027-02-01")).toBe(spring);
    });
  });

  describe("calendarLinks", () => {
    it("links to a range in the semester it belongs to", () => {
      const links = calendarLinks(semesters, fall);
      expect(links.month("2026-12")).toBe(`/calendar?semester=${fall.id}&month=2026-12`);
      expect(links.month("2027-01")).toBe(`/calendar?semester=${spring.id}&month=2027-01`);
      expect(links.week("2026-11-18")).toBe(`/calendar?semester=${fall.id}&view=week&week=2026-11-18`);
      expect(links.day("2027-01-20")).toBe(`/calendar?semester=${spring.id}&view=day&day=2027-01-20`);
    });
  });

  describe("semesterForRange", () => {
    it("moves to the semester that covers the dates when the open one doesn't", () => {
      expect(semesterForRange(semesters, fall, "2027-01-01", "2027-01-31")).toBe(spring);
      expect(semesterForRange(semesters, spring, "2026-12-01", "2026-12-31")).toBe(fall);
    });

    it("stays put while the open semester still covers part of the range", () => {
      const overlapping = { id: "winter", startDate: "2026-12-01", endDate: "2027-01-05" };
      expect(semesterForRange([overlapping, ...semesters], fall, "2026-12-01", "2026-12-31")).toBe(fall);
    });

    it("stays put when no semester covers the dates", () => {
      expect(semesterForRange(semesters, fall, "2026-12-20", "2026-12-26")).toBe(fall);
    });
  });

  describe("landingMonth", () => {
    it("opens on today's month during the semester and the week before it", () => {
      expect(landingMonth(spring, "2027-03-09")).toBe("2027-03");
      expect(landingMonth({ ...spring, startDate: "2027-02-03" }, "2027-01-27")).toBe("2027-01");
    });

    it("opens on the first month when the semester is further off", () => {
      expect(landingMonth(spring, "2026-12-12")).toBe("2027-01");
    });

    it("opens on the last month of a semester that's over", () => {
      expect(landingMonth(fall, "2027-02-01")).toBe("2026-12");
    });
  });
});
