"use client";

import { useEditor } from "@/components/EditorProvider";
import { useCalendarNav } from "@/components/calendar/CalendarLink";

/** Opens the full editor. The caller styles it for where it sits. */
export function AddEventButton({ date, className, children }) {
  const { openNew } = useEditor();
  // Until another semester has loaded, a new event would be filed under the old one.
  const { loading } = useCalendarNav();
  return (
    <button
      type="button"
      disabled={loading}
      onClick={() => openNew(date)}
      aria-label="Add event"
      className={`items-center justify-center gap-1.5 bg-brand-primary font-semibold text-brand-primary-ink transition-all duration-150 hover:brightness-110 active:brightness-95 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 ${className}`}
    >
      {children}
    </button>
  );
}
