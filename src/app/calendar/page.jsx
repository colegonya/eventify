import Link from "next/link";
import { getCalendarGridData, getBrandingSettings } from "@/lib/data";
import { requireSemesters } from "@/lib/setup";
import { computeConflicts } from "@/lib/conflicts";
import { computeSemesterBudget, centsToDisplay } from "@/lib/budget";
import { equipmentItemsForSemester } from "@/lib/equipment";
import {
  addDays,
  dayLabel,
  getMonthGridDates,
  getWeekGridDates,
  monthLabel,
  parseISODate,
  weekLabel,
  shiftYearMonth,
  shiftWeek,
  formatISODate,
  todayInTimeZone,
} from "@/lib/dates";
import { buildCalendarHref, readCalendarParams } from "@/lib/calendarUrl";
import { prefetchForSemester } from "@/lib/semesterPrefetch";
import { landingMonth, resolveSemester, semesterForRange } from "@/lib/semesters";
import { getEditorSupportingDataAction } from "@/lib/actions";
import { SemesterSwitcher } from "@/components/SemesterSwitcher";
import { MarkersDialog } from "@/components/MarkersDialog";
import { EditorProvider } from "@/components/EditorProvider";
import { AddEventButton } from "@/components/AddEventButton";
import { CategoryList, FilterProvider } from "@/components/calendar/FilterProvider";
import { MiniMonth } from "@/components/calendar/MiniMonth";
import { MonthView } from "@/components/calendar/MonthView";
import { TimeGridView } from "@/components/calendar/TimeGridView";

const arrowClass =
  "flex h-9 w-9 items-center justify-center rounded-lg text-xl text-brand-ink/75 transition-colors hover:bg-brand-ink/5 hover:text-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary";

function ExportLink({ semesterId }) {
  return (
    <a
      href={`/calendar/export?semester=${semesterId}`}
      className="rounded-lg py-1.5 text-[13px] text-brand-ink hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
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

export default async function CalendarPage({
  searchParams,
}) {
  const params = await searchParams;
  const loadGrid = prefetchForSemester(params.semester, getCalendarGridData);
  const semesters = await requireSemesters();

  if (semesters.length === 0) {
    return (
      <div className="p-6">
        <p className="text-brand-ink/75">Nothing set up yet.</p>
      </div>
    );
  }

  // In the organization's time zone, not the server's UTC. See todayInTimeZone.
  const { timeZone } = await getBrandingSettings();
  const todayIso = todayInTimeZone(timeZone);
  const semester = resolveSemester(semesters, params.semester, todayIso);
  const { view, month, week: weekAnchor, day } = readCalendarParams(params, landingMonth(semester, todayIso));

  // A Budget-page alert can deep-link here with the editor already open
  // (?event=X or ?new=1). When the URL suggests that, fetch the editor's
  // supporting data server-side too, alongside the grid data rather than
  // after it, so the dialog still renders inline in the first response
  // instead of flashing from a skeleton after hydration. This only checks
  // the URL, not whether ?event= actually names a real event (confirming
  // that needs `events`, which would make this fetch wait on the grid fetch
  // instead of running alongside it) — a stale/bad ?event= link just means
  // this fetch goes unused, no worse than the fetch EditorProvider would
  // otherwise make lazily once the editor is opened client-side.
  const mightOpenEditorOnLoad = Boolean(params.event) || params.new !== undefined;

  const [{ events, markers, categories, equipmentItems }, { chapterName, words }, initialEditorData] =
    await Promise.all([
      loadGrid(semester.id),
      getBrandingSettings(),
      mightOpenEditorOnLoad ? getEditorSupportingDataAction(semester.id) : Promise.resolve(null),
    ]);
  const conflicts = computeConflicts(events, chapterName);
  const plannedCents = computeSemesterBudget(
    events,
    new Map(categories.map((c) => [c.id, c])),
    equipmentItemsForSemester(equipmentItems, semester.id),
  ).expectedSpendCents;

  // The date the screen is "about": where Day and Week open from here.
  const monthAnchor = todayIso.startsWith(month) ? todayIso : `${month}-01`;
  const anchor = view === "day" ? day : view === "week" ? weekAnchor : monthAnchor;
  const gridDates =
    view === "day" ? [parseISODate(day)] : view === "week" ? getWeekGridDates(weekAnchor) : getMonthGridDates(month);

  const currentParams = new URLSearchParams();
  for (const key of ["semester", "month", "view", "week", "day", "event", "new", "date"]) {
    const value = params[key];
    if (value) currentParams.set(key, value);
  }

  // Moving to another range also moves to the semester it belongs to.
  // See semesterForRange.
  const semesterAt = (from, to) => semesterForRange(semesters, semester, from, to).id;
  const monthHref = (target) =>
    buildCalendarHref(currentParams, {
      semester: semesterAt(`${target}-01`, `${target}-31`),
      month: target,
      view: null,
      week: null,
      day: null,
    });
  const weekHref = (target) => {
    const days = getWeekGridDates(target);
    return buildCalendarHref(currentParams, {
      semester: semesterAt(formatISODate(days[0]), formatISODate(days[6])),
      view: "week",
      week: target,
      month: null,
      day: null,
    });
  };
  const dayHref = (target) =>
    buildCalendarHref(currentParams, {
      semester: semesterAt(target, target),
      view: "day",
      day: target,
      month: null,
      week: null,
    });

  const shiftDay = (delta) => formatISODate(addDays(parseISODate(day), delta));
  const nav = {
    day: { label: dayLabel(anchor), prev: () => dayHref(shiftDay(-1)), next: () => dayHref(shiftDay(1)), today: () => dayHref(todayIso) },
    week: {
      label: weekLabel(anchor),
      prev: () => weekHref(shiftWeek(weekAnchor, -1)),
      next: () => weekHref(shiftWeek(weekAnchor, 1)),
      today: () => weekHref(todayIso),
    },
    month: {
      label: monthLabel(month),
      prev: () => monthHref(shiftYearMonth(month, -1)),
      next: () => monthHref(shiftYearMonth(month, 1)),
      today: () => monthHref(todayIso.slice(0, 7)),
    },
  }[view];

  const views = [
    ["day", "Day", dayHref(anchor)],
    ["week", "Week", weekHref(anchor)],
    ["month", "Month", monthHref(anchor.slice(0, 7))],
  ];
  const miniMonth = anchor.slice(0, 7);
  const highlighted = new Set(view === "month" ? [] : gridDates.map(formatISODate));
  const viewProps = { dates: gridDates, todayIso, events, markers, categories, conflicts };

  return (
    <EditorProvider
      events={events}
      chapterName={chapterName}
      semesterId={semester.id}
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
        <MiniMonth month={miniMonth} todayIso={todayIso} highlighted={highlighted} dayHref={dayHref} />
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
              {nav.label}
            </h2>
            <Link
              href={nav.today()}
              className="rounded-lg border border-paper-line px-3 py-1.5 text-sm font-medium text-brand-ink transition-colors hover:bg-brand-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              Today
            </Link>
            <Link href={nav.prev()} aria-label={`Previous ${view}`} className={arrowClass}>
              <span aria-hidden>‹</span>
            </Link>
            <Link href={nav.next()} aria-label={`Next ${view}`} className={arrowClass}>
              <span aria-hidden>›</span>
            </Link>
          </div>

          <div className="flex w-full items-center gap-2 md:ml-auto md:w-auto">
            <div className="w-28 shrink-0 md:w-auto [&>select]:w-full">
              <SemesterSwitcher
                semesters={semesters}
                selectedId={semester.id}
                periodLower={words.periodLower}
                periodPluralLower={words.periodPluralLower}
              />
            </div>
            <div className="flex min-w-0 flex-1 gap-0.5 rounded-lg bg-brand-ink/5 p-0.5 md:flex-none">
              {views.map(([key, label, href]) => (
                <Link
                  key={key}
                  href={href}
                  aria-current={view === key ? "true" : undefined}
                  className={`flex-1 rounded-md px-2 py-1.5 text-center text-sm outline-none focus-visible:ring-2 focus-visible:ring-brand-primary md:px-3 ${
                    view === key ? "bg-background font-semibold text-brand-ink shadow-[var(--shadow-hover)]" : "text-brand-ink/75 hover:text-brand-ink"
                  }`}
                >
                  {label}
                </Link>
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

        {view === "month" ? (
          <MonthView key={month} month={month} {...viewProps} />
        ) : (
          <TimeGridView key={view} {...viewProps} />
        )}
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
  );
}
