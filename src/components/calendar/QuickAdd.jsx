"use client";

import { useState, useTransition } from "react";
import { saveEventAction } from "@/lib/actions";
import { useModalDialog } from "@/components/useModalDialog";
import { FALLBACK_COLOR } from "@/components/calendar/EventMark";
import { dayLabel } from "@/lib/dates";

const field =
  "min-w-0 rounded-lg bg-brand-ink/5 px-2.5 py-1.5 text-base text-brand-ink outline-none focus:ring-2 focus:ring-brand-primary sm:text-sm";

// Beside the click on a wide screen, kept inside the window.
function position(anchor) {
  if (!anchor) return undefined;
  const left = Math.max(12, Math.min(anchor.x + 12, window.innerWidth - 412));
  const top = Math.max(12, Math.min(anchor.y - 120, window.innerHeight - 472));
  return { "--left": `${left}px`, "--top": `${top}px` };
}

/**
 * Name, time, category and go. A sheet from the bottom on a phone, a popover
 * by the click elsewhere. "More options" carries it all into the full editor.
 */
export function QuickAdd({ semesterId, chapterName, categories, draft, onClose, onMore }) {
  const ref = useModalDialog(true, onClose);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState(null);
  const [values, setValues] = useState({
    name: "",
    startDate: draft.date,
    startTime: draft.startTime ?? "",
    endTime: draft.endTime ?? "",
    category: categories[0]?.id ?? "",
    host: "",
    status: "tentative",
    expectedSpend: "",
  });
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));
  const otherOrg = categories.find((c) => c.id === values.category)?.isOtherOrgCategory;

  const save = (e) => {
    e.preventDefault();
    const data = new FormData();
    for (const [key, value] of Object.entries(values)) data.set(key, value);
    data.set("semesterId", semesterId);
    data.set("host", otherOrg ? values.host : chapterName);
    setError(null);
    startTransition(async () => {
      try {
        const result = await saveEventAction(data);
        if (result?.ok) onClose();
        else setError(result?.error ?? "The event wasn't saved. Try again.");
      } catch {
        setError("The event wasn't saved. Check your connection and try again.");
      }
    });
  };

  return (
    <div
      className="animate-scrim-in fixed inset-0 z-50 bg-brand-ink/30 md:bg-transparent"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label="Quick add event"
        tabIndex={-1}
        onSubmit={save}
        style={position(draft.anchor)}
        className="animate-panel-in fixed inset-x-0 bottom-0 flex max-h-[92dvh] flex-col gap-3 overflow-y-auto rounded-t-2xl border border-paper-line bg-background p-4 shadow-[var(--shadow-overlay)] outline-none md:inset-x-auto md:top-[var(--top,18vh)] md:bottom-auto md:left-[var(--left,calc(50%-200px))] md:w-[400px] md:rounded-2xl"
      >
        <input
          autoFocus
          required
          aria-label="Title"
          placeholder="Add title"
          value={values.name}
          onChange={set("name")}
          className="w-full border-b-2 border-brand-primary bg-transparent pb-1.5 text-xl text-brand-ink outline-none placeholder:text-brand-ink/50"
        />
        <p className="text-sm font-semibold text-brand-ink">{dayLabel(values.startDate)}</p>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <input type="date" aria-label="Date" required value={values.startDate} onChange={(e) => e.target.value && set("startDate")(e)} className={`col-span-3 ${field}`} />
          <input type="time" aria-label="Starts" value={values.startTime} onChange={set("startTime")} className={field} />
          <span className="text-sm text-brand-ink/70">to</span>
          <input type="time" aria-label="Ends" value={values.endTime} onChange={set("endTime")} className={field} />
        </div>

        <fieldset className="flex min-w-0 flex-wrap gap-1.5">
          <legend className="sr-only">Category</legend>
          {categories.map((c) => (
            <label key={c.id} className="cursor-pointer">
              <input type="radio" name="quick-category" value={c.id} checked={values.category === c.id} onChange={set("category")} className="peer sr-only" />
              <span className="flex items-center gap-1.5 rounded-full border border-paper-line px-2.5 py-1 text-sm text-brand-ink peer-checked:border-brand-primary peer-checked:bg-brand-primary/10 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-primary">
                <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: c.color ?? FALLBACK_COLOR }} />
                {c.label}
              </span>
            </label>
          ))}
        </fieldset>
        {otherOrg && <input aria-label="Host" placeholder="Which org is hosting?" required value={values.host} onChange={set("host")} className={field} />}

        <input
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          aria-label="Expected spend ($)"
          placeholder="Expected spend ($)"
          value={values.expectedSpend}
          onChange={set("expectedSpend")}
          className={field}
        />

        <fieldset className="flex rounded-lg bg-brand-ink/5 p-0.5">
          <legend className="sr-only">Status</legend>
          {["tentative", "confirmed"].map((status) => (
            <label key={status} className="flex-1 cursor-pointer">
              <input type="radio" name="quick-status" value={status} checked={values.status === status} onChange={set("status")} className="peer sr-only" />
              <span className="block rounded-md py-1.5 text-center text-sm text-brand-ink capitalize peer-checked:bg-background peer-checked:font-semibold peer-checked:shadow-[var(--shadow-hover)] peer-focus-visible:ring-2 peer-focus-visible:ring-brand-primary">
                {status}
              </span>
            </label>
          ))}
        </fieldset>

        {error && (
          <p role="alert" className="text-sm font-medium text-red-700">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="mr-auto rounded-lg px-3 py-2 text-sm text-brand-ink/70 hover:bg-brand-ink/5">
            Cancel
          </button>
          <button type="button" onClick={() => onMore(values)} className="rounded-lg px-3 py-2 text-sm font-semibold text-brand-primary hover:bg-brand-ink/5">
            More options
          </button>
          <button
            type="submit"
            disabled={isPending || categories.length === 0}
            className="rounded-lg bg-brand-primary px-6 py-2 text-sm font-semibold text-brand-primary-ink transition-all hover:brightness-110 disabled:opacity-60"
          >
            {isPending ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
