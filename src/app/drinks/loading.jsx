import { AUTOFILL_INTRO, DRINK_CATALOG_INTRO } from "@/components/intros";
import { Bone, FieldBone, PageSkeleton, PanelBone, SectionTitleBone, times } from "@/components/Skeleton";

const grid = "grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3";

export default function DrinksLoading() {
  return (
    <PageSkeleton title="Drinks">
      <div className="flex flex-col gap-3">
        <SectionTitleBone intro={DRINK_CATALOG_INTRO} />
        <div className={grid}>
          {times(3, (i) => (
            <PanelBone key={i} className="flex flex-col gap-3 p-4">
              <FieldBone />
              <div className="flex flex-col gap-2">
                {times(3, (j) => (
                  <div key={j} className="grid grid-cols-[minmax(0,1fr)_7rem_2.25rem] items-center gap-1.5">
                    <FieldBone />
                    <FieldBone />
                    <Bone className="mx-2 h-5 w-5" />
                  </div>
                ))}
              </div>
              <Bone className="h-8 w-24" />
            </PanelBone>
          ))}
        </div>
        <Bone className="h-9 w-28 rounded-lg" />
      </div>
      <div className="flex flex-col gap-4">
        <SectionTitleBone intro={AUTOFILL_INTRO} />
        <div className={grid}>
          {times(3, (i) => (
            <PanelBone key={i} className="flex justify-between px-4 py-3">
              <Bone className="h-5 w-32" />
              <Bone className="h-5 w-8" />
            </PanelBone>
          ))}
        </div>
      </div>
    </PageSkeleton>
  );
}
