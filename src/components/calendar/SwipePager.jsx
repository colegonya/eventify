"use client";

import { useEffect, useRef } from "react";

// A finger has to travel this far before it counts as sideways or not.
const LOCK_PX = 10;
// Far enough, or a quick enough flick, to turn the page on letting go.
const TURN_PX = 70;
const FLICK_PX = 25;
const FLICK_SPEED = 0.4; // px per ms
// A swipe from the very edge is the browser's own Back or Forward.
const EDGE_PX = 20;

const slide = (element, keyframes) => {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element.animate(keyframes, { duration: still ? 0 : 220, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
};

/**
 * Swiping left or right on a touchscreen goes to the next or previous page:
 * a month, week or day. `pageKey` names the page on screen. The page follows
 * the finger, and the next one slides in from the side it was pulled from.
 */
export function SwipePager({ pageKey, onPrevious, onNext, className = "min-h-0 flex-1", children }) {
  const frame = useRef(null);
  const pane = useRef(null);
  const touch = useRef(null);
  const turned = useRef(0);

  useEffect(() => {
    const direction = turned.current;
    turned.current = 0;
    if (!direction) return;
    pane.current.getAnimations().forEach((animation) => animation.cancel());
    slide(pane.current, [
      { transform: `translateX(${direction * 60}%)`, opacity: 0.3 },
      { transform: "none", opacity: 1 },
    ]);
  }, [pageKey]);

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
      }
      if (e.cancelable) e.preventDefault();
      current.dx = dx;
      pane.current.style.transform = `translateX(${dx}px)`;
    };
    element.addEventListener("touchmove", move, { passive: false });
    return () => element.removeEventListener("touchmove", move);
  }, []);

  /** Lets go of the page, which eases back unless another replaces it. */
  const settle = () => {
    const current = touch.current;
    touch.current = null;
    if (!current?.sideways) return;
    pane.current.style.transform = "";
    slide(pane.current, [{ transform: `translateX(${current.dx}px)` }, { transform: "none" }]);
  };

  const end = (e) => {
    const current = touch.current;
    settle();
    if (!current?.sideways) return;
    const { dx } = current;
    const distance = Math.abs(dx);
    const speed = distance / Math.max(1, e.timeStamp - current.at);
    if (distance < TURN_PX && !(distance > FLICK_PX && speed > FLICK_SPEED)) return;
    turned.current = dx < 0 ? 1 : -1;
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
