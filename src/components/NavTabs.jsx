"use client";

import { useEffect, useRef } from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { signOutAction } from "@/lib/actions";
import { markLoadedAhead } from "@/lib/loadAhead";

const TABS = [
  { href: "/calendar", label: "Calendar", icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" },
  { href: "/budget", label: "Budget", icon: "M12 3v18M16 7h-6a2.5 2.5 0 000 5h4a2.5 2.5 0 010 5H8" },
  { href: "/contacts", label: "Contacts", icon: "M12 12a4 4 0 100-8 4 4 0 000 8zM5 20c0-3 3-5 7-5s7 2 7 5" },
  { href: "/notes", label: "Notes", icon: "M4 6h16M4 12h16M4 18h10" },
  { href: "/drinks", label: "Drinks", more: true },
  { href: "/categories", label: "Categories", more: true },
  { href: "/settings", label: "Settings", more: true },
];

// Carried onto every tab, including the ones with no semester of their own,
// so passing through Drinks or Settings doesn't lose the choice.
function useTabs() {
  const pathname = usePathname();
  const semester = useSearchParams().get("semester");
  const query = semester ? `?${new URLSearchParams({ semester })}` : "";
  const tabs = TABS.map((tab) => ({
    ...tab,
    to: `${tab.href}${query}`,
    active: pathname.startsWith(tab.href),
  }));
  // Before setup, every tab only leads back to it.
  const noData = pathname.startsWith("/login") || pathname.startsWith("/setup");
  return { tabs, noData, signedOutPage: pathname.startsWith("/login") };
}

/** Marks its link as chosen from the click until the new page appears. */
function PendingMark() {
  const { pending } = useLinkStatus();
  return pending ? <span hidden data-pending /> : null;
}

// Long enough that a run of quick clicks or saves loads the tabs again once.
const LOAD_AHEAD_DELAY_MS = 600;

function loadAhead(router, href, onInvalidate) {
  markLoadedAhead(href);
  router.prefetch(href, { kind: "full", onInvalidate });
}

/**
 * Loads the main tabs' pages a moment after this one, so a click shows them at
 * once. The usual prefetch loads only a page's skeleton, and React keeps a
 * skeleton up for 300 ms once shown, however soon the data arrives. The first
 * page still asks for every skeleton right away, for a click that comes before
 * the pages do.
 *
 * A save or a refresh throws it all away, and it's loaded again. Every page
 * costs database reads, so the tabs under More get only a skeleton until
 * someone reaches for them (see useReach).
 */
function useLoadTabsAhead(tabs, noData) {
  const router = useRouter();
  const others = noData ? [] : tabs.filter((tab) => !tab.active);
  const main = others.filter((tab) => !tab.more).map((tab) => tab.to).join(" ");
  const more = others.filter((tab) => tab.more).map((tab) => tab.to).join(" ");
  const first = useRef(true);

  useEffect(() => {
    const pages = main.split(" ").filter(Boolean);
    const skeletons = more.split(" ").filter(Boolean);
    if (first.current && pages.length > 0) {
      first.current = false;
      for (const href of [...pages, ...skeletons]) router.prefetch(href);
    }

    let timer;
    let stopped = false;
    const schedule = () => {
      if (stopped) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        for (const href of pages) loadAhead(router, href, schedule);
        for (const href of skeletons) router.prefetch(href);
      }, LOAD_AHEAD_DELAY_MS);
    };
    schedule();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [main, more, router]);
}

/** Loads a page the moment someone points at or tabs to its link. */
function useReach() {
  const router = useRouter();
  return (tab) => {
    if (tab.more && !tab.active) loadAhead(router, tab.to);
  };
}

/** The row across the top on a laptop or a sideways phone. */
export function NavTabs() {
  const { tabs, noData, signedOutPage } = useTabs();
  useLoadTabsAhead(tabs, noData);
  const reach = useReach();
  return (
    <nav aria-label="Main" className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.to}
          prefetch={false}
          onPointerEnter={() => reach(tab)}
          onFocus={() => reach(tab)}
          aria-current={tab.active ? "page" : undefined}
          className={`shrink-0 has-data-pending:bg-brand-primary/10 has-data-pending:text-brand-primary rounded-lg px-3 py-1.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-primary ${
            tab.active
              ? "bg-brand-primary/10 font-semibold text-brand-primary"
              : "font-medium text-brand-ink/70 hover:bg-brand-ink/5 hover:text-brand-ink"
          }`}
        >
          {tab.label}
          <PendingMark />
        </Link>
      ))}
      {!signedOutPage && (
        <form action={signOutAction} className="ml-auto flex shrink-0">
          <button
            type="submit"
            className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-brand-ink/70 hover:bg-brand-ink/5 hover:text-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-primary"
          >
            Sign out
          </button>
        </form>
      )}
    </nav>
  );
}

const barItem = "flex h-14 w-full flex-col items-center justify-center gap-0.5 text-[11px] font-semibold";

function Icon({ path }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
      <path d={path} />
    </svg>
  );
}

/** The bar along the bottom of a phone, in reach of a thumb. */
export function MobileNav() {
  const { tabs, signedOutPage } = useTabs();
  const pathname = usePathname();
  const reach = useReach();
  if (signedOutPage) return null;
  const more = tabs.filter((tab) => tab.more);
  return (
    <nav aria-label="Main" className="grid shrink-0 grid-cols-5 border-t border-paper-line bg-background pb-[env(safe-area-inset-bottom)] md:hidden">
      {tabs
        .filter((tab) => !tab.more)
        .map((tab) => (
          <Link
            key={tab.href}
            href={tab.to}
            prefetch={false}
            aria-current={tab.active ? "page" : undefined}
            className={`${barItem} has-data-pending:text-brand-primary ${tab.active ? "text-brand-primary" : "text-brand-ink/70"}`}
          >
            <Icon path={tab.icon} />
            {tab.label}
            <PendingMark />
          </Link>
        ))}
      {/* Keyed on the page so it closes once you've gone somewhere. */}
      <details key={pathname} className="relative" onToggle={(e) => e.currentTarget.open && more.forEach(reach)}>
        <summary className={`${barItem} list-none marker:content-none ${more.some((t) => t.active) ? "text-brand-primary" : "text-brand-ink/70"}`}>
          <Icon path="M4 7h16M4 12h16M4 17h16" />
          More
        </summary>
        <div className="absolute right-2 bottom-full z-40 mb-2 flex w-48 flex-col rounded-xl border border-paper-line bg-background p-1.5 shadow-[var(--shadow-lifted)]">
          {more.map((tab) => (
            <Link key={tab.href} href={tab.to} prefetch={false} className="rounded-lg px-3 py-2.5 text-sm text-brand-ink hover:bg-brand-ink/5 has-data-pending:bg-brand-primary/10">
              {tab.label}
              <PendingMark />
            </Link>
          ))}
          <form action={signOutAction}>
            <button type="submit" className="w-full rounded-lg px-3 py-2.5 text-left text-sm text-brand-ink hover:bg-brand-ink/5">
              Sign out
            </button>
          </form>
        </div>
      </details>
    </nav>
  );
}
