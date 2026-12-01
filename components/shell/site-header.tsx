"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";

const links = [
  { href: "/directory", label: "Directory" },
  { href: "/sessions", label: "Sessions" },
  { href: "/jobs", label: "Jobs" },
] as const;

/**
 * Top bar of the public landing page. Shapeless over the top of the hero; on scroll it gathers into
 * a rounded glass bar (`.glass-nav`, driven by --glass from 0 to 1). It offers only "Sign in": the
 * page's one "Create an account" is in the hero.
 */
export function SiteHeader() {
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frameId = 0;
    let shown: number | null = null;
    const step = () => {
      const goal = Math.min(1, window.scrollY / 340);
      shown = shown === null || reduced.matches ? goal : shown + (goal - shown) * 0.12;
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
          className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-white no-underline hover:no-underline"
        >
          <Image src="/brand/iiuc-crest.webp" alt="" width={36} height={38} priority className="h-9 w-auto" />
          IIUC Connect
        </Link>
        <nav aria-label="Main" className="flex items-center gap-8">
          {links.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="hidden min-h-11 items-center text-sm font-semibold text-white no-underline hover:underline md:inline-flex"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/sign-in"
            className="inline-flex min-h-11 items-center rounded-full border border-white/60 px-5 font-semibold text-white no-underline hover:bg-white/15 hover:no-underline"
          >
            Sign in
          </Link>
        </nav>
      </div>
    </header>
  );
}
