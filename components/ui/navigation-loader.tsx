"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { PageLoader } from "@/components/ui/page-loader";

const MIN_LOADER_MS = 1800;

/** Shows the centered animated logo on internal link clicks for at least MIN_LOADER_MS so the full animation plays. */
export function NavigationLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigating, setNavigating] = useState(false);
  const startedAtRef = useRef<number>(0);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!navigating) return;
    const elapsed = Date.now() - startedAtRef.current;
    const remaining = Math.max(0, MIN_LOADER_MS - elapsed);

    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      setNavigating(false);
    }, remaining);

    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [pathname, searchParams, navigating]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const anchor = (e.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("http") || anchor.target === "_blank") {
        return;
      }
      const targetUrl = new URL(anchor.href, window.location.href);
      if (
        targetUrl.origin === window.location.origin &&
        (targetUrl.pathname !== window.location.pathname || targetUrl.search !== window.location.search)
      ) {
        if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
        startedAtRef.current = Date.now();
        setNavigating(true);
      }
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  if (!navigating) return null;
  return <PageLoader />;
}
