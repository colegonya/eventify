import { Suspense } from "react";
import { getContacts, getBrandingSettings } from "@/lib/data";
import { todayInTimeZone } from "@/lib/dates";
import { requireSemesters } from "@/lib/setup";
import { prefetchForSemester } from "@/lib/semesterPrefetch";
import { resolveSemester } from "@/lib/semesters";
import { SemesterSwitcher } from "@/components/SemesterSwitcher";
import { Page } from "@/components/Page";
import { ContactsTable } from "@/components/ContactsTable";
import ContactsLoading from "./loading";

// Keyed on the semester, so picking another shows the skeleton while it loads.
export default async function ContactsPage({ searchParams }) {
  const params = await searchParams;
  return (
    <Suspense key={String(params.semester)} fallback={<ContactsLoading />}>
      <ContactsContent params={params} />
    </Suspense>
  );
}

async function ContactsContent({ params }) {
  const loadContacts = prefetchForSemester(params.semester, getContacts);
  const semesters = await requireSemesters();

  if (semesters.length === 0) {
    return (
      <div className="p-6">
        <p className="text-brand-ink/75">Nothing set up yet.</p>
      </div>
    );
  }

  const { words, timeZone } = await getBrandingSettings();
  const todayISO = todayInTimeZone(timeZone);
  const semester = resolveSemester(semesters, params.semester, todayISO);
  const contacts = await loadContacts(semester.id);

  return (
    <Page
      title="Contacts"
      actions={
          <SemesterSwitcher
            semesters={semesters}
            selectedId={semester.id}
            basePath="/contacts"
            periodLower={words.periodLower}
            periodPluralLower={words.periodPluralLower}
          />
      }
    >
      <ContactsTable
        key={semester.id}
        semesterId={semester.id}
        contacts={contacts}
        todayISO={todayISO}
      />
    </Page>
  );
}
