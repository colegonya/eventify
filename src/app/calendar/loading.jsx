import { Bone, times } from "@/components/Skeleton";
import { CalendarGridSkeleton } from "@/components/calendar/CalendarGridSkeleton";

export default function CalendarLoading() {
  return (
    <div className="flex h-full min-h-0" data-skeleton="Calendar">
      <div className="hidden w-60 shrink-0 flex-col gap-5 overflow-hidden border-r border-paper-line bg-brand-ink/[0.015] p-4 lg:flex">
        <Bone className="h-10 w-32 shrink-0 rounded-xl" />
        <div className="shrink-0">
          <Bone className="mb-3 h-5 w-28" />
          <div className="grid grid-cols-7 gap-y-2 py-1">
            {times(42, (i) => (
              <Bone key={i} className="mx-auto h-5 w-5 rounded-full" />
            ))}
          </div>
        </div>
        <Bone className="h-28 shrink-0 rounded-xl" />
        <div className="flex flex-col gap-3">
          {times(8, (i) => (
            <Bone key={i} className="h-4 w-32" />
          ))}
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 md:px-4">
          <div className="flex flex-1 items-center gap-2 md:flex-none">
            <Bone className="mr-auto h-7 w-36 md:order-last md:mr-0 md:ml-2" />
            <Bone className="h-9 w-16 rounded-lg" />
            <Bone className="h-9 w-16 rounded-lg" />
          </div>
          <div className="flex w-full items-center gap-2 md:ml-auto md:w-auto">
            <Bone className="h-9 w-28 rounded-lg md:w-40" />
            <Bone className="h-9 flex-1 rounded-lg md:w-44 md:flex-none" />
          </div>
        </div>
        <CalendarGridSkeleton />
      </div>
    </div>
  );
}
