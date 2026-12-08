import { z } from "zod";
import { check, LIMITS, optionalText } from "@/lib/validation";

const schema = z.object({ text: optionalText("Notes", LIMITS.semesterNotes) });

/**
 * The Notes tab's one text box. Form posts send each line break as \r\n, so
 * they're converted first; otherwise every line would count twice toward the
 * limit. Blank is valid: it's how notes are cleared.
 */
export function parseSemesterNotesForm(formData) {
  const text = String(formData.get("notes") ?? "").replace(/\r\n/g, "\n");
  return check(schema, { text });
}
