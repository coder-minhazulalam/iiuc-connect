"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { Icon, type IconName } from "@/components/ui/icons";
import { cn } from "@/lib/ui/cn";

type Item = { href: string; label: string; tab: string; icon: IconName; match: string[] };

const items: Item[] = [
  { href: "/dashboard", label: "Home", tab: "Home", icon: "home", match: ["/dashboard"] },
  { href: "/directory", label: "Network", tab: "Network", icon: "users", match: ["/directory", "/members"] },
  { href: "/sessions", label: "Mentoring", tab: "Mentoring", icon: "calendar", match: ["/sessions"] },
  { href: "/events", label: "Events", tab: "Events", icon: "calendar", match: ["/events"] },
  { href: "/jobs", label: "Jobs", tab: "Jobs", icon: "briefcase", match: ["/jobs"] },
];

const profile: Item = { href: "/profile", label: "Profile", tab: "Profile", icon: "user", match: ["/profile", "/verify"] };

const isActive = (pathname: string, item: Item) =>
  item.match.some((m) => pathname === m || pathname.startsWith(`${m}/`));

/** Everything the site offers, shown by the Explore button. Phones have the tab bar instead. */
const explore: { href: string; label: string; icon: IconName; text: string; match: string[] }[] = [
  { href: "/directory", label: "Network", icon: "users", text: "Find verified students and graduates", match: ["/directory", "/members"] },
  { href: "/sessions", label: "Mentoring", icon: "clock", text: "Book or offer short sessions", match: ["/sessions"] },
  { href: "/events", label: "Events", icon: "calendar", text: "Workshops and meetings for your batch", match: ["/events"] },
  { href: "/jobs", label: "Jobs", icon: "briefcase", text: "Jobs posted by graduates", match: ["/jobs"] },
  { href: "/notifications", label: "Notifications", icon: "bell", text: "What happened to your requests", match: ["/notifications"] },
  { href: "/profile", label: "Profile", icon: "user", text: "Your details, groups and privacy", match: ["/profile"] },
  { href: "/verify", label: "Verification", icon: "check", text: "Send proof of your IIUC affiliation", match: ["/verify"] },
];

const linkClass = (active: boolean) =>
  cn(
    "inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold no-underline transition-colors duration-200 lg:px-4",
    active
      ? "bg-accent text-on-brand group-data-[ready=true]/nav:bg-transparent"
      : "text-foreground hover:bg-white/10",
  );

/**
 * Top navigation from md up: Home, an Explore button that opens every feature, and the essentials
 * (About, Help). Only one of this and TabBar is ever visible.
 */
export function TopNav({ className }: { className?: string }) {
  const pathname = usePathname();
  const nav = useRef<HTMLElement>(null);
  const menu = useRef<HTMLLIElement>(null);
  // Remembers the page the menu was opened on, so moving to another page closes it.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const exploreActive = explore.some((item) => item.match.some((m) => pathname === m || pathname.startsWith(`${m}/`)));
  const homeActive = pathname === "/dashboard" || pathname.startsWith("/dashboard/");

  // The pill under the active link slides to the new link instead of the highlight jumping.
  // Position is written straight to CSS variables (no React state); the first placement skips the
  // transition so the pill does not fly in from the left on load. Until it is placed, the active
  // link keeps its own background (see data-ready below), so nothing is ever unmarked.
  useLayoutEffect(() => {
    const el = nav.current;
    if (!el) return;
    const place = (first: boolean) => {
      const link = el.querySelector<HTMLElement>('[data-current="true"]');
      const pill = el.querySelector<HTMLElement>(".nav-pill");
      if (!link || !pill) {
        el.dataset.ready = "false";
        return;
      }
      const box = el.getBoundingClientRect();
      const at = link.getBoundingClientRect();
      if (first) pill.style.transition = "none";
      el.style.setProperty("--pill-x", `${at.left - box.left}px`);
      el.style.setProperty("--pill-w", `${at.width}px`);
      el.dataset.ready = "true";
      if (first) {
        void pill.offsetWidth;
        pill.style.transition = "";
      }
    };
    place(el.dataset.ready !== "true");
    const onResize = () => place(true);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) setOpenAt(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpenAt(null);
      menu.current?.querySelector<HTMLElement>("button")?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <nav ref={nav} aria-label="Main" className={cn("group/nav relative", className)}>
      <span aria-hidden="true" className="nav-pill" />
      <ul className="relative flex items-center gap-1">
        <li>
          <Link
            href="/dashboard"
            aria-current={homeActive ? "page" : undefined}
            data-current={homeActive ? "true" : undefined}
            className={linkClass(homeActive)}
          >
            Home
          </Link>
        </li>
        <li ref={menu} className="relative">
          <button
            type="button"
            aria-expanded={open}
            aria-controls="explore-menu"
            data-current={exploreActive ? "true" : undefined}
            onClick={() => setOpenAt(open ? null : pathname)}
            className={linkClass(exploreActive)}
          >
            Explore
            <Icon name="chevron-down" className={cn("size-4 transition-transform duration-200", open && "rotate-180")} />
          </button>
          {open ? (
            <ul
              id="explore-menu"
              className="absolute top-full left-0 z-40 mt-3 grid w-[min(24rem,calc(100vw-2rem))] gap-1 rounded-2xl border border-white/20 bg-surface p-2 shadow-lift"
            >
              {explore.map((item) => {
                const active = item.match.some((m) => pathname === m || pathname.startsWith(`${m}/`));
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-start gap-3 rounded-xl p-3 no-underline hover:bg-white/10",
                        active && "bg-white/10 ring-1 ring-brand ring-inset",
                      )}
                    >
                      <Icon name={item.icon} className="mt-0.5 size-5 shrink-0 text-brand" />
                      <span className="flex flex-col">
                        <span className="font-semibold text-foreground">{item.label}</span>
                        <span className="text-sm text-muted">{item.text}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </li>
        {[
          { href: "/about", label: "About" },
          { href: "/help", label: "Help" },
        ].map((item) => (
          <li key={item.href}>
            <Link href={item.href} className={linkClass(false)}>
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** An icon in the header that shows when its own page is the one open: a ring, not colour alone. */
export function IconLink({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  const current = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={cn(className, current && "bg-white/15 ring-2 ring-brand ring-inset")}
    >
      {children}
    </Link>
  );
}

/** Fixed bottom tab bar below md: five places, thumb height, labelled. Phones reach Events from Home. */
export function TabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="@container fixed inset-x-0 bottom-0 z-30 border-t border-white/15 bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      {/* With large text the five labels cannot share a row: two rows, words without icons. */}
      <ul className="mx-auto grid max-w-lg grid-cols-5 @max-[19rem]:grid-cols-3">
        {[...items.filter((item) => item.href !== "/events"), profile].map((item) => {
          const active = isActive(pathname, item);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-16 @max-[19rem]:min-h-14 flex-col items-center justify-center gap-1 text-xs font-semibold no-underline transition-colors duration-200 after:absolute after:top-0 after:left-1/2 after:h-0.5 after:w-9 after:-translate-x-1/2 after:rounded-full after:bg-brand after:transition-transform after:duration-300 after:[transition-timing-function:var(--ease-out)]",
                  active ? "text-brand after:scale-x-100" : "text-muted after:scale-x-0",
                )}
              >
                <Icon
                  name={item.icon}
                  className={cn(
                    "size-6 transition-transform duration-300 [transition-timing-function:var(--ease-out)] @max-[19rem]:hidden",
                    active && "-translate-y-0.5 scale-110 stroke-[2.25]",
                  )}
                />
                {item.tab}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
