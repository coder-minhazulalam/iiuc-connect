"use client";

import { useEffect, useState, type ReactNode } from "react";

import { cn } from "@/lib/ui/cn";

/**
 * Sticky navbar pill that starts transparent at full width and, once scrolling
 * begins, smoothly transitions into a narrower frosted-glass bar.
 */
export function ScrollGlassBar({ children }: { children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      className={cn(
        "@container mx-auto flex items-center gap-2 rounded-full border pr-2 pl-4 transition-[width,max-width,height,background-color,border-color,box-shadow,backdrop-filter] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] lg:pl-5",
        scrolled
          ? "h-[3.75rem] w-[96%] max-w-5xl border-white/20 bg-background/75 shadow-lift backdrop-blur-xl backdrop-saturate-150 sm:w-[92%]"
          : "h-16 w-full max-w-6xl border-transparent bg-transparent shadow-none",
      )}
    >
      {children}
    </div>
  );
}
