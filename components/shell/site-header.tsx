"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { BrandLogo } from "@/components/ui/brand-logo";
import { Icon } from "@/components/ui/icons";

/**
 * Top bar of the public landing page. Shapeless over the top of the hero; on scroll it gathers into
 * a rounded glass bar (`.glass-nav`, driven by --glass from 0 to 1).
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
          className="flex items-center no-underline hover:no-underline"
        >
          <BrandLogo className="h-12 w-auto sm:h-14" />
        </Link>
        <nav aria-label="Main" className="flex items-center">
          <Link
            href="/sign-up"
            className="inline-flex min-h-11 items-center rounded-full border border-leaf/40 bg-forest/75 px-4 text-sm font-semibold text-white no-underline backdrop-blur-md transition-colors hover:border-leaf-light hover:bg-forest hover:no-underline md:hidden"
          >
            Sign up
          </Link>
          <Link
            href="/sign-in"
            className="group relative hidden min-h-11 items-center gap-2 overflow-hidden rounded-full border border-leaf/40 bg-forest/75 px-5 text-sm font-semibold text-white no-underline shadow-[0_0_20px_rgba(34,197,94,0.18)] backdrop-blur-md transition-all duration-300 hover:border-leaf-light hover:bg-forest hover:shadow-[0_0_26px_rgba(74,222,128,0.35)] hover:no-underline md:inline-flex"
          >
            <span aria-hidden="true" className="size-2 rounded-full bg-leaf animate-pulse" />
            <span>Join the Community</span>
            <Icon
              name="arrow-right"
              className="size-4 text-leaf-light transition-transform duration-200 group-hover:translate-x-1"
            />
          </Link>
        </nav>
      </div>
    </header>
  );
}
