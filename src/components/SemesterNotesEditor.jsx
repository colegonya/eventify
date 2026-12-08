"use client";

import { saveSemesterNotesAction } from "@/lib/actions";
import { useDebouncedAutosave } from "@/components/useDebouncedAutosave";
import { AutosaveStatus } from "@/components/AutosaveStatus";

export function SemesterNotesEditor({ semesterId, semesterLabel, notes, periodLower }) {
  const { formRef, scheduleSave, status } = useDebouncedAutosave(saveSemesterNotesAction);

  return (
    <form
      ref={formRef}
      onSubmit={(e) => e.preventDefault()}
      onChange={scheduleSave}
      className="flex max-w-2xl flex-col gap-2"
    >
      <input type="hidden" name="semesterId" value={semesterId} />
      {/* No maxLength: it silently cuts off a long paste. The server refuses
          the save instead, and the status line says why. */}
      <textarea
        name="notes"
        defaultValue={notes}
        aria-label={`Notes for ${semesterLabel}`}
        placeholder={`What needs to happen this ${periodLower}? Must-do events, deadlines, who to call, what to do differently.`}
        className="field-sizing-content min-h-96 w-full resize-y rounded-sm border border-paper-line bg-background px-3 py-2 text-sm text-brand-ink outline-none transition-colors placeholder:text-brand-ink/70 focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/15"
      />
      {/* Sticky, so typing at the end of long notes doesn't leave a refused save
          out of sight below the box. */}
      <div className="sticky bottom-0 flex min-h-5 self-end bg-background">
        <AutosaveStatus {...status} />
      </div>
    </form>
  );
}
