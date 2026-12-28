"use client";

import { useCallback, useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AddEventButton } from "@/components/AddEventButton";
import { EditorProvider } from "@/components/EditorProvider";
import { MarkersDialog } from "@/components/MarkersDialog";
import { SemesterSwitcher } from "@/components/SemesterSwitcher";
import { CalendarGridSkeleton } from "@/components/calendar/CalendarGridSkeleton";
import { CalendarLink, CalendarNavContext } from "@/components/calendar/CalendarLink";
import { DayStrip } from "@/components/calendar/DayStrip";
import { CategoryList, FilterProvider } from "@/components/calendar/FilterProvider";
import { MiniMonth } from "@/components/calendar/MiniMonth";
import { MonthView } from "@/components/calendar/MonthView";
import { SwipePager } from "@/components/calendar/SwipePager";
import { TimeGridView } from "@/components/calendar/TimeGridView";
import { centsToDisplay } from "@/lib/budget";
import { calendarLinks } from "@/lib/calendarNav";
import { isSamePlace, readCalendarParams } from "@/lib/calendarUrl";
import {
  addDays,
  dayLabel,
  formatISODate,
  getMonthGridDates,
  getWeekGridDates,
  monthLabel,
  parseISODate,
  shiftWeek,
  shiftYearMonth,
  weekLabel,
} from "@/lib/dates";

const arrowClass =
  "flex h-9 w-9 items-center justify-center rounded-lg text-xl text-brand-ink/75 transition-colors hover:bg-brand-ink/5 hover:text-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary";

function ExportLink({ semesterId }) {
  return (
    <a
      href={`/calendar/export?semester=${semesterId}`}
      className="-mx-2 rounded-lg px-2 py-1.5 text-[13px] text-brand-ink transition-colors hover:bg-brand-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
    >
      Export .ics
    </a>
  );
}

function BudgetCard({ label, plannedCents, capCents }) {
  if (!(capCents > 0)) return null;
  const left = capCents - plannedCents;
  return (
    <div className="shrink-0 rounded-xl border border-paper-line bg-background p-3">
      <p className="truncate text-xs text-brand-ink/70">{label} budget</p>
      <p className={`tabular-figures text-xl font-bold ${left < 0 ? "text-red-700" : "text-brand-ink"}`}>
        {centsToDisplay(Math.abs(left))} {left < 0 ? "over" : "left"}
      </p>
      <div aria-hidden className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-brand-ink/10">
        <div
          className={`h-full ${left < 0 ? "bg-red-600" : "bg-brand-primary"}`}
          style={{ width: `${Math.max(0, Math.min(100, (plannedCents / capCents) * 100))}%` }}
        />
      </div>
      <p className="tabular-figures mt-1.5 text-xs text-brand-ink/70">
        {centsToDisplay(plannedCents)} of {centsToDisplay(capCents)} planned
      </p>
    </div>
  );
}

// Long enough that paging quickly through months asks the server once, at the end.
const REFRESH_DELAY_MS = 400;

/**
 * Moves around the calendar without waiting for the server. The page already
 * holds every event in the semester, so another month, week or day of it is
 * drawn at once, and the server is asked for newer data behind it. Only another
 * semester has to load, and `target` says where to until it has.
 *
 * `params` is where to look for the view. Next.js's own search params are held
 * up while a refresh is in flight, which used to leave a swipe hanging for as
 * long as the server took, so `ahead` goes first until they catch up.
 */
function useCalendarNavigation(semesterId) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [ahead, setAhead] = useState(null);
  if (ahead && isSamePlace(ahead, searchParams)) setAhead(null);
  const [loading, startTransition] = useTransition();
  const [target, setTarget] = useOptimistic(null);
  const refreshTimer = useRef(null);
  useEffect(() => () => clearTimeout(refreshTimer.current), []);
  useEffect(() => {
    // Back and Forward say where to go themselves.
    const follow = () => setAhead(null);
    window.addEventListener("popstate", follow);
    return () => window.removeEventListener("popstate", follow);
  }, []);

  const navigate = useCallback(
    (href) => {
      clearTimeout(refreshTimer.current);
      const url = new URL(href, window.location.href);
      const sameData = url.pathname === "/calendar" && url.searchParams.get("semester") === semesterId;
      if (sameData && !loading) {
        if (url.href !== window.location.href) {
          window.history.pushState(null, "", href);
          setAhead(url.searchParams);
        }
        refreshTimer.current = setTimeout(() => router.refresh(), REFRESH_DELAY_MS);
        return;
      }
      setAhead(null);
      startTransition(() => {
        if (url.pathname === "/calendar") setTarget(url.searchParams);
        router.push(href);
      });
    },
    [router, semesterId, loading, setTarget],
  );

  return { navigate, params: target ?? ahead ?? searchParams, loading: target !== null };
}

/** The whole calendar page, from data the server has already read. */
export function CalendarScreen({
  events,
  markers,
  categories,
  conflicts,
  chapterName,
  words,
  plannedCents,
  semesters,
  semester,
  todayIso,
  defaultMonth,
  initialEditorData,
}) {
  const { navigate, params: place, loading } = useCalendarNavigation(semester.id);
  const nav = useMemo(() => ({ navigate, loading }), [navigate, loading]);

  const params = Object.fromEntries(place);
  const { view, month, week: weekAnchor, day } = readCalendarParams(params, defaultMonth);
  const shownSemester = (loading && semesters.find((s) => s.id === params.semester)) || semester;
  // Picking a semester from the list leaves its opening month to the server.
  const labelKnown = !loading || Boolean(params.month || params.week || params.day);

  // The date the screen is "about": where Day and Week open from here.
  const monthAnchor = todayIso.startsWith(month) ? todayIso : `${month}-01`;
  const anchor = view === "day" ? day : view === "week" ? weekAnchor : monthAnchor;
  // Day view carries the next day too, which only a phone shows.
  const gridDates =
    view === "day" ? [parseISODate(day), addDays(parseISODate(day), 1)] : view === "week" ? getWeekGridDates(weekAnchor) : getMonthGridDates(month);

  const { month: monthHref, week: weekHref, day: dayHref } = calendarLinks(semesters, shownSemester);
  const shiftDay = (delta) => formatISODate(addDays(parseISODate(anchor), delta));
  const toolbar = {
    day: { label: dayLabel(anchor), prev: dayHref(shiftDay(-1)), next: dayHref(shiftDay(1)), today: dayHref(todayIso) },
    week: {
      label: weekLabel(anchor),
      prev: weekHref(shiftWeek(weekAnchor, -1)),
      next: weekHref(shiftWeek(weekAnchor, 1)),
      today: weekHref(todayIso),
    },
    month: {
      label: monthLabel(month),
      prev: monthHref(shiftYearMonth(month, -1)),
      next: monthHref(shiftYearMonth(month, 1)),
      today: monthHref(todayIso.slice(0, 7)),
    },
  }[view];

  const views = [
    ["day", "Day", dayHref(anchor)],
    ["week", "Week", weekHref(anchor)],
    ["month", "Month", monthHref(anchor.slice(0, 7))],
  ];
  const miniMonth = anchor.slice(0, 7);
  const highlighted = view === "month" ? [] : view === "day" ? [day] : gridDates.map(formatISODate);
  const viewProps = { dates: gridDates, todayIso, events, markers, categories, conflicts };

  return (
    <CalendarNavContext value={nav}>
    <EditorProvider
      events={events}
      chapterName={chapterName}
      semesterId={semester.id}
      semesters={semesters}
      maxBudgetCents={semester.maxBudgetCents}
      month={month}
      categories={categories}
      initialEditorData={initialEditorData}
    >
    <FilterProvider>
    <div className="flex h-full min-h-0">
      <aside className="hidden w-60 shrink-0 flex-col gap-5 overflow-y-auto border-r border-paper-line bg-brand-ink/[0.015] p-4 lg:flex">
        <AddEventButton date={anchor} className="flex shrink-0 self-start rounded-xl px-5 py-2.5 text-sm shadow-[var(--shadow-hover)]">
          <span aria-hidden>+</span> New event
        </AddEventButton>
        <MiniMonth
          key={miniMonth}
          month={miniMonth}
          view={view}
          todayIso={todayIso}
          highlighted={highlighted}
          semesters={semesters}
          semester={shownSemester}
        />
        <BudgetCard label={semester.label} plannedCents={plannedCents} capCents={semester.maxBudgetCents} />
        <CategoryList categories={categories} />
        <div className="flex flex-col items-start gap-2 border-t border-paper-line pt-3">
          <MarkersDialog semesterId={semester.id} markers={markers} />
          <ExportLink semesterId={semester.id} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 md:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-1 md:flex-none">
            <h2 className="mr-auto truncate text-lg font-semibold text-brand-ink md:order-last md:mr-0 md:ml-2 md:text-xl">
              {!labelKnown ? (
                <span aria-hidden className="block h-7 w-36 animate-pulse rounded-md bg-brand-ink/10" />
              ) : view === "day" ? (
                <>
                  {/* The strip and the columns name the days on a phone. */}
                  <span className="md:hidden">{monthLabel(day.slice(0, 7))}</span>
                  <span className="max-md:hidden">{toolbar.label}</span>
                </>
              ) : (
                toolbar.label
              )}
            </h2>
            <CalendarLink
              href={toolbar.today}
              className="rounded-lg border border-paper-line px-3 py-1.5 text-sm font-medium text-brand-ink transition-colors hover:bg-brand-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              Today
            </CalendarLink>
            <CalendarLink href={toolbar.prev} aria-label={`Previous ${view}`} className={arrowClass}>
              <span aria-hidden>‹</span>
            </CalendarLink>
            <CalendarLink href={toolbar.next} aria-label={`Next ${view}`} className={arrowClass}>
              <span aria-hidden>›</span>
            </CalendarLink>
          </div>

          <div className="flex w-full items-center gap-2 md:ml-auto md:w-auto">
            <div className="w-[8.25rem] shrink-0 md:w-auto [&>select]:w-full">
              <SemesterSwitcher
                semesters={semesters}
                selectedId={shownSemester.id}
                go={navigate}
                periodLower={words.periodLower}
                periodPluralLower={words.periodPluralLower}
              />
            </div>
            <div className="flex min-w-0 flex-1 gap-0.5 rounded-lg bg-brand-ink/5 p-0.5 md:flex-none">
              {views.map(([key, label, href]) => (
                <CalendarLink
                  key={key}
                  href={href}
                  aria-current={view === key ? "true" : undefined}
                  className={`flex-1 rounded-md px-1 py-1.5 text-center text-sm outline-none focus-visible:ring-2 focus-visible:ring-brand-primary md:px-3 ${
                    view === key ? "bg-background font-semibold text-brand-ink shadow-[var(--shadow-hover)]" : "text-brand-ink/75 hover:text-brand-ink"
                  }`}
                >
                  {label}
                </CalendarLink>
              ))}
            </div>
            {/* Below the sidebar's breakpoint, its contents live here. */}
            <details className="relative shrink-0 lg:hidden">
              <summary className="flex h-9 w-9 list-none items-center justify-center rounded-lg border border-paper-line text-brand-ink marker:content-none" aria-label="Calendar options">
                ⋯
              </summary>
              <div className="absolute top-full right-0 z-40 mt-1.5 flex max-h-[60dvh] w-64 flex-col items-start gap-3 overflow-y-auto rounded-xl border border-paper-line bg-background p-4 shadow-[var(--shadow-lifted)]">
                <CategoryList categories={categories} />
                <MarkersDialog semesterId={semester.id} markers={markers} />
                <ExportLink semesterId={semester.id} />
              </div>
            </details>
            <AddEventButton date={anchor} className="hidden h-9 rounded-lg px-3 text-sm md:flex lg:hidden">
              + New
            </AddEventButton>
          </div>
        </div>

        {view === "day" && (
          <DayStrip
            day={day}
            todayIso={todayIso}
            dayHref={dayHref}
            onPrevious={() => navigate(dayHref(shiftDay(-7)))}
            onNext={() => navigate(dayHref(shiftDay(7)))}
          />
        )}
        <SwipePager
          pageKey={`${view} ${view === "month" ? month : anchor}`}
          onPrevious={() => navigate(toolbar.prev)}
          onNext={() => navigate(toolbar.next)}
          slides={view === "month" ? undefined : view}
        >
          {loading ? (
            <CalendarGridSkeleton />
          ) : view === "month" ? (
            <MonthView key={month} month={month} {...viewProps} />
          ) : (
            <TimeGridView key={view} dayView={view === "day"} {...viewProps} />
          )}
        </SwipePager>
      </div>

      <AddEventButton
        date={anchor}
        className="fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex h-14 w-14 rounded-2xl text-3xl shadow-[var(--shadow-lifted)] md:hidden"
      >
        <span aria-hidden>+</span>
      </AddEventButton>
    </div>
    </FilterProvider>
    </EditorProvider>
    </CalendarNavContext>
  );
}
