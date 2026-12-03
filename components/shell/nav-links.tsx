"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { Icon, type IconName } from "@/components/ui/icons";
import { RippleButton } from "@/components/ui/ripple-button";
import { cn } from "@/lib/ui/cn";

type Item = { href: string; label: string; tab: string; icon: IconName; match: string[] };

const items: Item[] = [
  { href: "/dashboard", label: "Home", tab: "Home", icon: "home", match: ["/dashboard"] },
  { href: "/Network", label: "Network", tab: "Network", icon: "users", match: ["/Network", "/directory", "/members"] },
  { href: "/Community", label: "Community", tab: "Community", icon: "calendar", match: ["/Community", "/sessions"] },
  { href: "/CareerHub", label: "CareerHub", tab: "CareerHub", icon: "briefcase", match: ["/CareerHub", "/jobs"] },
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
    href: "/Community",
    label: "Community",
    desc: "Mentorship & 1:1 sessions",
    icon: "calendar" as IconName,
    match: ["/Community", "/sessions"],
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
    desc: "IIUC verification & ID",
    icon: "shield-check" as IconName,
    match: ["/campusLife", "/verify"],
  },
] as const;

const profile: Item = { href: "/profile", label: "Profile", tab: "Profile", icon: "user", match: ["/profile"] };

const isActive = (pathname: string, match: readonly string[]) =>
  match.some((m) => pathname === m || pathname.startsWith(`${m}/`));

type BrowserMenuContextValue = {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  mobileOpen: boolean;
  setMobileOpen: React.Dispatch<React.SetStateAction<boolean>>;
};

const BrowserMenuContext = createContext<BrowserMenuContextValue | null>(null);

/** Wraps the header so TopNav, BrowserDrawer, and MobileMenu share state and outside-click handling. */
export function BrowserMenuProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const headerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open && !mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setMobileOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [open, mobileOpen]);

  return (
    <BrowserMenuContext.Provider value={{ open, setOpen, mobileOpen, setMobileOpen }}>
      <div ref={headerRef} className="mx-auto flex w-full max-w-[63rem] flex-col">
        {children}
      </div>
    </BrowserMenuContext.Provider>
  );
}

/** Top navigation from md up: Home, Browser (animated glassmorphism 4-route toggle), About. */
export function TopNav({ className }: { className?: string }) {
  const pathname = usePathname();
  const ctx = useContext(BrowserMenuContext);
  const open = ctx?.open ?? false;
  const setOpen = ctx?.setOpen;

  const isHome = isActive(pathname, ["/dashboard"]);
  const isAbout = isActive(pathname, ["/about"]);
  const isBrowseActive = browseRoutes.some((r) => isActive(pathname, r.match));

  return (
    <nav aria-label="Main" className={cn("flex items-center gap-2", className)}>
      <Link
        href="/dashboard"
        aria-current={isHome ? "page" : undefined}
        className={cn(
          "inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold no-underline transition-colors duration-150",
          isHome ? "bg-accent text-on-brand" : "text-muted hover:text-foreground",
        )}
      >
        Home
      </Link>

      <RippleButton
        rippleColor="#ADD8E6"
        aria-expanded={open}
        aria-controls="browser-routes-menu"
        onClick={() => setOpen?.((v) => !v)}
        className={cn(
          "h-10 border border-white/25 bg-linear-to-r from-emerald-500/25 via-cyan-500/25 to-violet-500/25 px-4 text-sm font-semibold text-white shadow-sm backdrop-blur-md hover:border-white/45 hover:from-emerald-400/35 hover:via-cyan-400/35 hover:to-violet-400/35",
          (open || isBrowseActive) && "ring-2 ring-accent/60",
        )}
      >
        <span>Browser</span>
        <Icon
          name="chevron-down"
          className={cn("size-4 transition-transform duration-300", open && "rotate-180")}
        />
      </RippleButton>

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

/** Push-down animated single-line 4-route glassmorphism drawer inside the header (no banner overlap). */
export function BrowserDrawer() {
  const pathname = usePathname();
  const ctx = useContext(BrowserMenuContext);
  const open = ctx?.open ?? false;
  const setOpen = ctx?.setOpen;

  return (
    <div
      id="browser-routes-menu"
      aria-hidden={!open}
      className={cn(
        "grid transition-[grid-template-rows,opacity,margin] duration-300 ease-out",
        open ? "mt-3 grid-rows-[1fr] opacity-100" : "mt-0 grid-rows-[0fr] opacity-0 pointer-events-none",
      )}
    >
      <div className="overflow-hidden">
        <div className="rounded-3xl border border-white/20 bg-forest-deep/80 p-3 shadow-lift backdrop-blur-2xl backdrop-saturate-150">
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-3">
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
                    "group flex flex-col gap-1.5 rounded-2xl border p-4 no-underline transition-all duration-300",
                    open ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0",
                    active
                      ? "border-accent/60 bg-accent/15 text-white"
                      : "border-white/10 bg-white/5 text-white hover:border-white/25 hover:bg-white/10",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span className="flex size-8 items-center justify-center rounded-xl bg-accent/20 text-accent transition-transform duration-200 group-hover:scale-110">
                      <Icon name={route.icon} className="size-4" />
                    </span>
                    <span className="text-sm font-bold tracking-tight">{route.label}</span>
                  </div>
                  <p className="text-xs text-muted">{route.desc}</p>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Animated hamburger/close toggle button for mobile (< md). */
export function MobileMenuToggle() {
  const ctx = useContext(BrowserMenuContext);
  const mobileOpen = ctx?.mobileOpen ?? false;
  const setMobileOpen = ctx?.setMobileOpen;

  return (
    <button
      type="button"
      aria-expanded={mobileOpen}
      aria-controls="mobile-nav-drawer"
      aria-label={mobileOpen ? "Close menu" : "Open menu"}
      onClick={() => setMobileOpen?.((v) => !v)}
      className="relative flex size-11 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/5 text-white transition-colors duration-200 hover:bg-white/10 md:hidden"
    >
      <span className="flex w-5 flex-col items-center justify-center gap-1.5">
        <span
          className={cn(
            "h-0.5 w-5 rounded-full bg-current transition-all duration-300",
            mobileOpen && "translate-y-2 rotate-45",
          )}
        />
        <span
          className={cn(
            "h-0.5 w-5 rounded-full bg-current transition-all duration-300",
            mobileOpen && "scale-x-0 opacity-0",
          )}
        />
        <span
          className={cn(
            "h-0.5 w-5 rounded-full bg-current transition-all duration-300",
            mobileOpen && "-translate-y-2 -rotate-45",
          )}
        />
      </span>
    </button>
  );
}

/** Animated push-down mobile drawer: 1. Role Badge, 2. Nav items (Home, Browser + 4 routes, About), 3. Sign out. */
export function MobileDrawer({
  roleBadge,
  signOutButton,
}: {
  roleBadge: ReactNode;
  signOutButton: ReactNode;
}) {
  const pathname = usePathname();
  const ctx = useContext(BrowserMenuContext);
  const mobileOpen = ctx?.mobileOpen ?? false;
  const setMobileOpen = ctx?.setMobileOpen;
  const [browseOpen, setBrowseOpen] = useState(false);

  const isHome = isActive(pathname, ["/dashboard"]);
  const isAbout = isActive(pathname, ["/about"]);

  return (
    <div
      id="mobile-nav-drawer"
      aria-hidden={!mobileOpen}
      className={cn(
        "grid transition-[grid-template-rows,opacity,margin] duration-300 ease-out md:hidden",
        mobileOpen ? "mt-2.5 grid-rows-[1fr] opacity-100" : "pointer-events-none mt-0 grid-rows-[0fr] opacity-0",
      )}
    >
      <div className="overflow-hidden">
        <div className="flex flex-col gap-3 rounded-3xl border border-white/20 bg-forest-deep/90 p-4 shadow-lift backdrop-blur-2xl backdrop-saturate-150">
          {/* 1. Role Badge first */}
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <span className="text-xs font-medium text-muted">Account</span>
            {roleBadge}
          </div>

          {/* 2. Nav items */}
          <nav aria-label="Mobile" className="flex flex-col gap-1.5">
            <Link
              href="/dashboard"
              onClick={() => setMobileOpen?.(false)}
              className={cn(
                "flex h-11 items-center rounded-2xl px-4 text-sm font-semibold no-underline transition-colors",
                isHome ? "bg-accent text-on-brand" : "text-white hover:bg-white/10",
              )}
            >
              Home
            </Link>

            <RippleButton
              rippleColor="#ADD8E6"
              aria-expanded={browseOpen}
              onClick={() => setBrowseOpen((v) => !v)}
              className="h-11 w-full justify-between rounded-2xl border border-white/20 bg-linear-to-r from-emerald-500/25 via-cyan-500/25 to-violet-500/25 px-4 text-sm font-semibold text-white"
            >
              <span>Browser</span>
              <Icon
                name="chevron-down"
                className={cn("size-4 transition-transform duration-300", browseOpen && "rotate-180")}
              />
            </RippleButton>

            <div
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
                browseOpen ? "grid-rows-[1fr] opacity-100" : "pointer-events-none grid-rows-[0fr] opacity-0",
              )}
            >
              <div className="overflow-hidden">
                <div className="grid grid-cols-2 gap-2 pt-1.5">
                  {browseRoutes.map((route) => {
                    const active = isActive(pathname, route.match);
                    return (
                      <Link
                        key={route.href}
                        href={route.href}
                        onClick={() => setMobileOpen?.(false)}
                        className={cn(
                          "flex items-center gap-2 rounded-xl border p-2.5 text-xs font-bold no-underline transition-colors",
                          active
                            ? "border-accent/60 bg-accent/15 text-white"
                            : "border-white/10 bg-white/5 text-white hover:bg-white/10",
                        )}
                      >
                        <Icon name={route.icon} className="size-4 text-accent" />
                        <span>{route.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>

            <Link
              href="/about"
              onClick={() => setMobileOpen?.(false)}
              className={cn(
                "flex h-11 items-center rounded-2xl px-4 text-sm font-semibold no-underline transition-colors",
                isAbout ? "bg-accent text-on-brand" : "text-white hover:bg-white/10",
              )}
            >
              About
            </Link>
          </nav>

          {/* 3. Sign out last */}
          <div className="border-t border-white/10 pt-3">{signOutButton}</div>
        </div>
      </div>
    </div>
  );
}

/** Fixed bottom tab bar below md: five places, thumb height, labelled. */
export function TabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {[...items, profile].map((item) => {
          const active = isActive(pathname, item.match);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold no-underline transition-colors duration-150",
                  active ? "text-brand" : "text-muted",
                )}
              >
                <Icon name={item.icon} className={cn("size-6", active && "stroke-[2.25]")} />
                {item.tab}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
