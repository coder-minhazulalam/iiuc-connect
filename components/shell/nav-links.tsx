"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { Icon, type IconName } from "@/components/ui/icons";
import { cn } from "@/lib/ui/cn";

type Item = { href: string; label: string; tab: string; icon: IconName; match: string[] };

const mobileItems: Item[] = [
  { href: "/Network", label: "Network", tab: "Network", icon: "users", match: ["/Network", "/directory", "/members"] },
  { href: "/CareerHub", label: "CareerHub", tab: "CareerHub", icon: "briefcase", match: ["/CareerHub", "/jobs"] },
  { href: "/campusLife", label: "CampusLife", tab: "CampusLife", icon: "shield-check", match: ["/campusLife", "/events"] },
];

const browseRoutes = [
  {
    href: "/Network",
    label: "Network",
    desc: "Verified alumni & students",
    icon: "users" as IconName,
    match: ["/Network", "/directory", "/members"],
  },
  {
    href: "/CareerHub",
    label: "CareerHub",
    desc: "Jobs & internships",
    icon: "briefcase" as IconName,
    match: ["/CareerHub", "/jobs"],
  },
  {
    href: "/campusLife",
    label: "CampusLife",
    desc: "Events, seminars & verification",
    icon: "shield-check" as IconName,
    match: ["/campusLife", "/events"],
  },
] as const;

const isActive = (pathname: string, match: readonly string[]) =>
  match.some((m) => pathname === m || pathname.startsWith(`${m}/`));

type BrowserMenuContextValue = {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
};

const BrowserMenuContext = createContext<BrowserMenuContextValue | null>(null);

/** Wraps the header so TopNav and BrowserDrawer share open state and outside-click handling. */
export function BrowserMenuProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;
  const setOpen: React.Dispatch<React.SetStateAction<boolean>> = (value) => {
    setOpenPath((prev) => {
      const next = typeof value === "function" ? value(prev === pathname) : value;
      return next ? pathname : null;
    });
  };
  const headerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [open]);

  return (
    <BrowserMenuContext.Provider value={{ open, setOpen }}>
      <div ref={headerRef} className="mx-auto flex w-full max-w-6xl flex-col">
        {children}
      </div>
    </BrowserMenuContext.Provider>
  );
}

/** Top navigation from md up: Explore (clean 2x2 glassmorphism toggle) & About. Logo goes Home. */
export function TopNav({ className }: { className?: string }) {
  const pathname = usePathname();
  const ctx = useContext(BrowserMenuContext);
  const open = ctx?.open ?? false;
  const setOpen = ctx?.setOpen;

  const isAbout = isActive(pathname, ["/about"]);
  const isBrowseActive = browseRoutes.some((r) => isActive(pathname, r.match));

  return (
    <nav aria-label="Main" className={cn("flex items-center gap-2", className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="browser-routes-menu"
        onClick={() => setOpen?.((v) => !v)}
        className={cn(
          "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors duration-150",
          open || isBrowseActive ? "bg-accent text-on-brand" : "text-muted hover:text-foreground",
        )}
      >
        <span>Explore</span>
        <Icon
          name="chevron-down"
          className={cn("size-4 transition-transform duration-300", open && "rotate-180")}
        />
      </button>

      <div className={cn("flex items-center gap-1 overflow-hidden transition-[max-width,opacity] duration-500 ease-[cubic-bezier(.16,1,.3,1)]", open ? "max-w-[32rem] opacity-100" : "pointer-events-none max-w-0 opacity-0")}>
        {browseRoutes.map((route, idx) => {
          const active = isActive(pathname, route.match);
          return (
            <Link
              key={route.href}
              href={route.href}
              tabIndex={open ? 0 : -1}
              onClick={() => setOpen?.(false)}
              style={{ transitionDelay: open ? `${idx * 45}ms` : "0ms" }}
              className={cn(
                "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold no-underline transition-all duration-500 ease-[cubic-bezier(.16,1,.3,1)]",
                open ? "translate-x-0 scale-100 opacity-100" : "-translate-x-3 scale-95 opacity-0",
                active ? "border-accent/60 bg-accent/15 text-white" : "border-white/10 text-muted hover:border-white/25 hover:bg-white/10 hover:text-white",
              )}
            >
              <Icon name={route.icon} className="size-3.5 text-accent" />
              {route.label}
            </Link>
          );
        })}
      </div>

      <Link
        href="/about"
        aria-current={isAbout ? "page" : undefined}
        className={cn(
          "inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold no-underline transition-colors duration-150",
          isAbout ? "bg-accent text-on-brand" : "text-muted hover:text-foreground",
        )}
      >
        About
      </Link>
    </nav>
  );
}

/** Responsive Explore panel: a right-side drawer on desktop and bottom sheet on mobile. */
export function BrowserDrawer() {
  return null;
}

/** Fixed bottom tab bar below md: 4 main routes (Network, Community, CareerHub, CampusLife). */
export function TabBar() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    let showTimer = 0;
    const onScroll = () => {
      setVisible(false);
      window.clearTimeout(showTimer);
      showTimer = window.setTimeout(() => setVisible(true), 120);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(showTimer);
    };
  }, []);

  return (
    <nav
      aria-label="Main"
      className={cn(
        "mobile-glass-tabbar fixed left-1/2 bottom-[max(.65rem,env(safe-area-inset-bottom))] z-30 w-[calc(100%-2rem)] max-w-[26rem] rounded-full p-1 md:hidden",
        !visible && "nav-hidden",
      )}
    >
      <ul className="mx-auto grid max-w-lg grid-cols-3 gap-1">
        {mobileItems.map((item) => {
          const active = isActive(pathname, item.match);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "mobile-glass-tabbar__link relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl text-[.6rem] font-semibold no-underline transition-all duration-300",
                  active && "is-active",
                )}
              >
                <Icon
                  name={item.icon}
                  className="mobile-glass-tabbar__icon size-4 transition-transform duration-300"
                />
                <span className="whitespace-nowrap">{item.tab}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
