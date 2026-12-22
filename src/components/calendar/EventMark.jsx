import { CONFLICT_LABELS, CONFLICT_STYLES } from "@/lib/constants";
import { filledColors } from "@/lib/color";
import { daysBetween } from "@/lib/dates";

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

const tint = (color) => `color-mix(in srgb, ${color} 22%, transparent)`;

/** For a month row with no fill of its own: its category color, faintly. */
export const rowHover = (color) => ({ "--event-hover": tint(color) });

/** Solid for a confirmed event, a dashed outline for a tentative one. */
export function blockStyle(event, category) {
  const color = category?.color ?? FALLBACK_COLOR;
  const filled = filledColors(color);
  const lift = { "--event-lift": "0 2px 8px rgba(28, 28, 26, 0.28)" };
  // A filled event darkens; an outlined one fills with its color.
  return event.status === "tentative"
    ? { ...lift, "--event-hover": tint(color), background: "var(--background)", color: "var(--color-brand-ink)", border: `1.5px dashed ${color}` }
    : { ...lift, "--event-hover": "rgba(0, 0, 0, 0.18)", ...filled, border: `1.5px solid ${filled.background}` };
}

/**
 * One day's piece of an all-day or multi-day bar, in a row of days running from
 * `firstIso` to `lastIso`. Where the event carries on, the piece runs to the
 * edge of its cell, `--bar-gutter` past the padding, and meets the next one.
 *
 * The name is written across the whole bar. Each piece holds all of it, moved
 * left by the days before, and shows its own part. `--bar-day` is the width of
 * a whole cell, which each cell sets from its own container width.
 */
export function barPiece(event, category, iso, firstIso, lastIso) {
  const starts = iso === event.startDate;
  const ends = iso === event.endDate;
  const from = event.startDate > firstIso ? event.startDate : firstIso;
  const to = event.endDate < lastIso ? event.endDate : lastIso;
  const before = daysBetween(from, iso);
  const day = "var(--bar-day)";
  // The first piece starts inside the padding and has a border on its left.
  const inset = before > 0 && from === event.startDate ? "var(--bar-gutter) + 1.5px" : "0px";
  return {
    className: `overflow-hidden ${starts ? "rounded-l-md" : "-ml-(--bar-gutter)"} ${ends ? "rounded-r-md" : "-mr-(--bar-gutter)"}`,
    style: {
      ...blockStyle(event, category),
      ...(starts ? {} : { borderLeftWidth: 0 }),
      ...(ends ? {} : { borderRightWidth: 0 }),
    },
    nameStyle: {
      marginLeft: `calc(${-before} * ${day} + ${inset})`,
      width: `calc(${daysBetween(from, to) + 1} * ${day} - 2 * var(--bar-gutter) - 0.75rem)`,
    },
  };
}
