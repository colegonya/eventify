"use client";

import { createContext, useContext } from "react";
import Link from "next/link";

export const CalendarNavContext = createContext({ navigate: null, loading: false });

export function useCalendarNav() {
  return useContext(CalendarNavContext);
}

/** A link to another part of the calendar. Still a real link for a new tab. */
export function CalendarLink({ href, ...props }) {
  const { navigate } = useCalendarNav();
  return (
    <Link
      {...props}
      href={href}
      prefetch={false}
      onNavigate={(e) => {
        e.preventDefault();
        navigate(href);
      }}
    />
  );
}
