import { Bone, FieldBone, PageSkeleton, PanelBone, SwitcherBone, times } from "@/components/Skeleton";

const EVENT_COLUMNS = ["md:w-[32%]", "md:w-[18%]", "md:w-[19%]", "md:w-[16%]", "md:w-[15%]"];
const EQUIPMENT_COLUMNS = ["md:w-[46%]", "md:w-[21%]", "md:w-[17%]", "md:w-[16%]"];

/** A table on a laptop, a stack of cards on a phone, like the real lists. */
function ListBone({ rows, columns, amountsFrom }) {
  const align = (i) => (i >= amountsFrom ? "md:items-end" : "");
  return (
    <PanelBone className="divide-y divide-paper-line">
      <div className="hidden h-[37px] items-center md:flex">
        {columns.map((width, i) => (
          <div key={i} className={`flex flex-col px-3 ${width} ${align(i)}`}>
            <Bone className="h-3.5 w-16" />
          </div>
        ))}
      </div>
      {times(rows, (row) => (
        <div key={row} className="flex flex-col gap-2 py-3 md:h-[76px] md:flex-row md:items-center md:gap-0">
          {columns.map((width, i) => (
            <div key={i} className={`flex flex-col gap-2 px-3 ${i > 1 ? "max-md:hidden" : ""} ${width} ${align(i)}`}>
              <Bone className={`h-4 ${i === 0 ? "w-44 max-w-full" : "w-16"}`} />
              {i === 0 && <Bone className="h-4 w-24" />}
            </div>
          ))}
        </div>
      ))}
    </PanelBone>
  );
}

export default function BudgetLoading() {
  return (
    <PageSkeleton
      title="Budget"
      actions={
        <>
          <SwitcherBone />
          <Bone className="h-5 w-24" />
          <FieldBone className="w-32" />
          <Bone className="h-[38px] w-14 rounded-lg" />
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {times(4, (i) => (
          <PanelBone key={i} className="flex h-[116px] flex-col p-4">
            <Bone className="h-3.5 w-28" />
            <Bone className="mt-1.5 h-7 w-36" />
            <Bone className="mt-auto h-3.5 w-32" />
            <Bone className="mt-2 h-1.5 w-full rounded-full" />
          </PanelBone>
        ))}
      </div>

      <PanelBone className="flex flex-col items-center gap-x-8 gap-y-4 p-4 sm:flex-row">
        <div className="aspect-square w-full max-w-52 shrink-0">
          <div className="h-full w-full animate-pulse rounded-full border-[26px] border-brand-ink/10" />
        </div>
        <div className="flex w-full flex-1 flex-col">
          <Bone className="h-3.5 w-44" />
          <Bone className="mt-1.5 h-7 w-36" />
          <div className="mt-3 flex max-w-md flex-col gap-2.5">
            {times(4, (i) => (
              <div key={i} className="flex items-center gap-2.5">
                <Bone className="h-2.5 w-2.5 rounded-full" />
                <Bone className="mr-auto h-4 w-28" />
                <Bone className="h-4 w-24" />
              </div>
            ))}
          </div>
        </div>
      </PanelBone>

      <div className="flex flex-col gap-2">
        <Bone className="h-6 w-20" />
        <ListBone rows={5} columns={EVENT_COLUMNS} amountsFrom={2} />
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <Bone className="h-6 w-28" />
          <Bone className="h-9 w-28 rounded-lg" />
        </div>
        <ListBone rows={2} columns={EQUIPMENT_COLUMNS} amountsFrom={1} />
      </div>
    </PageSkeleton>
  );
}
