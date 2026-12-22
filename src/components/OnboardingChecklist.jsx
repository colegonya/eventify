import Link from "next/link";
import { quietButton, sectionTitle } from "@/components/ui";
import { dismissOnboardingChecklistAction } from "@/lib/actions";

const ITEMS = [
  { label: "Set your colors", href: "/settings#chapter" },
  { label: "Review your event categories", href: "/categories" },
  { label: "Set up your drinks & autofill presets", href: "/drinks" },
  { label: "Make sure your exec board has the passcode", href: "/settings#passcode" },
];

export function OnboardingChecklist() {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-paper-line bg-background p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className={sectionTitle}>Finish setting up</h2>
          <p className="mt-0.5 text-xs text-brand-ink/75">A few things worth doing once, whenever you get a minute:</p>
        </div>
        <form action={dismissOnboardingChecklistAction}>
          <button
            type="submit"
            className={quietButton}
          >
            Dismiss
          </button>
        </form>
      </div>
      <ul className="-mx-2 flex flex-col text-sm">
        {ITEMS.map((item) => (
          <li key={item.href}>
            <Link href={item.href} className="block rounded-lg px-2 py-1.5 font-medium text-brand-primary transition-colors hover:bg-brand-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary">
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
