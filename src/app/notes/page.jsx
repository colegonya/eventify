import { Suspense } from "react";
import { getSemesterNotes, getBrandingSettings } from "@/lib/data";
import { todayInTimeZone } from "@/lib/dates";
import { requireSemesters } from "@/lib/setup";
import { prefetchForSemester } from "@/lib/semesterPrefetch";
import { resolveSemester } from "@/lib/semesters";
import { SemesterSwitcher } from "@/components/SemesterSwitcher";
import { Masthead } from "@/components/Masthead";
import { SemesterNotesEditor } from "@/components/SemesterNotesEditor";
import NotesLoading from "./loading";

// Keyed on the semester, so picking another shows the skeleton while it loads.
export default async function NotesPage({ searchParams }) {
  const params = await searchParams;
  return (
    <Suspense key={String(params.semester)} fallback={<NotesLoading />}>
      <NotesContent params={params} />
    </Suspense>
  );
}

async function NotesContent({ params }) {
  const loadNotes = prefetchForSemester(params.semester, getSemesterNotes);
  const semesters = await requireSemesters();

  if (semesters.length === 0) {
    return (
      <div className="p-6">
        <p className="text-brand-ink/75">Nothing set up yet.</p>
      </div>
    );
  }

  const { words, timeZone } = await getBrandingSettings();
  const semester = resolveSemester(semesters, params.semester, todayInTimeZone(timeZone));
  const notes = await loadNotes(semester.id);

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3 pb-1">
        <Masthead>Notes</Masthead>
        <SemesterSwitcher
          semesters={semesters}
          selectedId={semester.id}
          basePath="/notes"
          periodLower={words.periodLower}
          periodPluralLower={words.periodPluralLower}
        />
      </div>
      <SemesterNotesEditor
        key={semester.id}
        semesterId={semester.id}
        semesterLabel={semester.label}
        notes={notes}
        periodLower={words.periodLower}
      />
    </div>
  );
}
