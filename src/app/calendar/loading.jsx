import { CalendarGridSkeleton } from "@/components/calendar/CalendarGridSkeleton";

export default function CalendarLoading() {
  return (
    <div className="flex h-full min-h-0">
      <div className="hidden w-60 shrink-0 border-r border-paper-line p-4 lg:block">
        <div className="h-10 w-32 animate-pulse rounded-xl bg-brand-ink/10" />
        <div className="mt-5 h-48 animate-pulse rounded-lg bg-brand-ink/5" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="h-7 w-40 animate-pulse rounded-md bg-brand-ink/10" />
          <div className="h-8 w-48 animate-pulse rounded-md bg-brand-ink/10" />
        </div>
        <CalendarGridSkeleton />
      </div>
    </div>
  );
}
