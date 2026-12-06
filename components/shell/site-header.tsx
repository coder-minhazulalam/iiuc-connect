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
        <nav aria-label="Main" className="flex items-center gap-2.5 sm:gap-3">
          <Link
            href="/sign-in"
            className="inline-flex min-h-11 items-center rounded-full border border-white/60 px-5 font-semibold text-white no-underline hover:bg-white/15 hover:no-underline"
          >
            Sign in
          </Link>
          <Link
            href="/sign-up"
            className="inline-flex min-h-11 items-center rounded-full bg-white px-5 font-semibold text-forest no-underline transition-opacity hover:opacity-90 hover:no-underline"
          >
            Join the Community
          </Link>
        </nav>
      </div>
    </header>
  );
}
