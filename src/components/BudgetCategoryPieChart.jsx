"use client";

import { useState } from "react";
import { centsToDisplay, sharePct } from "@/lib/budget";
import { panel } from "@/components/ui";

const SIZE = 280;
const CENTER = SIZE / 2;
const RING_RADIUS = 120;
const BAND_WIDTH = 34;
const OUTER_RADIUS = RING_RADIUS + BAND_WIDTH / 2;
const INNER_RADIUS = RING_RADIUS - BAND_WIDTH / 2;
const CORNER_RADIUS = 8;
const GAP_DEG = 4;
const INNER_GAP_DEG = 1.5;
const MIN_VISUAL_DEG = 14;

// Math.cos/sin can return a last-bit-different result between the server's
// V8 and the browser's V8 for the same input, which is enough to make the
// SSR-rendered path string mismatch the client's on hydration. Rounding
// collapses those differences so both environments produce identical output.
function pointAt(angleDeg, radius) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: Math.round((CENTER + radius * Math.cos(rad)) * 100) / 100,
    y: Math.round((CENTER + radius * Math.sin(rad)) * 100) / 100,
  };
}

// A donut segment as a filled shape with a small fixed corner radius on all
// four corners — a "soft rounded rectangle" bent into an arc, rather than a
// thick stroke with fully-round (pill) end caps.
function describeRoundedSegment(startDeg, endDeg) {
  const sweep = endDeg - startDeg;
  const maxInset = sweep / 2 - 0.01;
  const outerInsetDeg = Math.min((CORNER_RADIUS / OUTER_RADIUS) * (180 / Math.PI), maxInset);
  const innerInsetDeg = Math.min((CORNER_RADIUS / INNER_RADIUS) * (180 / Math.PI), maxInset);

  const outerStartCorner = pointAt(startDeg, OUTER_RADIUS);
  const outerEndCorner = pointAt(endDeg, OUTER_RADIUS);
  const innerEndCorner = pointAt(endDeg, INNER_RADIUS);
  const innerStartCorner = pointAt(startDeg, INNER_RADIUS);

  const p1a = pointAt(startDeg + outerInsetDeg, OUTER_RADIUS);
  const p2a = pointAt(endDeg - outerInsetDeg, OUTER_RADIUS);
  const p2b = pointAt(endDeg, OUTER_RADIUS - CORNER_RADIUS);
  const p3a = pointAt(endDeg, INNER_RADIUS + CORNER_RADIUS);
  const p3b = pointAt(endDeg - innerInsetDeg, INNER_RADIUS);
  const p4a = pointAt(startDeg + innerInsetDeg, INNER_RADIUS);
  const p4b = pointAt(startDeg, INNER_RADIUS + CORNER_RADIUS);
  const p1b = pointAt(startDeg, OUTER_RADIUS - CORNER_RADIUS);

  const outerLargeArc = sweep - outerInsetDeg * 2 > 180 ? 1 : 0;
  const innerLargeArc = sweep - innerInsetDeg * 2 > 180 ? 1 : 0;

  return [
    `M ${p1a.x} ${p1a.y}`,
    `A ${OUTER_RADIUS} ${OUTER_RADIUS} 0 ${outerLargeArc} 1 ${p2a.x} ${p2a.y}`,
    `Q ${outerEndCorner.x} ${outerEndCorner.y} ${p2b.x} ${p2b.y}`,
    `L ${p3a.x} ${p3a.y}`,
    `Q ${innerEndCorner.x} ${innerEndCorner.y} ${p3b.x} ${p3b.y}`,
    `A ${INNER_RADIUS} ${INNER_RADIUS} 0 ${innerLargeArc} 0 ${p4a.x} ${p4a.y}`,
    `Q ${innerStartCorner.x} ${innerStartCorner.y} ${p4b.x} ${p4b.y}`,
    `L ${p1b.x} ${p1b.y}`,
    `Q ${outerStartCorner.x} ${outerStartCorner.y} ${p1a.x} ${p1a.y}`,
    "Z",
  ].join(" ");
}

// A donut and its legend. The legend carries every figure, so nothing hides
// behind a hover, which a phone doesn't have. spendLabel names what the chart
// splits up ("expected spend"), lowercase so it reads mid-sentence.
export function BudgetCategoryPieChart({ slices, totalCents, spendLabel }) {
  const [activeIndex, setActiveIndex] = useState(null);

  if (slices.length === 0 || totalCents <= 0) {
    return null;
  }

  // Tiny slices get a floor angle so their rounded ends don't collapse into a
  // dot once a gap is trimmed off each side; larger slices absorb the
  // difference via the renormalization below. The legend's
  // figures are the real ones regardless of this visual floor.
  const rawSweeps = slices.map((slice) => (slice.amountCents / totalCents) * 360);
  const visualSweeps =
    slices.length > 1 ? rawSweeps.map((sweep) => Math.max(sweep, MIN_VISUAL_DEG)) : rawSweeps;
  const scale = 360 / visualSweeps.reduce((sum, sweep) => sum + sweep, 0);

  const scaledSweeps = visualSweeps.map((sweep) => sweep * scale);
  const rawArcs = slices.map((slice, i) => {
    const startAngle = scaledSweeps.slice(0, i).reduce((sum, sweep) => sum + sweep, 0);
    const sweep = scaledSweeps[i];
    const endAngle = startAngle + sweep;
    return { ...slice, startAngle, endAngle, midAngle: startAngle + sweep / 2 };
  });

  const n = rawArcs.length;
  const arcs = rawArcs.map((arc, i) => {
    const prev = rawArcs[(i - 1 + n) % n];
    const next = rawArcs[(i + 1) % n];
    const startGap = n > 1 ? (arc.groupId && arc.groupId === prev.groupId ? INNER_GAP_DEG : GAP_DEG) : 0;
    const endGap = n > 1 ? (arc.groupId && arc.groupId === next.groupId ? INNER_GAP_DEG : GAP_DEG) : 0;
    const drawStart = arc.startAngle + startGap / 2;
    const drawEnd = Math.max(arc.endAngle - endGap / 2, drawStart + 0.001);
    return { ...arc, drawStart, drawEnd };
  });

  const dimmed = (i) => activeIndex !== null && activeIndex !== i;
  const title = `${spendLabel.charAt(0).toUpperCase()}${spendLabel.slice(1)} by category`;

  return (
    <section className={`flex flex-col items-center gap-x-8 gap-y-4 p-4 sm:flex-row ${panel}`}>
      <svg
        role="img"
        aria-label={title}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="aspect-square w-full max-w-52 shrink-0"
      >
        {arcs.map((arc, i) => (
          <path
            key={i}
            d={describeRoundedSegment(arc.drawStart, arc.drawEnd)}
            fill={arc.color}
            // A pale category still needs an edge against the white panel.
            stroke="rgba(28, 28, 26, 0.12)"
            onMouseEnter={() => setActiveIndex(i)}
            onMouseLeave={() => setActiveIndex(null)}
            opacity={dimmed(i) ? 0.3 : 1}
            className="transition-opacity"
          />
        ))}
      </svg>

      <div className="flex w-full min-w-0 flex-1 flex-col">
        <h3 className="text-xs text-brand-ink/75">{title}</h3>
        <p className="tabular-figures text-2xl font-bold wrap-anywhere text-brand-ink">{centsToDisplay(totalCents)}</p>
        <ul className="-mx-2 mt-2 max-w-md">
          {slices.map((slice, i) => (
            <li
              key={i}
              onMouseEnter={() => setActiveIndex(i)}
              onMouseLeave={() => setActiveIndex(null)}
              className={`flex items-center gap-2.5 rounded-md px-2 py-1 text-[13px] text-brand-ink transition ${
                activeIndex === i ? "bg-brand-ink/5" : ""
              } ${dimmed(i) ? "opacity-60" : ""}`}
            >
              <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full border border-brand-ink/15" style={{ background: slice.color }} />
              <span className="min-w-0 flex-1 truncate" title={slice.category}>{slice.category}</span>
              <span className="tabular-figures shrink-0">{centsToDisplay(slice.amountCents)}</span>
              <span className="tabular-figures w-9 shrink-0 text-right text-brand-ink/75">{sharePct(slice.pct)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
