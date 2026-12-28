"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { wasLoadedAhead } from "@/lib/loadAhead";

const never = () => () => {};
/** True while React is taking over HTML the server just sent. */
const useHydrating = () => useSyncExternalStore(never, () => false, () => true);

/**
 * The tabs load each other's pages ahead of time, so a click shows one at once
 * (see NavTabs). That copy can be minutes old. This asks the server for a new
 * one on arrival, and until it lands the page can be read but not edited: an
 * editor that opened on the old copy would save it back over whatever another
 * officer changed since.
 *
 * `stamp` is different every time the server renders the page, which is how
 * the new copy is told from the old. Most editors copy their rows into state
 * when they mount, so they're mounted again on the new one. `keepMounted`
 * leaves out that step, for a page that reads its data straight from props.
 *
 * A page the browser loaded itself, or one that wasn't loaded ahead, is already
 * new and does none of this.
 */
export function FreshOnArrival({ stamp, keepMounted = false, children }) {
  const router = useRouter();
  const hydrating = useHydrating();
  const ahead = wasLoadedAhead(usePathname(), useSearchParams().toString());
  const [early] = useState(ahead && !hydrating ? stamp : null);
  const waiting = early !== null && early === stamp;

  useEffect(() => {
    if (early !== null) router.refresh();
  }, [early, router]);

  return (
    <div key={waiting && !keepMounted ? "early" : "fresh"} inert={waiting} className="contents">
      {children}
    </div>
  );
}
