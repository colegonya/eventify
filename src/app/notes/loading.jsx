export default function NotesLoading() {
  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <div className="h-8 w-28 animate-pulse rounded-sm bg-brand-ink/10" />
      <div className="h-96 w-full max-w-2xl animate-pulse rounded-sm border border-paper-line bg-background" />
    </div>
  );
}
