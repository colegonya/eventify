"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";

export function SemesterSwitcher({
  semesters,
  selectedId,
  basePath = "/calendar",
  // What this deployment calls a term; "Semester" is one org's word, not
  // everyone's. See src/lib/vocabulary.js.
  periodLower = "semester",
  periodPluralLower = "semesters",
  // How to get there, when the page has a quicker way than a plain navigation.
  go,
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Shows the new choice while its page loads, instead of snapping back.
  const [shownId, setShownId] = useOptimistic(selectedId);

  // Adding a term is rare enough not to earn its own button on every page,
  // but the switcher is where you go looking for one — so it's an option here.
  const MANAGE = "__manage__";

  return (
    <select
      aria-label={`Select ${periodLower}`}
      aria-busy={pending}
      value={shownId ?? ""}
      onChange={(e) => {
        const id = e.target.value;
        startTransition(() => {
          if (id === MANAGE) {
            router.push("/settings#semesters");
            return;
          }
          setShownId(id);
          (go ?? router.push)(`${basePath}?semester=${id}`);
        });
      }}
      className="select-chevron h-9 max-w-full min-w-0 rounded-lg border border-paper-line bg-background pr-7 pl-2.5 text-sm font-medium text-ellipsis text-brand-ink outline-none transition-colors hover:bg-brand-ink/5 focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/15 max-sm:w-full sm:max-w-56"
    >
      {semesters.map((s) => (
        <option key={s.id} value={s.id}>
          {s.label}
        </option>
      ))}
      <option value={MANAGE}>Add or edit {periodPluralLower}…</option>
    </select>
  );
}
