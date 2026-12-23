"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

// A finger has to travel this far before it counts as sideways or not.
const LOCK_PX = 10;
// Far enough, or a quick enough flick, to turn the page on letting go.
const TURN_PX = 70;
const FLICK_PX = 25;
const FLICK_SPEED = 0.4; // px per ms
// A swipe from the very edge is the browser's own Back or Forward.
const EDGE_PX = 20;
// How long to hold a turned day in place if the next one never comes.
const GIVE_UP_MS = 1000;

const slide = (element, keyframes) => {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element.animate(keyframes, { duration: still ? 0 : 220, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
};

/**
 * The day columns, and how to place them `x` pixels from where they rest. Day
 * view on a phone rests one column to the left, which keeps yesterday out of
 * sight. `span` is how far a swipe can pull them: one day, or the whole week.
 */
function dayColumns(pane, slides) {
  const all = [...pane.querySelectorAll("[data-day-column]")].filter((column) => column.offsetWidth > 0);
  if (all.length === 0) return null;
  const rest = slides === "week" || window.matchMedia("(min-width: 768px)").matches ? "0%" : "-100%";
  const at = (x) => `translateX(calc(${rest} + ${x}px))`;
  const { width } = all[0].getBoundingClientRect();
  return {
    span: slides === "week" ? width * 7 : width,
    /** Where a slide that's still running has got to. */
    offset: () => all[0].getBoundingClientRect().left - all[0].parentElement.getBoundingClientRect().left
      - all[0].offsetLeft - (rest === "0%" ? 0 : -width),
    stop: () => all.forEach((column) => column.getAnimations().forEach((animation) => animation.cancel())),
    hold: (x) => all.forEach((column) => (column.style.transform = at(x))),
    slideFrom: (x) =>
      all.forEach((column) => {
        column.style.transform = "";
        slide(column, [{ transform: at(x) }, { transform: at(0) }]);
      }),
    // What's in the columns, not the columns: a see-through heading would show
    // the hours scrolled up behind it.
    fadeIn: () => all.forEach((column) => [...column.children].forEach((child) => slide(child, [{ opacity: 0.3, offset: 0 }]))),
  };
}

/**
 * Swiping left or right on a touchscreen goes to the next or previous page:
 * a month, week or day. `pageKey` names the page on screen. The page follows
 * the finger, and the next one slides in from the side it was pulled from.
 *
 * When `slides` is "day" or "week", only the day columns move and the hours
 * beside them stay put. The neighboring days are already drawn, so a day comes
 * in as one strip. A week fades in as it slides, like a month.
 */
export function SwipePager({ pageKey, onPrevious, onNext, slides, className = "min-h-0 flex-1", children }) {
  const frame = useRef(null);
  const pane = useRef(null);
  const touch = useRef(null);
  const turned = useRef(null);
  const giveUp = useRef(null);

  // Before the browser paints, so the new page never shows at rest first.
  useLayoutEffect(() => {
    const turn = turned.current;
    turned.current = null;
    clearTimeout(giveUp.current);
    if (!turn) return;
    if (slides) {
      const days = dayColumns(pane.current, slides);
      if (slides === "week") {
        days?.slideFrom(turn.direction * days.span * 0.6);
        days?.fadeIn();
      } else {
        // The columns have moved along by one, so start one back from there.
        days?.slideFrom(turn.shift + turn.direction * days.span);
      }
      return;
    }
    pane.current.getAnimations().forEach((animation) => animation.cancel());
    slide(pane.current, [
      { transform: `translateX(${turn.direction * 60}%)`, opacity: 0.3 },
      { transform: "none", opacity: 1 },
    ]);
  }, [pageKey, slides]);

  const start = (e) => {
    if (e.touches.length > 1) return settle();
    const { clientX: x, clientY: y } = e.touches[0];
    if (x < EDGE_PX || x > window.innerWidth - EDGE_PX) return;
    touch.current = { x, y, dx: 0, at: e.timeStamp, sideways: false };
  };

  // Registered by hand because React's touchmove can't call preventDefault,
  // and without it Chrome ignores a tap made just after a swipe.
  useEffect(() => {
    const element = frame.current;
    const move = (e) => {
      const current = touch.current;
      if (!current) return;
      const dx = e.touches[0].clientX - current.x;
      const dy = e.touches[0].clientY - current.y;
      if (!current.sideways) {
        if (Math.hypot(dx, dy) < LOCK_PX) return;
        if (Math.abs(dx) < Math.abs(dy) * 1.2) {
          touch.current = null; // Scrolling, not turning the page.
          return;
        }
        current.sideways = true;
        current.days = slides ? dayColumns(pane.current, slides) : null;
        current.from = current.days?.offset() ?? 0;
        current.days?.stop();
      }
      if (e.cancelable) e.preventDefault();
      current.dx = dx;
      if (current.days) {
        const { span } = current.days;
        current.shift = Math.max(-span, Math.min(span, current.from + dx));
        current.days.hold(current.shift);
      } else {
        pane.current.style.transform = `translateX(${dx}px)`;
      }
    };
    element.addEventListener("touchmove", move, { passive: false });
    return () => element.removeEventListener("touchmove", move);
  }, [slides]);

  /** Lets go of the page, which eases back unless another replaces it. */
  const settle = () => {
    const current = touch.current;
    touch.current = null;
    if (!current?.sideways) return;
    if (current.days) {
      current.days.slideFrom(current.shift);
      return;
    }
    pane.current.style.transform = "";
    slide(pane.current, [{ transform: `translateX(${current.dx}px)` }, { transform: "none" }]);
  };

  const end = (e) => {
    const current = touch.current;
    if (!current?.sideways) return settle();
    const { dx, days, shift } = current;
    const distance = Math.abs(dx);
    const speed = distance / Math.max(1, e.timeStamp - current.at);
    if (distance < TURN_PX && !(distance > FLICK_PX && speed > FLICK_SPEED)) return settle();
    // Days stay where the finger left them until the next one takes over.
    if (days && slides === "day") {
      touch.current = null;
      giveUp.current = setTimeout(() => {
        turned.current = null;
        days.slideFrom(shift);
      }, GIVE_UP_MS);
    } else {
      settle();
    }
    turned.current = { direction: dx < 0 ? 1 : -1, shift };
    if (dx < 0) onNext();
    else onPrevious();
  };

  // Listens on the frame, not the pane: while a page is still sliding in, the
  // next swipe can start on the space it hasn't reached yet.
  return (
    <div
      ref={frame}
      onTouchStart={start}
      onTouchEnd={end}
      onTouchCancel={settle}
      className={`flex flex-col overflow-hidden ${className}`}
    >
      <div ref={pane} className="flex min-h-0 flex-1 flex-col">
        {children}
      </div>
    </div>
  );
}
