"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { BrandLogo } from "@/components/ui/brand-logo";

/**
 * Top bar of the public landing page. Shapeless over the top of the hero; on scroll it gathers into
 * a rounded glass bar (`.glass-nav`, driven by --glass from 0 to 1). It offers only "Sign in": the
 * page's one "Create an account" is in the hero.
 */
export function SiteHeader() {
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frameId = 0;
    let shown: number | null = null;
    const step = () => {
      const goal = Math.min(1, window.scrollY / 340);
      shown = shown === null ? goal : shown + (goal - shown) * 0.12;
      if (Math.abs(goal - shown) < 0.002) shown = goal;
      bar.current?.style.setProperty("--glass", shown.toFixed(3));
      frameId = shown === goal ? 0 : requestAnimationFrame(step);
    };
    const wake = () => {
      if (!frameId) frameId = requestAnimationFrame(step);
    };
    wake();
    window.addEventListener("scroll", wake, { passive: true });
    return () => {
      window.removeEventListener("scroll", wake);
      cancelAnimationFrame(frameId);
    };
  }, []);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30">
      <div
        ref={bar}
        className="glass-nav pointer-events-auto mx-auto flex items-center justify-between gap-4 [&_:focus-visible]:outline-white"
      >
        <Link
          href="/"
          aria-label="IIUC Connect"
          className="flex min-h-11 items-center no-underline hover:no-underline"
        >
          <BrandLogo className="h-11 w-auto sm:h-12" />
        </Link>
        <nav aria-label="Main" className="flex items-center">
          <Link
            href="/sign-up"
            className="group inline-flex min-h-11 items-center gap-2.5 rounded-full border border-white/30 bg-white/10 px-6 text-sm font-semibold tracking-wide text-white no-underline shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_8px_24px_rgba(0,0,0,0.25)] backdrop-blur-xl backdrop-saturate-150 transition-all duration-300 hover:scale-[1.03] hover:border-leaf/60 hover:bg-white/20 hover:no-underline"
          >
            <span>Member Portal</span>
            <span
              aria-hidden="true"
              className="inline-block animate-pulse text-leaf-light transition-transform duration-300 group-hover:translate-x-1"
            >
              →
            </span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
