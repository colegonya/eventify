import { ORGANIZATION_INTRO, semestersIntro } from "@/components/intros";
import { Bone, FieldBone, PageSkeleton, PanelBone, SectionTitleBone, times } from "@/components/Skeleton";

const LabeledField = ({ className = "" }) => (
  <div className={`flex flex-col gap-1.5 ${className}`}>
    <Bone className="h-5 w-24" />
    <FieldBone />
  </div>
);

const HintBone = () => <Bone className="h-3 w-full max-w-sm" />;

export default function SettingsLoading() {
  return (
    <PageSkeleton title="Settings" narrow>
      <div className="flex flex-col gap-3">
        <SectionTitleBone intro={ORGANIZATION_INTRO} className="max-w-2xl" />
        <PanelBone className="flex flex-col gap-4 p-4">
          <div className="flex flex-col gap-1.5">
            <LabeledField className="w-full max-w-sm" />
            <HintBone />
          </div>
          <div className="flex flex-wrap gap-4">
            <LabeledField className="w-full sm:w-48" />
            <LabeledField className="w-full sm:w-48" />
            <LabeledField className="w-full sm:w-64" />
          </div>
          <HintBone />
          <LabeledField className="w-full sm:w-72" />
          <HintBone />
          <div className="flex flex-wrap gap-4">
            {times(4, (i) => (
              <LabeledField key={i} className="w-40" />
            ))}
          </div>
          <HintBone />
          <Bone className="h-9 w-48 rounded-lg" />
        </PanelBone>
      </div>
      <div className="flex flex-col gap-3">
        <SectionTitleBone intro={semestersIntro("semester")} className="max-w-2xl" />
        <PanelBone className="divide-y divide-paper-line">
          {times(2, (i) => (
            <div key={i} className="grid grid-cols-2 items-end gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_9.5rem_9.5rem_8.5rem_8.5rem]">
              <LabeledField className="max-lg:col-span-2" />
              <LabeledField />
              <LabeledField />
              <LabeledField />
              <FieldBone />
            </div>
          ))}
        </PanelBone>
      </div>
    </PageSkeleton>
  );
}
