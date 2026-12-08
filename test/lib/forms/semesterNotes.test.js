import { describe, it, expect } from "vitest";
import { parseSemesterNotesForm } from "@/lib/forms/semesterNotes";
import { LIMITS } from "@/lib/validation";

const parse = (notes) => {
  const data = new FormData();
  data.set("notes", notes);
  return parseSemesterNotesForm(data);
};

describe("parseSemesterNotesForm", () => {
  it("keeps line breaks, including blank lines", () => {
    expect(parse("Formal\n\n- book the venue\n- call the DJ").data).toEqual({
      text: "Formal\n\n- book the venue\n- call the DJ",
    });
  });

  it("stores the two-character line breaks a form post sends as one", () => {
    expect(parse("Formal\r\nMixer").data).toEqual({ text: "Formal\nMixer" });
  });

  it("accepts blank, so notes can be cleared", () => {
    expect(parse("")).toEqual({ ok: true, data: { text: "" } });
    expect(parseSemesterNotesForm(new FormData())).toEqual({ ok: true, data: { text: "" } });
  });

  it("accepts exactly the limit, counting each line break once", () => {
    const text = `${"a\n".repeat(LIMITS.semesterNotes / 2 - 1)}ab`;
    expect(text).toHaveLength(LIMITS.semesterNotes);
    expect(parse(text.replace(/\n/g, "\r\n")).data).toEqual({ text });
  });

  it("refuses one character over the limit and says what the limit is", () => {
    const result = parse("a".repeat(LIMITS.semesterNotes + 1));
    expect(result.ok).toBe(false);
    expect(result.error).toBe("Notes can be at most 20000 characters.");
  });
});
