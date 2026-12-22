"use client";

import { useState } from "react";
import { saveMarkersAction } from "@/lib/actions";
import { sortMarkers } from "@/lib/markers";
import { useDebouncedAutosave } from "@/components/useDebouncedAutosave";
import { markerRows } from "@/lib/forms/rowKeys";
import { AutosaveStatus } from "@/components/AutosaveStatus";
import { useModalDialog } from "@/components/useModalDialog";
import { field, iconButton, removeButton, secondaryButton } from "@/components/ui";

let nextRowKey = 0;

function MarkersEditor({ semesterId, markers, onClose }) {
  // Sorted once, at mount. Re-sorting as someone types a date would move the
  // row out from under the cursor, the same reason the contacts table freezes
  // its grouping order.
  const [rows, setRows] = useState(() =>
    sortMarkers(markers).map((m) => ({ key: `existing-${m.id}`, ...m })),
  );

  const { formRef, scheduleSave, status } = useDebouncedAutosave(saveMarkersAction, {
    rowKey: markerRows,
  });

  const addRow = () =>
    setRows((rs) => [
      ...rs,
      { key: `new-${nextRowKey++}`, id: crypto.randomUUID(), semesterId, date: "", label: "" },
    ]);

  const removeRow = (key) => {
    setRows((rs) => rs.filter((r) => r.key !== key));
    scheduleSave();
  };

  return (
    <form
      ref={formRef}
      onSubmit={(e) => e.preventDefault()}
      onChange={scheduleSave}
      className="flex min-h-full flex-col gap-4 rounded-t-2xl bg-background px-4 pb-6 shadow-[var(--shadow-overlay)] md:min-h-0 md:rounded-2xl md:px-6"
    >
      <input type="hidden" name="semesterId" value={semesterId} />

      <div className="sticky top-0 z-10 -mx-4 flex items-center gap-2 rounded-t-2xl border-b border-paper-line bg-background px-4 py-3 md:-mx-6 md:px-6">
        <button type="button" onClick={onClose} aria-label="Close" className={`-ml-2 ${iconButton}`}>
          ✕
        </button>
        <h2 id="markers-editor-title" className="text-base font-semibold text-brand-ink">
          Calendar markers
        </h2>
      </div>

      <p className="text-sm text-brand-ink/75">
        Dates worth planning around that aren&apos;t events of your own: a rivalry
        game, finals week, move-in day. They show on the calendar and carry no
        budget.
      </p>

      {rows.length === 0 ? (
        <p className="text-sm text-brand-ink/75">Nothing marked this term yet.</p>
      ) : (
        <div className="flex flex-col divide-y divide-paper-line">
          {rows.map((row) => (
            <div key={row.key} className="flex items-center gap-1.5 py-2">
              <input type="hidden" name="markerId" value={row.id} />
              <input
                type="date"
                name="markerDate"
                defaultValue={row.date}
                aria-label="Marker date"
                className={`${field} w-36 shrink-0 sm:w-40`}
              />
              <input
                type="text"
                name="markerLabel"
                defaultValue={row.label}
                aria-label="Marker label"
                placeholder="e.g. Homecoming"
                className={`${field} flex-1`}
              />
              <button
                type="button"
                onClick={() => removeRow(row.key)}
                aria-label={`Remove ${row.label || "marker"}`}
                title="Remove"
                className={removeButton}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      <button type="button" onClick={addRow} className={`self-start ${secondaryButton}`}>
        + Add marker
      </button>
      <AutosaveStatus {...status} />
    </form>
  );
}

/**
 * Toolbar button plus its dialog. Local state rather than a URL param, unlike
 * the event and equipment editors: those are deep-linked from Budget alerts,
 * and this has nothing to link to.
 */
export function MarkersDialog({ semesterId, markers }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const dialogRef = useModalDialog(open, close);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 -mx-2 rounded-lg px-2 py-1.5 text-[13px] text-brand-ink transition-colors hover:bg-brand-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40"
      >
        Markers
      </button>

      {open && (
        <div
          className="animate-scrim-in fixed inset-0 z-50 overflow-y-auto bg-brand-ink/40 pt-3 md:p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="markers-editor-title"
            tabIndex={-1}
            className="animate-panel-in mx-auto min-h-full w-full max-w-lg outline-none md:my-6 md:min-h-0"
          >
            <MarkersEditor semesterId={semesterId} markers={markers} onClose={close} />
          </div>
        </div>
      )}
    </>
  );
}
