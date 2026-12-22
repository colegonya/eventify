/** Stands in for the calendar itself while its events load. */
export function CalendarGridSkeleton() {
  return (
    <div role="status" className="grid min-h-0 flex-1 grid-cols-7">
      <span className="sr-only">Loading calendar</span>
      {Array.from({ length: 35 }, (_, i) => (
        <div key={i} className="border-t border-l border-paper-line p-1.5">
          <div className="h-3 w-4 animate-pulse rounded-sm bg-brand-ink/10" />
          {i % 3 === 1 && <div className="mt-2 h-4 animate-pulse rounded-md bg-brand-ink/10" />}
        </div>
      ))}
    </div>
  );
}
