"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { saveEventAction, deleteEventAction } from "@/lib/actions";
import {
  centsToDisplay,
  computeContribution,
  isExcludedFromBudgetTotal,
  needsBudgetApproval,
  pctOfCap,
} from "@/lib/budget";
import {
  addDays,
  dayLabel,
  daysBetween,
  DEFAULT_DURATION_MINUTES,
  formatISODate,
  parseISODate,
} from "@/lib/dates";
import { centsToDollarsInput, dollarsToCents } from "@/lib/money";
import { DEFAULT_LINE_NAME } from "@/lib/constants";
import { semesterForCopy } from "@/lib/duplicateEvent";
import { DrinkCalculator } from "@/components/DrinkCalculator";
import { confirmDeleteButton, field as input, label, secondaryButton } from "@/components/ui";

let nextLineItemKey = 0;

// Scrolling the form with the pointer over a focused number box would
// otherwise change the amount in it.
const ignoreWheel = (e) => e.currentTarget.blur();

// Everything the form would submit, as one string, so "has anything changed"
// is a comparison against the copy taken when the form opened. That covers
// every field, line items and drink rows included, without each one having
// to report its own edits.
const snapshot = (form) =>
  JSON.stringify(Array.from(new FormData(form), ([name, value]) => [name, String(value)]));

export function EventForm({
  semesterId,
  semesters = [],
  chapterName,
  event,
  // What was typed into quick add before "More options", or the event being
  // duplicated (see duplicateDraft).
  draft = null,
  defaultDate,
  maxBudgetCents,
  otherEventsExpectedCents,
  // False for an event from another semester, whose budget this page hasn't read.
  showBudgetTotal = true,
  categories,
  categorySpendStats,
  drinkPresets,
  drinkItemGroups,
  onClose,
  onDuplicate,
  // Close unless there are edits, in which case ask first. Escape and a
  // click outside go through this too, via setCloseGuard.
  onRequestClose = onClose,
  setCloseGuard,
}) {
  const [isPending, startTransition] = useTransition();
  const [lineItems, setLineItems] = useState(() =>
    (event?.actualSpend ?? []).map((item) => ({
      key: `existing-${item.id}`,
      name: item.name,
      amount: item.amountCents ? (item.amountCents / 100).toFixed(2) : "",
    })),
  );
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [formError, setFormError] = useState(null);
  // What to do once the edits are discarded: "close" or "duplicate".
  const [confirmingDiscard, setConfirmingDiscard] = useState(null);
  const formRef = useRef(null);
  const openedAs = useRef(null);
  const keepEditingRef = useRef(null);
  const nameRef = useRef(null);
  const endDateRef = useRef(null);
  const startDateRef = useRef(null);
  const initial = event ?? draft;
  const isCopy = !event && Boolean(draft?.isCopy);
  // A copy starts with no date, so it can't be saved on top of the original.
  const initialStartDate = isCopy ? "" : (event?.startDate ?? defaultDate);
  const lastStartDate = useRef(initialStartDate);
  const [copyDate, setCopyDate] = useState("");

  // Moving the start date takes the end date with it, so a one-day event stays
  // one day and a longer one keeps its length.
  const moveEndDateWith = (startDate) => {
    // A year that is still being typed reads as 0002, 0020 and so on.
    if (!startDate || startDate < "1000") return;
    const end = endDateRef.current;
    const endFor = (length) => formatISODate(addDays(parseISODate(startDate), length));
    if (isCopy && !lastStartDate.current) {
      // The copy's first date: it runs as long as the original did.
      if (!end.value) end.value = endFor(draft.lengthDays);
    } else if (end.value && lastStartDate.current) {
      const length = daysBetween(lastStartDate.current, end.value);
      if (length >= 0) end.value = endFor(length);
    }
    lastStartDate.current = startDate;
  };

  // A new event starts in the Name box, and a copy on the date it needs. A
  // frame later, so the dialog has already noted what to hand focus back to on
  // close.
  useEffect(() => {
    if (event) return;
    const frame = requestAnimationFrame(() => (isCopy ? startDateRef : nameRef).current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [event, isCopy]);

  // True, and asks, if there are edits to lose.
  const askBeforeDiscarding = (next) => {
    if (!formRef.current || snapshot(formRef.current) === openedAs.current) return false;
    setConfirmingDiscard(next);
    return true;
  };

  useEffect(() => {
    // A typed title carried over from quick add is already worth asking about.
    openedAs.current = draft?.name && !draft.isCopy ? null : snapshot(formRef.current);
    setCloseGuard?.(() => askBeforeDiscarding("close"));
    return () => setCloseGuard?.(null);
  }, [setCloseGuard, draft]);

  // Focus lands on the safe choice, which also scrolls the question into view
  // on a long form.
  useEffect(() => {
    if (confirmingDiscard) keepEditingRef.current?.focus();
  }, [confirmingDiscard]);

  const [categoryId, setCategoryId] = useState(
    initial?.category ?? categories[0]?.id ?? "",
  );
  const [host, setHost] = useState(initial?.host || chapterName);
  const [expectedSpendInput, setExpectedSpendInput] = useState(
    draft ? draft.expectedSpend : centsToDollarsInput(event?.expectedSpendCents ?? null),
  );
  const [hostShareInput, setHostShareInput] = useState(
    initial?.hostShareFraction != null ? String(Math.round(initial.hostShareFraction * 100)) : "",
  );
  const [revenueInput, setRevenueInput] = useState(
    centsToDollarsInput(initial?.revenueCents ?? null),
  );
  const [actualRevenueInput, setActualRevenueInput] = useState(
    centsToDollarsInput(event?.actualRevenueCents ?? null),
  );
  const selectedCategory = categories.find((c) => c.id === categoryId);
  const countsRevenue = selectedCategory?.netsRevenue ?? false;
  const [showAdditionalDetails, setShowAdditionalDetails] = useState(
    Boolean(initial?.hostShareFraction != null || (countsRevenue && initial?.revenueCents != null)),
  );
  // Amounts the category doesn't count. Their boxes are hidden, not emptied.
  const keptRevenue = countsRevenue
    ? []
    : [
        [revenueInput, "expected"],
        [actualRevenueInput, "collected"],
      ].filter(([amount]) => dollarsToCents(amount) > 0);

  const shownSemester = semesters.find((s) => s.id === semesterId);
  const copySemester = isCopy && shownSemester ? semesterForCopy(semesters, shownSemester, copyDate) : null;
  const savesElsewhere = Boolean(copySemester) && copySemester.id !== semesterId;
  const copyOutsideDates =
    Boolean(copySemester && copyDate) &&
    !savesElsewhere &&
    (copyDate < copySemester.startDate || copyDate > copySemester.endDate);
  const categoryStats = categorySpendStats[categoryId];

  const thisEventExpectedCents = computeContribution({
    netsRevenue: countsRevenue,
    expectedSpendCents: dollarsToCents(expectedSpendInput),
    actualSpendCents: 0,
    hostShareFraction: hostShareInput ? Number(hostShareInput) / 100 : null,
    revenueCents: dollarsToCents(revenueInput),
  }).expectedContributionCents;
  const projectedTotalCents =
    otherEventsExpectedCents + (isExcludedFromBudgetTotal(selectedCategory) ? 0 : thisEventExpectedCents);
  const remainingCents = maxBudgetCents - projectedTotalCents;
  const thisEventPct = pctOfCap(thisEventExpectedCents, maxBudgetCents);
  const projectedPct = pctOfCap(projectedTotalCents, maxBudgetCents);

  // Both figures are whole-event amounts as typed, so they compare directly.
  const spentCents = lineItems.reduce((sum, item) => sum + dollarsToCents(item.amount), 0);
  const overExpectedCents = expectedSpendInput ? spentCents - dollarsToCents(expectedSpendInput) : null;

  const sublabel = "text-xs font-normal text-brand-ink/75";
  // Title tier, not Label — a fieldset legend names a group of real content,
  // not chrome, so it shouldn't share the small-caps register table headers use.
  const sectionLegend = "float-left mb-3 w-full text-[15px] font-semibold text-brand-ink";
  const subheading = "clear-both text-sm font-semibold text-brand-ink";

  return (
    <form
      ref={formRef}
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !isPending && !confirmingDelete) {
          e.preventDefault();
          formRef.current.requestSubmit();
        }
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        const startDate = String(formData.get("startDate") ?? "");
        const endDate = String(formData.get("endDate") ?? "").trim();
        if (endDate && endDate < startDate) {
          setFormError("End date cannot be before start date.");
          return;
        }

        // Reject unparseable dollar/percent input instead of silently saving $0.
        const numericFields = [
          { label: "Expected spend", value: expectedSpendInput },
          { label: "Host share", value: hostShareInput, max: 100 },
          { label: "Revenue", value: revenueInput },
          { label: "Revenue collected", value: actualRevenueInput },
        ];
        for (const field of numericFields) {
          const raw = field.value.trim();
          if (!raw) continue;
          const parsed = Number(raw);
          if (!Number.isFinite(parsed)) {
            setFormError(`${field.label} must be a number.`);
            return;
          }
          if (parsed < 0) {
            setFormError(`${field.label} cannot be negative.`);
            return;
          }
          if (field.max !== undefined && parsed > field.max) {
            setFormError(`${field.label} cannot be more than ${field.max}.`);
            return;
          }
        }
        for (const amount of formData.getAll("actualSpendAmount")) {
          const raw = String(amount).trim();
          if (!raw) continue;
          const parsed = Number(raw);
          if (!Number.isFinite(parsed)) {
            setFormError("Every actual-spend amount must be a number.");
            return;
          }
          if (parsed < 0) {
            setFormError("Actual-spend amounts cannot be negative.");
            return;
          }
        }

        setFormError(null);
        startTransition(async () => {
          try {
            const result = await saveEventAction(formData);
            if (result?.ok) {
              onClose();
              // The copy is usually months from what's on screen.
              if (isCopy) {
                toast.success(
                  `Added "${formData.get("name")}" on ${dayLabel(startDate)}${savesElsewhere ? ` in ${copySemester.label}` : ""}`,
                );
              }
            } else setFormError(result?.error ?? "The event wasn't saved. Try again.");
          } catch {
            setFormError("The event wasn't saved. Check your connection and try again.");
          }
        });
      }}
      className="mx-auto flex min-h-full max-w-4xl flex-col gap-5 rounded-t-2xl bg-background px-4 pb-8 shadow-[var(--shadow-overlay)] md:min-h-0 md:rounded-2xl md:px-7 md:pb-7"
    >
      <input type="hidden" name="semesterId" value={copySemester?.id ?? semesterId} />
      {event && <input type="hidden" name="id" value={event.id} />}

      <div className="sticky top-0 z-10 -mx-4 flex flex-col gap-2 rounded-t-2xl border-b border-paper-line bg-background px-4 py-3 md:-top-4 md:-mx-7 md:px-7">
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={onRequestClose}
            aria-label="Close"
            className="-ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-brand-ink/75 transition-colors hover:bg-brand-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            ✕
          </button>
          <h2 id="event-editor-title" className="min-w-0 truncate text-base font-semibold text-brand-ink">
            {event ? "Edit Event" : isCopy ? "Duplicate Event" : "Add Event"}
          </h2>
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            {event && onDuplicate && !confirmingDelete && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  if (!askBeforeDiscarding("duplicate")) onDuplicate(event);
                }}
                aria-label="Duplicate event"
                className="rounded-lg px-2 py-2 text-sm text-brand-ink transition-colors hover:bg-brand-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary disabled:opacity-60 sm:px-3"
              >
                Duplicate
              </button>
            )}
            {event && !confirmingDelete && (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                aria-label="Delete event"
                className="rounded-lg px-2 py-2 text-sm text-brand-ink transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary sm:px-3"
              >
                <span className="sm:hidden">Delete</span>
                <span className="hidden sm:inline">Delete event</span>
              </button>
            )}
            {!confirmingDelete && (
              <button
                type="submit"
                disabled={isPending || categories.length === 0}
                className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-brand-primary-ink transition-all duration-150 hover:brightness-110 active:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 disabled:opacity-60 sm:px-6"
              >
                {isPending ? "Saving…" : <>Save<span className="max-sm:sr-only"> event</span></>}
              </button>
            )}
          </div>
        </div>
          {event && confirmingDelete && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="min-w-0 text-sm wrap-anywhere text-brand-ink/75">Delete &quot;{event.name}&quot;?</span>
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    try {
                      const result = await deleteEventAction(semesterId, event.id);
                      if (result?.ok) {
                        onClose();
                        toast.success(`Deleted "${event.name}"`);
                      }
                      else setFormError(result?.error ?? "The event wasn't deleted. Try again.");
                    } catch {
                      setFormError("The event wasn't deleted. Check your connection and try again.");
                    }
                  })
                }
                className={confirmDeleteButton}
              >
                {isPending ? "Deleting…" : "Confirm delete"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className={secondaryButton}
              >
                Cancel
              </button>
            </div>
          )}
        {confirmingDiscard && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2"
          >
            <span className="text-sm font-medium text-brand-ink">{confirmingDiscard === "duplicate" ? "Duplicate without your unsaved changes?" : "Discard your changes?"}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={confirmingDiscard === "duplicate" ? () => onDuplicate(event) : onClose}
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
              >
                {confirmingDiscard === "duplicate" ? "Discard and duplicate" : "Discard"}
              </button>
              <button
                ref={keepEditingRef}
                type="button"
                onClick={() => setConfirmingDiscard(null)}
                className={secondaryButton}
              >
                Keep editing
              </button>
            </div>
          </div>
        )}

        {formError && (
          <p role="alert" className="text-sm font-medium text-red-700">
            {formError}
          </p>
        )}

      </div>

      <label className="flex flex-col text-xs text-brand-ink/70">
        Name
        <input
          ref={nameRef}
          type="text"
          name="name"
          required
          defaultValue={initial?.name}
          className="w-full border-b-2 border-paper-line bg-transparent py-1 text-2xl font-semibold text-brand-ink outline-none transition-colors focus:border-brand-primary"
        />
      </label>

      {isCopy && (
        <p className="-mt-2 text-sm text-brand-ink/75">
          Pick a date for the copy. Actual spending, revenue collected and budget approval start fresh.
        </p>
      )}

      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="flex min-w-0 flex-col gap-5">
      <fieldset className="flex min-w-0 flex-col gap-3">
        <legend className="sr-only">Schedule</legend>

        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <label className={`min-w-0 ${label}`}>
            Start date
            <input
              type="date"
              ref={startDateRef}
              name="startDate"
              required
              defaultValue={initialStartDate}
              onChange={(e) => {
                moveEndDateWith(e.target.value);
                // Skips a year that is still being typed, as above.
                if (isCopy) setCopyDate(e.target.value < "1000" ? "" : e.target.value);
              }}
              className={`min-w-0 ${input}`}
            />
          </label>
          <label className={`min-w-0 ${label}`}>
            End date
            <input ref={endDateRef} type="date" name="endDate" defaultValue={event?.endDate ?? ""} className={`min-w-0 ${input}`} />
          </label>
          <label className={`min-w-0 ${label}`}>
            Start time
            <input type="time" name="startTime" defaultValue={initial?.startTime ?? ""} className={`min-w-0 ${input}`} />
          </label>
          <label className={`min-w-0 ${label}`}>
            End time
            <input type="time" name="endTime" defaultValue={initial?.endTime ?? ""} className={`min-w-0 ${input}`} />
          </label>
        </div>
        <p className={sublabel}>
          Times are optional. A blank end time means {DEFAULT_DURATION_MINUTES / 60} hours. Set an end date only for
          multi-day events.
        </p>
        {savesElsewhere && (
          <p role="status" className="text-sm font-medium text-brand-ink">
            This date is in {copySemester.label}, so the copy goes on that calendar and budget.
          </p>
        )}
        {copyOutsideDates && (
          <p role="status" className="text-sm font-medium text-brand-ink">
            This date is outside {copySemester.label}, but the copy will count toward its budget.
          </p>
        )}
      </fieldset>

      <fieldset className="min-w-0">
        <legend className="mb-1.5 text-sm text-brand-ink">Status</legend>
        <div className="flex w-full max-w-xs rounded-lg bg-brand-ink/5 p-0.5">
          {[
            ["tentative", "Tentative"],
            ["confirmed", "Confirmed"],
          ].map(([value, text]) => (
            <label key={value} className="flex-1 cursor-pointer">
              <input
                type="radio"
                name="status"
                value={value}
                defaultChecked={(initial?.status ?? "tentative") === value}
                className="peer sr-only"
              />
              <span className="block rounded-md px-3 py-1.5 text-center text-sm text-brand-ink transition-colors peer-checked:bg-background peer-checked:font-semibold peer-checked:shadow-[var(--shadow-hover)] hover:bg-brand-ink/5 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-primary peer-focus-visible:ring-offset-1">
                {text}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {categories.length === 0 ? (
        <p className="text-sm text-red-600">
          No categories yet. Add one from the Categories tab before creating an event.
        </p>
      ) : (
        <div className={selectedCategory?.isOtherOrgCategory ? "grid gap-4 sm:grid-cols-2" : "grid gap-4"}>
          <label className={label}>
            Category
            <select
              name="category"
              required
              value={categoryId}
              onChange={(e) => {
                const nextCategoryId = e.target.value;
                setCategoryId(nextCategoryId);
                const nextCategory = categories.find((c) => c.id === nextCategoryId);
                // A kept amount starts counting again, so show it.
                if (nextCategory?.netsRevenue && revenueInput) setShowAdditionalDetails(true);
                // Host only means anything for another org's category (whose
                // org hosted it). Keep it in sync so it can't silently go stale.
                if (nextCategory?.isOtherOrgCategory) {
                  if (host === chapterName) setHost("");
                } else {
                  setHost(chapterName);
                }
              }}
              className={input}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          {/* Host only matters when another org runs the event; otherwise it is this one. */}
          {selectedCategory?.isOtherOrgCategory ? (
            <label className={label}>
              <span>
                Host <span className={sublabel}>(which org)</span>
              </span>
              <input
                type="text"
                name="host"
                required
                value={host}
                onChange={(e) => setHost(e.target.value)}
                className={input}
              />
            </label>
          ) : (
            <input type="hidden" name="host" value={host} />
          )}
        </div>
      )}

      <label className={label}>
        Notes
        <textarea name="notes" rows={4} defaultValue={initial?.notes} className={input} />
      </label>
        </div>

      {/* min-w-0: a fieldset otherwise grows to its widest content and spills past the dialog on a phone. */}
      <fieldset className="flex min-w-0 flex-col gap-4 rounded-xl border border-paper-line bg-brand-ink/[0.02] p-4">
        <legend className={sectionLegend}>Budget</legend>

        <h3 className={subheading}>Expected</h3>

        <DrinkCalculator
          categoryId={categoryId}
          categoryLabel={selectedCategory?.label ?? ""}
          presets={drinkPresets}
          groups={drinkItemGroups}
          onUseTotal={(dollars) => setExpectedSpendInput(dollars)}
        />

        {categoryStats && (categoryStats.avgExpectedCents !== null || categoryStats.avgActualCents !== null) && (
          <p className="text-xs text-brand-ink/75">
            {selectedCategory?.label} typically runs{" "}
            {categoryStats.avgExpectedCents !== null && (
              <>
                {centsToDisplay(categoryStats.avgExpectedCents)} expected
                {categoryStats.expectedSampleSize > 1
                  ? ` (avg of ${categoryStats.expectedSampleSize})`
                  : ""}
              </>
            )}
            {categoryStats.avgExpectedCents !== null && categoryStats.avgActualCents !== null && " · "}
            {categoryStats.avgActualCents !== null && (
              <>
                {centsToDisplay(categoryStats.avgActualCents)} actual
                {categoryStats.actualSampleSize > 1
                  ? ` (avg of ${categoryStats.actualSampleSize})`
                  : ""}
              </>
            )}
          </p>
        )}

        <div className="grid grid-cols-2 gap-4">
          <label className={label}>
            Expected spend ($)
            <input
              type="number"
              inputMode="decimal"
              onWheel={ignoreWheel}
              step="0.01"
              min="0"
              name="expectedSpend"
              value={expectedSpendInput}
              onChange={(e) => setExpectedSpendInput(e.target.value)}
              className={input}
            />
          </label>
          {needsBudgetApproval(selectedCategory) ? (
            <label className="flex items-center gap-2 self-end pb-2 text-sm text-brand-ink">
              <input
                type="checkbox"
                name="expectedSpendApproved"
                defaultChecked={event?.expectedSpendApproval === "approved"}
                className="h-4 w-4 accent-brand-primary"
              />
              Approved
            </label>
          ) : (
            // Nothing to approve in an excluded category, but keep an existing
            // approval alive so moving the event back into a budgeted category
            // doesn't silently reset it to pending.
            event?.expectedSpendApproval === "approved" && (
              <input type="hidden" name="expectedSpendApproved" value="on" />
            )
          )}
        </div>

        {expectedSpendInput && showBudgetTotal && !savesElsewhere && (
          <div className="tabular-figures -mt-2 px-1 text-xs text-brand-ink/75">
            {maxBudgetCents > 0 ? (
              <>
                {thisEventPct}% of the cap. Total with this event: {centsToDisplay(projectedTotalCents)} (
                {projectedPct}%),{" "}
                <span className={remainingCents < 0 ? "font-medium text-red-700" : ""}>
                  {centsToDisplay(Math.abs(remainingCents))} {remainingCents < 0 ? "over the cap" : "left"}
                </span>
                .
              </>
            ) : (
              <>Total after save: {centsToDisplay(projectedTotalCents)}</>
            )}
          </div>
        )}

        <div className="border-t border-paper-line pt-3">
          <button
            type="button"
            onClick={() => setShowAdditionalDetails((v) => !v)}
            className="flex w-full items-center justify-between rounded-lg py-1.5 text-sm font-medium text-brand-ink transition-colors hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40"
          >
            {countsRevenue ? "Co-host share and revenue" : "Co-host share"}
            <span className="text-xs font-normal text-brand-ink/75">
              {showAdditionalDetails ? "Hide" : "Show"}
            </span>
          </button>

          <div
            className={`grid grid-cols-2 gap-4 ${
              showAdditionalDetails ? "mt-3" : "hidden"
            }`}
          >
            <label className={label}>
              Host&apos;s share (%) <span className={sublabel}>(co-hosted only)</span>
              <input
                type="number"
                inputMode="decimal"
                onWheel={ignoreWheel}
                step="1"
                min="0"
                max="100"
                name="hostShareFraction"
                value={hostShareInput}
                onChange={(e) => setHostShareInput(e.target.value)}
                className={input}
              />
            </label>
            {countsRevenue && (
              <label className={label}>
                Revenue ($) <span className={sublabel}>(whole event)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  onWheel={ignoreWheel}
                  step="0.01"
                  min="0"
                  name="revenue"
                  value={revenueInput}
                  onChange={(e) => setRevenueInput(e.target.value)}
                  className={input}
                />
              </label>
            )}
          </div>
        </div>

        <h3 className={`border-t border-paper-line pt-3 ${subheading}`}>Actual</h3>

        <div className="flex flex-col gap-2">
          <span className="text-sm text-brand-ink">Actual spend line items</span>
          {lineItems.map((item, index) => (
            <div key={item.key} className="flex items-center gap-2">
              <input
                type="number"
                inputMode="decimal"
                onWheel={ignoreWheel}
                step="0.01"
                min="0"
                name="actualSpendAmount"
                autoFocus={item.key.startsWith("new-")}
                placeholder="Amount ($)"
                aria-label="Line item amount"
                value={item.amount}
                onChange={(e) => {
                  const amount = e.target.value;
                  setLineItems((items) => items.map((it, i) => (i === index ? { ...it, amount } : it)));
                }}
                className={`tabular-figures w-24 text-right sm:w-28 ${input}`}
              />
              <input
                type="text"
                name="actualSpendName"
                placeholder="Reason (optional)"
                aria-label="Line item reason"
                defaultValue={item.name === DEFAULT_LINE_NAME ? "" : item.name}
                className={`min-w-0 flex-1 ${input}`}
              />
              <button
                type="button"
                aria-label={`Remove line item ${index + 1}`}
                title="Remove"
                onClick={() =>
                  setLineItems((items) => items.filter((_, i) => i !== index))
                }
                className="h-9 w-9 shrink-0 rounded-lg text-brand-ink/60 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                ✕
              </button>
            </div>
          ))}
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <button
              type="button"
              onClick={() =>
                setLineItems((items) => [
                  ...items,
                  { key: `new-${nextLineItemKey++}`, name: "", amount: "" },
                ])
              }
              className="rounded-lg py-1 text-sm font-medium text-brand-primary transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              + Add line item
            </button>
            {spentCents > 0 && (
              <span className="tabular-figures text-sm text-brand-ink" data-testid="spent-total">
                <span className="font-semibold">Spent {centsToDisplay(spentCents)}</span>
                {overExpectedCents !== null && (
                  <span className={overExpectedCents > 0 ? "font-medium text-red-700" : "text-brand-ink/75"}>
                    {" · "}
                    {overExpectedCents === 0
                      ? "matches expected"
                      : `${centsToDisplay(Math.abs(overExpectedCents))} ${overExpectedCents > 0 ? "over" : "under"} expected`}
                  </span>
                )}
              </span>
            )}
          </div>
        </div>

        {countsRevenue ? (
          <label className={label}>
            Revenue collected ($)
            <input
              type="number"
              inputMode="decimal"
              onWheel={ignoreWheel}
              step="0.01"
              min="0"
              name="actualRevenue"
              value={actualRevenueInput}
              onChange={(e) => setActualRevenueInput(e.target.value)}
              className={input}
            />
            <span className={sublabel}>Whole event. Leave blank to use expected revenue once the event has passed.</span>
          </label>
        ) : (
          <>
            <input type="hidden" name="revenue" value={revenueInput} />
            <input type="hidden" name="actualRevenue" value={actualRevenueInput} />
            {keptRevenue.length > 0 && (
              <p className={sublabel}>
                {selectedCategory?.label ?? "This category"} doesn&apos;t count revenue. The{" "}
                {keptRevenue.map(([amount, kind]) => `${centsToDisplay(dollarsToCents(amount))} ${kind}`).join(" and ")}{" "}
                saved here is kept, and counts again if you pick a category that does.
              </p>
            )}
          </>
        )}
      </fieldset>
      </div>
    </form>
  );
}
