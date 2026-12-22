import { redirect } from "next/navigation";
import { ensureDefaults, getBrandingSettings } from "@/lib/data";
import { completeSetupAction } from "@/lib/actions";
import { errorBanner, field, hint, label as labelClass, panel, primaryButton } from "@/components/ui";
import { BrowserTimeZoneInput } from "@/components/BrowserTimeZoneInput";
import { SubmitButton } from "@/components/SubmitButton";

const errorMessages = (words) => ({
  chapterName: `Give your ${words.orgLower} a name.`,
  name: `Give the ${words.periodLower} a name.`,
  dates: `A ${words.periodLower} needs both a start and an end date.`,
  order: "The end date can't be before the start date.",
  budget: `Enter a budget for the ${words.periodLower}, even a rough one.`,
  nameLength: `Keep the ${words.periodLower} name to 60 characters or fewer.`,
});

export default async function SetupPage({ searchParams }) {
  const params = await searchParams;
  const semesters = await ensureDefaults();
  const { chapterName, words } = await getBrandingSettings();

  // Already set up — nothing here should be reachable, and re-running it would
  // only invite confusion about which semester is the real one.
  if (semesters.length > 0) redirect("/calendar");

  const errorMessage = errorMessages(words)[params?.error];

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-5 p-6">
      <div>
        <h2 className="text-xl font-semibold text-brand-ink">Set up your calendar</h2>
        <p className="mt-2 text-sm text-brand-ink/75">
          Two things to fill in and you&apos;re done. You can change all of it later
          from the Settings tab, and add more {words.periodPluralLower} as they go by.
        </p>
      </div>

      {errorMessage && (
        <p
          role="alert"
          className={errorBanner}
        >
          {errorMessage}
        </p>
      )}

      <form action={completeSetupAction} className="flex flex-col gap-4">
        <BrowserTimeZoneInput />
        <label className={labelClass}>
          {words.org} name
          <input
            name="chapterName"
            defaultValue={chapterName === "Blank" ? "" : chapterName}
            placeholder="Alpha Beta"
            required
            autoFocus
            className={field}
          />
          <span className={hint}>
            Used throughout the app and on your calendar export.
          </span>
        </label>

        <label className={labelClass}>
          {words.period} name
          <input
            name="label"
            placeholder="Fall 2026"
            required
            className={field}
          />
        </label>

        <div className="flex gap-3">
          <label className={`${labelClass} flex-1`}>
            First day
            <input type="date" name="startDate" required className={field} />
          </label>
          <label className={`${labelClass} flex-1`}>
            Last day
            <input type="date" name="endDate" required className={field} />
          </label>
        </div>

        <label className={labelClass}>
          Budget for the {words.periodLower} ($)
          <input
            type="number"
            step="0.01"
            min="0"
            name="maxBudget"
            defaultValue="10000.00"
            className={field}
          />
          <span className={hint}>
            A rough number is fine. Everything you spend gets measured against it.
          </span>
        </label>

        <label className={`flex items-start gap-2.5 p-4 text-sm transition-colors hover:bg-brand-ink/[0.02] ${panel}`}>
          <input
            type="checkbox"
            name="exampleData"
            value="1"
            className="mt-0.5 size-4 shrink-0 accent-brand-primary"
          />
          <span className="text-brand-ink/75">
            <span className="font-medium text-brand-ink">Fill it with example events first.</span>{" "}
            Made-up events, contacts, and calendar markers spread across the dates
            above, so you can see how the calendar and budget work. Delete them
            whenever. Leave this unchecked to start with an empty calendar.
          </span>
        </label>

        <SubmitButton
          pendingLabel="Setting up…"
          className={primaryButton}
        >
          Create {words.periodLower}
        </SubmitButton>
      </form>
    </div>
  );
}
