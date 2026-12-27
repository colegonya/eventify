import { getBrandingSettings, getCalendarGridData, getEventsForSemesters } from "@/lib/data";
import { requireSemesters } from "@/lib/setup";
import { neighborSemesters, visitingEvents } from "@/lib/calendarEvents";
import { computeConflicts } from "@/lib/conflicts";
import { computeSemesterBudget } from "@/lib/budget";
import { equipmentItemsForSemester } from "@/lib/equipment";
import { todayInTimeZone } from "@/lib/dates";
import { prefetchForSemester } from "@/lib/semesterPrefetch";
import { landingMonth, resolveSemester } from "@/lib/semesters";
import { loadEditorData } from "@/lib/editorData";
import { renderStamp } from "@/lib/renderStamp";
import { FreshOnArrival } from "@/components/FreshOnArrival";
import { CalendarScreen } from "@/components/calendar/CalendarScreen";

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

  const [{ events: ownEvents, markers, categories, equipmentItems }, neighborEvents, { chapterName, words }, initialEditorData] =
    await Promise.all([
      loadGrid(semester.id),
      getEventsForSemesters(neighborSemesters(semesters, semester).map((s) => s.id)),
      getBrandingSettings(),
      mightOpenEditorOnLoad ? loadEditorData(semester.id) : Promise.resolve(null),
    ]);
  // Shown on the calendar, but each still belongs to its own semester: its
  // budget, and where an edit is saved.
  const events = [...ownEvents, ...visitingEvents(neighborEvents, semester, semesters)];
  const conflicts = computeConflicts(events, chapterName);
  const plannedCents = computeSemesterBudget(
    ownEvents,
    new Map(categories.map((c) => [c.id, c])),
    equipmentItemsForSemester(equipmentItems, semester.id),
  ).expectedSpendCents;

  return (
    <FreshOnArrival stamp={renderStamp()} keepMounted>
      <CalendarScreen
        events={events}
        markers={markers}
        categories={categories}
        conflicts={conflicts}
        chapterName={chapterName}
        words={words}
        plannedCents={plannedCents}
        semesters={semesters}
        semester={semester}
        todayIso={todayIso}
        defaultMonth={landingMonth(semester, todayIso)}
        initialEditorData={initialEditorData}
      />
    </FreshOnArrival>
  );
}
