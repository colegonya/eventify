"use client";

import { saveSemesterNotesAction } from "@/lib/actions";
import { useDebouncedAutosave } from "@/components/useDebouncedAutosave";
import { AutosaveStatus } from "@/components/AutosaveStatus";
import { field } from "@/components/ui";

export function SemesterNotesEditor({ semesterId, semesterLabel, notes, periodLower }) {
  const { formRef, scheduleSave, status } = useDebouncedAutosave(saveSemesterNotesAction);

  return (
    <form
      ref={formRef}
      onSubmit={(e) => e.preventDefault()}
      onChange={scheduleSave}
      className="flex max-w-3xl flex-col gap-2"
    >
      <input type="hidden" name="semesterId" value={semesterId} />
      {/* No maxLength: it silently cuts off a long paste. The server refuses
          the save instead, and the status line says why. */}
      <textarea
        name="notes"
        defaultValue={notes}
        aria-label={`Notes for ${semesterLabel}`}
        placeholder={`What needs to happen this ${periodLower}? Must-do events, deadlines, who to call, what to do differently.`}
        className={`field-sizing-content min-h-96 w-full resize-y leading-relaxed ${field}`}
      />
      <AutosaveStatus {...status} />
    </form>
  );
}
