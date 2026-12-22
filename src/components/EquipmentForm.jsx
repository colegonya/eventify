"use client";

import { useState, useTransition } from "react";
import { saveEquipmentAction, deleteEquipmentAction } from "@/lib/actions";
import { centsToDisplay, pctOfCap } from "@/lib/budget";
import { DEFAULT_LINE_NAME } from "@/lib/constants";
import { centsToDollarsInput, dollarsToCents } from "@/lib/money";
import { confirmDeleteButton, deleteButton, field as input, iconButton, label, primaryButton, removeButton, secondaryButton, textButton } from "@/components/ui";

let nextLineItemKey = 0;

export function EquipmentForm({
  semesterId,
  item,
  maxBudgetCents,
  otherExpectedCents,
  onClose,
}) {
  const [isPending, startTransition] = useTransition();
  const [lineItems, setLineItems] = useState(() =>
    (item?.actualSpend ?? []).map((line) => ({
      key: `existing-${line.id}`,
      name: line.name,
      amountCents: line.amountCents,
    })),
  );
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [formError, setFormError] = useState(null);
  const [expectedCostInput, setExpectedCostInput] = useState(
    centsToDollarsInput(item?.expectedCostCents ?? null),
  );

  const thisItemExpectedCents = dollarsToCents(expectedCostInput);
  const projectedTotalCents = otherExpectedCents + thisItemExpectedCents;
  const remainingCents = maxBudgetCents - projectedTotalCents;
  const thisItemPct = pctOfCap(thisItemExpectedCents, maxBudgetCents);
  const projectedPct = pctOfCap(projectedTotalCents, maxBudgetCents);
  const remainingPct = pctOfCap(remainingCents, maxBudgetCents);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        setFormError(null);
        startTransition(async () => {
          try {
            const result = await saveEquipmentAction(formData);
            if (result?.ok) onClose();
            else setFormError(result?.error ?? "The item wasn't saved. Try again.");
          } catch {
            setFormError("The item wasn't saved. Check your connection and try again.");
          }
        });
      }}
      className="flex min-h-full flex-col gap-5 rounded-t-2xl bg-background px-4 pb-8 shadow-[var(--shadow-overlay)] md:min-h-0 md:rounded-2xl md:px-7 md:pb-7"
    >
      <input type="hidden" name="semesterId" value={semesterId} />
      {item && <input type="hidden" name="id" value={item.id} />}

      <div className="sticky top-0 z-10 -mx-4 flex flex-col gap-2 rounded-t-2xl border-b border-paper-line bg-background px-4 py-3 md:-mx-7 md:px-7">
        <div className="flex items-center gap-2">
          <button type="button" onClick={onClose} aria-label="Close" className={`-ml-2 ${iconButton}`}>
            ✕
          </button>
          <h2 id="equipment-editor-title" className="text-base font-semibold text-brand-ink">
            {item ? "Edit equipment" : "Add equipment"}
          </h2>
          {!confirmingDelete && (
            <div className="ml-auto flex items-center gap-2">
              {item && (
                <button type="button" onClick={() => setConfirmingDelete(true)} aria-label="Delete item" className={deleteButton}>
                  Delete
                </button>
              )}
              <button type="submit" disabled={isPending} className={primaryButton}>
                {isPending ? "Saving…" : "Save item"}
              </button>
            </div>
          )}
        </div>
        {item && confirmingDelete && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="min-w-0 text-sm wrap-anywhere text-brand-ink/75">Delete &quot;{item.name}&quot;?</span>
            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  try {
                    const result = await deleteEquipmentAction(item.id);
                    if (result?.ok) onClose();
                    else setFormError(result?.error ?? "The item wasn't deleted. Try again.");
                  } catch {
                    setFormError("The item wasn't deleted. Check your connection and try again.");
                  }
                })
              }
              className={confirmDeleteButton}
            >
              {isPending ? "Deleting…" : "Confirm delete"}
            </button>
            <button type="button" onClick={() => setConfirmingDelete(false)} className={secondaryButton}>
              Cancel
            </button>
          </div>
        )}
        {formError && (
          <p role="alert" className="text-sm font-medium text-red-700">
            {formError}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <label className={label}>
          Name
          <input type="text" name="name" required defaultValue={item?.name} className={input} />
        </label>
        <label className={label} title="Lower = more wanted">
          Priority
          <input
            type="number"
            step="1"
            name="priority"
            defaultValue={item?.priority ?? 0}
            className={input}
          />
        </label>
      </div>

      <label className={label}>
        Link <span className="font-normal text-brand-ink/75">(optional)</span>
        <input
          type="url"
          name="link"
          placeholder="https://…"
          defaultValue={item?.link}
          className={input}
        />
      </label>

      <fieldset className="flex min-w-0 flex-col gap-4 rounded-xl border border-paper-line bg-brand-ink/[0.02] p-4">
        <legend className="float-left mb-3 w-full text-[15px] font-semibold text-brand-ink">Budget</legend>

        <div className="clear-both grid grid-cols-2 gap-4">
          <label className={label}>
            Expected cost ($)
            <input
              type="number"
              step="0.01"
              min="0"
              name="expectedCost"
              value={expectedCostInput}
              onChange={(e) => setExpectedCostInput(e.target.value)}
              className={input}
            />
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-brand-ink">
            <input
              type="checkbox"
              name="expectedCostApproved"
              defaultChecked={item?.expectedCostApproval === "approved"}
              className="h-4 w-4 accent-brand-primary"
            />
            Approved
          </label>
        </div>

        {expectedCostInput && (
          <div className="tabular-figures -mt-2 px-1 text-xs text-brand-ink/75">
            {maxBudgetCents > 0 ? (
              <>
                {thisItemPct}% of cap · Total: {centsToDisplay(projectedTotalCents)} (
                {projectedPct}%) ·{" "}
                <span className={remainingCents < 0 ? "font-medium text-red-700" : ""}>
                  {centsToDisplay(remainingCents)} remaining ({remainingPct}%)
                </span>
              </>
            ) : (
              <>Total after save: {centsToDisplay(projectedTotalCents)}</>
            )}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <span className="text-sm text-brand-ink">
            Actual spend line items{" "}
            <span className="font-normal text-brand-ink/75">(adding one marks it purchased)</span>
          </span>
          {lineItems.map((line, index) => (
            <div key={line.key} className="flex items-center gap-2">
              <input
                type="number"
                step="0.01"
                min="0"
                name="actualSpendAmount"
                placeholder="Amount ($)"
                aria-label="Line item amount"
                defaultValue={line.amountCents ? (line.amountCents / 100).toFixed(2) : ""}
                className={`tabular-figures w-28 ${input}`}
              />
              <input
                type="text"
                name="actualSpendName"
                placeholder="Reason (optional)"
                aria-label="Line item reason"
                defaultValue={line.name === DEFAULT_LINE_NAME ? "" : line.name}
                className={`flex-1 ${input}`}
              />
              <button
                type="button"
                onClick={() =>
                  setLineItems((items) => items.filter((_, i) => i !== index))
                }
                aria-label={`Remove line item ${index + 1}`}
                title="Remove"
                className={removeButton}
              >
                ✕
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setLineItems((items) => [
                ...items,
                { key: `new-${nextLineItemKey++}`, name: "", amountCents: 0 },
              ])
            }
            className={`self-start ${textButton}`}
          >
            + Add line item
          </button>
        </div>
      </fieldset>

      <label className={label}>
        Notes
        <textarea name="notes" rows={3} defaultValue={item?.notes} className={input} />
      </label>
    </form>
  );
}
