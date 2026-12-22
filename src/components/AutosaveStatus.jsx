/**
 * The "Saving… / Saved / Not saved: …" line for every autosaving editor. It
 * floats at the bottom of the screen while there's something to say, so it's
 * in view wherever in a long list the officer is typing.
 * A save that didn't go through turns red, since it means the officer's last
 * change isn't stored, and the line is live so screen readers announce it too.
 * After the automatic retries run out, `onRetry` adds a Retry button.
 */
export function AutosaveStatus({ label, error, onRetry }) {
  return (
    <span
      className={`sticky bottom-3 z-20 flex max-w-full items-center gap-2 self-end rounded-xl bg-background text-sm ${
        label ? "border border-paper-line px-3 py-1.5 shadow-[var(--shadow-hover)]" : ""
      }`}
    >
      <span role="status" aria-live="polite" className={error ? "min-w-0 font-medium text-red-700" : "text-brand-ink/75"}>
        {label}
      </span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg border border-red-700/40 px-2 py-0.5 font-medium text-red-700 transition-colors hover:bg-red-700/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700/40"
        >
          Retry
        </button>
      )}
    </span>
  );
}
