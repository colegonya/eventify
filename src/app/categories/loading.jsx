import { CATEGORIES_INTRO } from "@/components/intros";
import { Bone, FieldBone, PageSkeleton, PanelBone, TextBone, times } from "@/components/Skeleton";

export default function CategoriesLoading() {
  return (
    <PageSkeleton title="Categories" narrow>
      <div className="flex flex-col gap-4">
        <TextBone className="max-w-3xl">{CATEGORIES_INTRO}</TextBone>
        <PanelBone className="divide-y divide-paper-line">
          {times(8, (i) => (
            <div
              key={i}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 p-3 lg:grid-cols-[auto_minmax(0,1fr)_auto_auto]"
            >
              <Bone className="h-9 w-9 rounded-lg" />
              <FieldBone />
              <Bone className="mx-2 h-5 w-5 lg:order-last" />
              <Bone className="col-span-3 my-1.5 h-14 w-64 max-w-full sm:h-5 sm:w-80 lg:col-span-1" />
            </div>
          ))}
        </PanelBone>
      </div>
    </PageSkeleton>
  );
}
