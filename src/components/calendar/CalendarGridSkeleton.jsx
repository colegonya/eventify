/** Stands in for the calendar itself while its events load: day names, then weeks. */
export function CalendarGridSkeleton() {
  return (
    <div
      role="status"
      className="grid min-h-0 flex-1 grid-cols-7 [grid-template-rows:auto_repeat(5,3.25rem)] md:[grid-template-rows:auto_repeat(5,minmax(5.25rem,1fr))]"
    >
      <span className="sr-only">Loading calendar</span>
      {Array.from({ length: 7 }, (_, i) => (
        <div key={i} className="flex h-7 items-center justify-center border-paper-line md:border-t md:border-l">
          <div className="h-3 w-7 animate-pulse rounded-md bg-brand-ink/10" />
        </div>
      ))}
      {Array.from({ length: 35 }, (_, i) => (
        <div key={i} className="border-t border-paper-line p-1.5 md:border-l">
          <div className="h-4 w-4 animate-pulse rounded-full bg-brand-ink/10 max-md:mx-auto" />
          {i % 3 === 1 && <div className="mt-2 hidden h-4 animate-pulse rounded-md bg-brand-ink/10 md:block" />}
        </div>
      ))}
    </div>
  );
}
