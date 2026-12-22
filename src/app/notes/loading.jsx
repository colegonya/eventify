import { Bone, PageSkeleton, SwitcherBone } from "@/components/Skeleton";

export default function NotesLoading() {
  return (
    <PageSkeleton title="Notes" actions={<SwitcherBone />}>
      <Bone className="h-96 w-full max-w-3xl rounded-lg" />
    </PageSkeleton>
  );
}
