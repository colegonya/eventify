"use client";

import { useId, useState, useTransition } from "react";
import { recordSpendAction } from "@/lib/actions";

const inputClass =
  "tabular-figures rounded-sm border border-brand-ink/20 bg-background px-2 py-1 text-sm text-brand-ink outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/15";

/**
 * Quick entry on a budget row: add a payment or change the expected amount
 * without leaving the page. Anything else stays in the event editor.
 */
export function RecordSpend({ semesterId, eventId, eventName, expectedCents, isShared }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();
  const expected = expectedCents === null ? "" : (expectedCents / 100).toFixed(2);

  function submit(e) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      try {
        const result = await recordSpendAction(formData);
        if (result.ok) {
          setOpen(false);
          setError("");
          setSaved(true);
        } else {
          setError(result.error);
        }
      } catch {
        setError("That didn't save. Check your connection and try again.");
      }
    });
  }

  if (!open) {
    return (
      <div className="mt-1 flex items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setSaved(false);
          }}
          aria-label={`Record spend for ${eventName}`}
          className="py-1 font-medium text-brand-primary hover:underline"
        >
          + Record spend
        </button>
        {saved && (
          <span role="status" className="font-medium text-green-800">
            ✓ Saved
          </span>
        )}
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      className="mt-2 flex flex-wrap items-end gap-2 text-xs text-brand-ink/75"
    >
      <input type="hidden" name="semesterId" value={semesterId} />
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="previousExpectedSpend" value={expected} />
      <label htmlFor={`${id}-paid`} className="flex flex-col gap-1">
        {isShared ? "Paid, full bill ($)" : "Paid ($)"}
        <input id={`${id}-paid`} name="paidAmount" inputMode="decimal" autoFocus className={`${inputClass} w-28`} />
      </label>
      <label htmlFor={`${id}-label`} className="flex flex-col gap-1">
        For (optional)
        <input id={`${id}-label`} name="paidLabel" placeholder="Payment" className={`${inputClass} w-36`} />
      </label>
      <label htmlFor={`${id}-expected`} className="flex flex-col gap-1">
        Expected ($)
        <input
          id={`${id}-expected`}
          name="expectedSpend"
          inputMode="decimal"
          defaultValue={expected}
          className={`${inputClass} w-28`}
        />
      </label>
      <button
        type="submit"
        disabled={isPending}
        className="rounded-sm bg-brand-primary px-3 py-1.5 font-semibold text-white disabled:opacity-60"
      >
        {isPending ? "Saving…" : "Save"}
      </button>
      <button
        type="button"
        onClick={() => {
          setOpen(false);
          setError("");
        }}
        className="px-2 py-1.5 hover:underline"
      >
        Cancel
      </button>
      {error && (
        <p role="alert" className="w-full text-red-700">
          {error}
        </p>
      )}
    </form>
  );
}
