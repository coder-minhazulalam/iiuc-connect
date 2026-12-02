"use client";

import { useEffect } from "react";

import { approach } from "@/lib/ui/approach";
import { isNotch, wheelPixels } from "@/lib/ui/wheel";

/** A little quicker than the scroll-driven scenes, which ease again on top of this. */
const RATE = 8;

/** Whether something between the pointer and the page would take this wheel step itself. */
function scrollsInside(start: EventTarget | null, down: boolean) {
  for (let el = start instanceof Element ? start : null; el; el = el.parentElement) {
    if (el === document.body || el === document.documentElement) return false;
    if (el.scrollHeight <= el.clientHeight + 1) continue;
    if (!/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
    if (down ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
  }
  return false;
}

/**
 * Turns each mouse-wheel step into a glide (D-049). Browsers do this themselves unless the OS has
 * animation effects off, where the page jumps about 100px at a time. Only the wheel is touched:
 * touch, trackpad streams, the keyboard, the scrollbar, zoom and scrolling boxes stay native, and
 * any of those, or the page moving by other means, ends the glide at once.
 */
export function SmoothScroll() {
  useEffect(() => {
    let frame = 0;
    let last = 0;
    let at = 0;
    let target = 0;
    let written = 0;
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const step = (now: number) => {
      if (Math.abs(window.scrollY - written) > 2) return stop();
      const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 1 / 60;
      last = now;
      at = approach(at, target, dt, RATE, 0.5);
      window.scrollTo({ top: at, behavior: "instant" });
      written = window.scrollY;
      frame = at === target ? 0 : requestAnimationFrame(step);
    };
    const wheel = (event: WheelEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.shiftKey) return stop();
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      const pixels = wheelPixels(event.deltaY, event.deltaMode, window.innerHeight);
      if (!pixels || (!frame && !isNotch(pixels))) return;
      if (getComputedStyle(document.body).overflowY === "hidden") return;
      if (scrollsInside(event.target, pixels > 0)) return stop();
      const end = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const from = frame ? target : window.scrollY;
      const next = Math.min(end, Math.max(0, from + pixels));
      if (!frame && Math.abs(next - window.scrollY) < 1) return;
      event.preventDefault();
      target = next;
      if (frame) return;
      at = written = window.scrollY;
      last = 0;
      frame = requestAnimationFrame(step);
    };
    window.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("pointerdown", stop, { passive: true });
    window.addEventListener("keydown", stop);
    return () => {
      stop();
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("pointerdown", stop);
      window.removeEventListener("keydown", stop);
    };
  }, []);
  return null;
}
