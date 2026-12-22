import { Bone, FieldBone, PageSkeleton, PanelBone, SwitcherBone, times } from "@/components/Skeleton";

export default function ContactsLoading() {
  return (
    <PageSkeleton title="Contacts" actions={<SwitcherBone />}>
      <div className="flex flex-col gap-4">
        <Bone className="h-5 w-72 max-w-full" />
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {times(6, (i) => (
            <PanelBone key={i} className="flex flex-col gap-2 p-4">
              <Bone className="mb-1 h-6 w-32" />
              <FieldBone className="mr-10" />
              <Bone className="h-9 rounded-lg" />
              <FieldBone />
              <div className="grid grid-cols-2 gap-2">
                <FieldBone />
                <FieldBone />
              </div>
              <FieldBone />
            </PanelBone>
          ))}
        </div>
      </div>
    </PageSkeleton>
  );
}
