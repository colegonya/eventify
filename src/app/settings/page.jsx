import { requireSemesters } from "@/lib/setup";
import { ORGANIZATION_INTRO, semestersIntro } from "@/components/intros";
import { getBrandingSettings, isOnboardingChecklistDismissed } from "@/lib/data";
import { OnboardingChecklist } from "@/components/OnboardingChecklist";
import { BRAND_COLOR_VARS } from "@/lib/config";
import {
  createSemesterAction,
  updateSemesterAction,
  deleteSemesterAction,
  saveBrandingAction,
  updatePasscodeAction,
} from "@/lib/actions";
import { MIN_PASSCODE_LENGTH } from "@/lib/auth";
import { DeleteSemesterButton } from "@/components/DeleteSemesterButton";
import { SubmitButton } from "@/components/SubmitButton";
import { SavedNotice } from "@/components/SavedNotice";
import { ColorField } from "@/components/ColorField";
import { Page } from "@/components/Page";
import { errorBanner, field, hint, label as labelClass, panel, primaryButton, secondaryButton, sectionTitle } from "@/components/ui";
import { DEFAULT_ORG_NOUN, DEFAULT_PERIOD_NOUN } from "@/lib/vocabulary";

// Mirrors the default palette in globals.css, so a blank field still opens the
// swatch picker on the color the app is actually using.
const FALLBACK_SWATCHES = {
  primary: "#1e3a5f",
  accent: "#b8892b",
  accentDeep: "#7a5a17",
  ink: "#1c1c1a",
};

// Shown first in the picker. Everything else follows alphabetically.
const COMMON_TIME_ZONES = [
  ["America/Los_Angeles", "Pacific (Los Angeles)"],
  ["America/Denver", "Mountain (Denver)"],
  ["America/Phoenix", "Arizona (Phoenix)"],
  ["America/Chicago", "Central (Chicago)"],
  ["America/New_York", "Eastern (New York)"],
  ["America/Anchorage", "Alaska (Anchorage)"],
  ["Pacific/Honolulu", "Hawaii (Honolulu)"],
  ["UTC", "UTC"],
];

const errorMessages = (words) => ({
  name: `Give the ${words.periodLower} a name.`,
  dates: `A ${words.periodLower} needs both a start and an end date.`,
  order: "The end date can't be before the start date.",
  last: `You can't delete your only ${words.periodLower}. Create another one first.`,
  chapterName: `Give your ${words.orgLower} a name.`,
  color: "Colors need to be six-digit hex codes, like #7b2132.",
  passcodeShort: `Use at least ${MIN_PASSCODE_LENGTH} characters.`,
  passcodeMismatch: "Those two passcodes don't match.",
  budget: `Enter a budget for the ${words.periodLower}, even a rough one.`,
  nameLength: `Keep ${words.periodLower} names to 60 characters or fewer.`,
  length: "That name is too long. Keep names to 60 characters and words to 30.",
  timeZone: "Pick a time zone from the list.",
});

export default async function SettingsPage({ searchParams }) {
  const params = await searchParams;
  const semesters = await requireSemesters();
  const { chapterName, colors, appTitle, appTitleOverride, words, timeZone } = await getBrandingSettings();
  const showOnboardingChecklist = !(await isOnboardingChecklistDismissed());
  // The saved zone always appears, even an alias the runtime doesn't list,
  // so saving the form never silently switches it to the first option.
  const otherTimeZones = [...new Set([timeZone, ...Intl.supportedValuesOf("timeZone")])]
    .filter((zone) => !COMMON_TIME_ZONES.some(([z]) => z === zone))
    .sort();
  const errorMessage = errorMessages(words)[params?.error];
  const sorted = [...semesters].sort((a, b) => a.startDate.localeCompare(b.startDate));

  return (
    <Page title="Settings" narrow>

      {showOnboardingChecklist && <OnboardingChecklist />}

      {errorMessage && (
        <p
          role="alert"
          className={errorBanner}
        >
          {errorMessage}
        </p>
      )}

      <section id="chapter" className="flex scroll-mt-4 flex-col gap-3">
        <div>
          <h3 className={sectionTitle}>{words.org}</h3>
          <p className="mt-0.5 max-w-2xl text-sm text-brand-ink/75">
            {ORGANIZATION_INTRO}
          </p>
        </div>

        <form
          action={saveBrandingAction}
          className={`flex flex-col gap-4 p-4 ${panel}`}
        >
          <label className={`${labelClass} max-w-sm`}>
            {words.org} name
            <input
              name="chapterName"
              defaultValue={chapterName}
              required
              className={field}
            />
            <span className={`wrap-anywhere ${hint}`}>
              Shows up as &ldquo;{appTitle}&rdquo;.
            </span>
          </label>

          {/* The two words this app used to hardcode. "Chapter" and
              "Semester" are a fraternity's vocabulary, not everyone's: a
              non-profit board runs fiscal years and has no chapter at all. */}
          <div className="flex flex-wrap gap-4">
            <label className={`${labelClass} w-full sm:w-48`}>
              What you call yourselves
              <input
                name="orgNoun"
                defaultValue={words.org === DEFAULT_ORG_NOUN ? "" : words.org}
                placeholder={DEFAULT_ORG_NOUN}
                className={field}
              />
            </label>
            <label className={`${labelClass} w-full sm:w-48`}>
              What you call a term
              <input
                name="periodNoun"
                defaultValue={words.period === DEFAULT_PERIOD_NOUN ? "" : words.period}
                placeholder={DEFAULT_PERIOD_NOUN}
                className={field}
              />
            </label>
            <label className={`${labelClass} w-full sm:w-64`}>
              Title override
              <input
                name="appTitle"
                defaultValue={appTitleOverride}
                placeholder={appTitle}
                className={field}
              />
            </label>
          </div>
          <span className={`-mt-2 ${hint}`}>
            Leave any of these blank to use the default. They change wording
            across the app, not your data.
          </span>

          <label className={`${labelClass} w-full sm:w-72`}>
            Time zone
            <select name="timeZone" defaultValue={timeZone} className={field}>
              <optgroup label="Common">
                {COMMON_TIME_ZONES.map(([zone, name]) => (
                  <option key={zone} value={zone}>
                    {name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="All time zones">
                {otherTimeZones.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone.replaceAll("_", " ")}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
          <span className={`-mt-2 ${hint}`}>
            Decides when &ldquo;today&rdquo; starts on the calendar and contacts.
          </span>

          <div className="flex flex-col gap-2">
            <span className="text-sm text-brand-ink">Colors</span>
            <div className="flex flex-wrap gap-4">
              {BRAND_COLOR_VARS.map(([, key, label]) => (
                <ColorField
                  key={key}
                  name={`color-${key}`}
                  label={label}
                  defaultValue={colors[key]}
                  fallback={FALLBACK_SWATCHES[key]}
                />
              ))}
            </div>
            <span className={hint}>
              Leave a field blank to use the default. Hex codes, like #7b2132.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton
              pendingLabel="Saving…"
              className={secondaryButton}
            >
              Save {words.orgLower} details
            </SubmitButton>
            <SavedNotice key={params?.at} show={params?.saved === "organization"}>
              Saved {words.orgLower} details
            </SavedNotice>
          </div>
        </form>
      </section>

      <section id="semesters" className="flex scroll-mt-4 flex-col gap-3">
        <div>
          <h3 className={sectionTitle}>{words.periodPlural}</h3>
          <p className="mt-0.5 max-w-2xl text-sm text-brand-ink/75">
            {semestersIntro(words.periodLower)}
          </p>
        </div>

        <SavedNotice key={params?.at} show={params?.saved === "semesterDeleted"}>
          {words.period} deleted
        </SavedNotice>

        <div className={`flex flex-col divide-y divide-paper-line ${panel}`}>
          {sorted.map((semester) => (
            <form
              key={semester.id}
              action={updateSemesterAction}
              className="grid grid-cols-2 items-end gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_9.5rem_9.5rem_8.5rem_auto]"
            >
              <input type="hidden" name="semesterId" value={semester.id} />
              <label className={`${labelClass} max-lg:col-span-2`}>
                Name
                <input
                  name="label"
                  defaultValue={semester.label}
                  required
                  className={field}
                />
              </label>
              <label className={labelClass}>
                Starts
                <input
                  type="date"
                  name="startDate"
                  defaultValue={semester.startDate}
                  required
                  className={field}
                />
              </label>
              <label className={labelClass}>
                Ends
                <input
                  type="date"
                  name="endDate"
                  defaultValue={semester.endDate}
                  required
                  className={field}
                />
              </label>
              <label className={labelClass}>
                Max budget ($)
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  name="maxBudget"
                  defaultValue={(semester.maxBudgetCents / 100).toFixed(2)}
                  className={`tabular-figures ${field}`}
                />
              </label>
              <div className="flex flex-wrap items-center gap-1">
                <SubmitButton pendingLabel="Saving…" className={secondaryButton}>
                  Save
                </SubmitButton>
                <DeleteSemesterButton
                  label={semester.label}
                  periodLower={words.periodLower}
                  action={deleteSemesterAction}
                  disabled={semesters.length <= 1}
                />
              </div>
              {params?.saved === "semester" && params?.id === semester.id && (
                <div className="col-span-full -mt-1 min-w-0 wrap-anywhere">
                  <SavedNotice key={params?.at} show>
                    Saved {semester.label}
                  </SavedNotice>
                </div>
              )}
            </form>
          ))}
        </div>

        <form
          action={createSemesterAction}
          className="grid grid-cols-2 items-end gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_9.5rem_9.5rem_8.5rem_auto] rounded-xl border border-dashed border-brand-ink/25"
        >
          <label className={`${labelClass} max-lg:col-span-2`}>
            New {words.periodLower} name
            <input
              name="label"
              placeholder="Spring 2027"
              required
              className={field}
            />
          </label>
          <label className={labelClass}>
            Starts
            <input type="date" name="startDate" required className={field} />
          </label>
          <label className={labelClass}>
            Ends
            <input type="date" name="endDate" required className={field} />
          </label>
          <label className={labelClass}>
            Max budget ($)
            <input
              type="number"
              step="0.01"
              min="0"
              name="maxBudget"
              defaultValue="10000.00"
              className={`tabular-figures ${field}`}
            />
          </label>
          <SubmitButton
            pendingLabel="Adding…"
            className={primaryButton}
          >
            Add {words.periodLower}
          </SubmitButton>
        </form>
      </section>

      <section id="passcode" className="flex scroll-mt-4 flex-col gap-3">
        <div>
          <h3 className={sectionTitle}>Shared passcode</h3>
          <p className="mt-0.5 max-w-2xl text-sm text-brand-ink/75">
            The one passcode your whole exec board logs in with. Change it when
            officers turn over, or if it ends up somewhere it shouldn&apos;t.
            Everyone else gets signed out and will need the new one; you stay
            signed in here.
          </p>
        </div>

        <form
          action={updatePasscodeAction}
          className={`flex flex-wrap items-end gap-3 p-4 ${panel}`}
        >
          <label className={`${labelClass} min-w-full flex-1 sm:min-w-44`}>
            New passcode
            <input
              type="password"
              name="passcode"
              autoComplete="new-password"
              required
              minLength={MIN_PASSCODE_LENGTH}
              className={field}
            />
          </label>
          <label className={`${labelClass} min-w-full flex-1 sm:min-w-44`}>
            Type it again
            <input
              type="password"
              name="passcodeConfirm"
              autoComplete="new-password"
              required
              minLength={MIN_PASSCODE_LENGTH}
              className={field}
            />
          </label>
          <SubmitButton pendingLabel="Changing…" className={secondaryButton}>
            Change passcode
          </SubmitButton>
          <SavedNotice key={params?.at} show={params?.saved === "passcode"}>
            Passcode changed. Everyone else has been signed out.
          </SavedNotice>
        </form>
      </section>
    </Page>
  );
}
