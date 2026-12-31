import { getEvents, getCategories, getBrandingSettings } from "@/lib/data";
import { requireSemesters } from "@/lib/setup";
import { resolveSemester } from "@/lib/semesters";
import { todayInTimeZone } from "@/lib/dates";
import { buildICS } from "@/lib/ics";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const semesters = await requireSemesters();
  const { chapterName, timeZone } = await getBrandingSettings();
  const semester = resolveSemester(semesters, searchParams.get("semester"), todayInTimeZone(timeZone));

  const [events, categories] = await Promise.all([
    getEvents(semester.id),
    getCategories(),
  ]);
  const categoriesById = new Map(categories.map((c) => [c.id, c]));
  const ics = buildICS(events, semester.label, categoriesById, chapterName, timeZone);

  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="calendar-${semester.id}.ics"`,
    },
  });
}
