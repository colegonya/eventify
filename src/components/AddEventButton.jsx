"use client";

import { useEditor } from "@/components/EditorProvider";

/** Opens the full editor. The caller styles it for where it sits. */
export function AddEventButton({ date, className, children }) {
  const { openNew } = useEditor();
  return (
    <button
      type="button"
      onClick={() => openNew(date)}
      aria-label="Add event"
      className={`items-center justify-center gap-1.5 bg-brand-primary font-semibold text-brand-primary-ink transition-all duration-150 hover:brightness-110 active:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 ${className}`}
    >
      {children}
    </button>
  );
}
