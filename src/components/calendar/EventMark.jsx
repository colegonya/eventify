import { CONFLICT_LABELS, CONFLICT_STYLES } from "@/lib/constants";
import { contrastTextColor } from "@/lib/color";

export const FALLBACK_COLOR = "#64748b";
export const DRAG_MIME = "application/x-calendar-event";

/** Conflict text colors that read on white. The fills live in CONFLICT_STYLES. */
const ICON_COLORS = { major: CONFLICT_STYLES.major.background, warning: "#b45309" };

export function eventTitle(event, category, severity) {
  const label = category?.label ?? "Uncategorized";
  const conflict = severity ? ` — ${CONFLICT_LABELS[severity]}` : "";
  const tentative = event.status === "tentative" ? " — tentative, unconfirmed" : "";
  return `${event.name} (${label})${conflict}${tentative}`;
}

export function ConflictIcon({ severity, color = ICON_COLORS[severity] }) {
  if (!severity) return null;
  return (
    <svg
      role="img"
      aria-label={CONFLICT_LABELS[severity]}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3 w-3 shrink-0"
    >
      <path d="M12 4l9 16H3z" />
      <path d="M12 10v4M12 17v.5" />
    </svg>
  );
}

/** Solid for a confirmed event, a dashed outline for a tentative one. */
export function blockStyle(event, category) {
  const color = category?.color ?? FALLBACK_COLOR;
  return event.status === "tentative"
    ? { background: "var(--background)", color: "var(--color-brand-ink)", border: `1.5px dashed ${color}` }
    : { background: color, color: contrastTextColor(color), border: `1.5px solid ${color}` };
}
