"use client";

import { SubmitButton } from "@/components/SubmitButton";
import { deleteButton } from "@/components/ui";

/**
 * Lives inside the semester's edit form and overrides its action via
 * formAction, so it reuses that form's hidden semesterId instead of needing a
 * second nested form (which HTML doesn't allow).
 */
export function DeleteSemesterButton({ label, periodLower, action, disabled }) {
  return (
    <SubmitButton
      intent="delete"
      pendingLabel="Deleting…"
      formAction={action}
      formNoValidate
      disabled={disabled}
      title={
        disabled
          ? `You can't delete your only ${periodLower}. Create another one first.`
          : undefined
      }
      onClick={(e) => {
        const ok = window.confirm(
          `Delete "${label}"? Its events, markers, contacts, and notes are deleted with it. This can't be undone.`,
        );
        if (!ok) e.preventDefault();
      }}
      className={deleteButton}
    >
      Delete
    </SubmitButton>
  );
}
