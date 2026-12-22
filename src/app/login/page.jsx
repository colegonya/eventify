import { loginAction } from "@/lib/loginAction";
import { LoginSubmitButton } from "@/components/LoginSubmitButton";
import { getBrandingSettings } from "@/lib/data";
import { LOGIN_WINDOW_SECONDS } from "@/lib/rateLimit";
import { safeNextPath } from "@/lib/redirects";
import { field } from "@/components/ui";

export default async function LoginPage({
  searchParams,
}) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const { appTitle } = await getBrandingSettings();

  return (
    <div className="flex min-h-full items-center justify-center bg-[var(--background)] p-4">
      <form
        action={loginAction}
        className="w-full max-w-sm rounded-2xl border border-paper-line bg-background p-6"
      >
        <input type="hidden" name="next" value={next} />
        <h2 className="text-xl font-semibold break-words text-brand-ink">{appTitle}</h2>
        <p className="mt-1 text-sm text-brand-ink/75">Enter the passcode to continue.</p>

        <input
          type="password"
          name="passcode"
          autoFocus
          required
          aria-label="Passcode"
          placeholder="Passcode"
          className={`mt-4 w-full ${field}`}
        />

        {params.error && (
          <p className="mt-2 text-sm text-red-600">
            {params.error === "locked"
              ? `Too many incorrect attempts. Wait ${Math.round(LOGIN_WINDOW_SECONDS / 60)} minutes and try again.`
              : "Incorrect passcode. Try again."}
          </p>
        )}

        <LoginSubmitButton />
      </form>
    </div>
  );
}
