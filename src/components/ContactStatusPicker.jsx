"use client";

import { useEffect, useRef, useState } from "react";
import { CONTACT_STATUSES } from "@/types/contact";
import { CONTACT_STATUS_STYLES } from "@/lib/contactStatusColors";

const Dot = ({ status }) => <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${CONTACT_STATUS_STYLES[status].dot}`} />;

/**
 * A list we draw ourselves, because a native <select> loses its option colors:
 * Chrome and Edge repaint the selected row in the system accent color.
 */
export function ContactStatusPicker({ name, value, onChange }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-primary ${CONTACT_STATUS_STYLES[value].row}`}
      >
        <Dot status={value} />
        <span className="truncate">{value}</span>
        <span aria-hidden className={`ml-auto shrink-0 text-xs transition-transform ${open ? "rotate-180" : ""}`}>
          ▾
        </span>
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label="Status"
          className="absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-paper-line bg-background shadow-[var(--shadow-lifted)]"
        >
          {CONTACT_STATUSES.map((status) => (
            <li key={status} role="option" aria-selected={status === value}>
              <button
                type="button"
                onClick={() => {
                  onChange(status);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-inset ${CONTACT_STATUS_STYLES[status].row}`}
              >
                <Dot status={status} />
                {status}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
