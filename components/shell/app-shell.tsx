import { BrandLogo } from "@/components/ui/brand-logo";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { signOut } from "@/app/(auth)/actions";
import { RoleBadge } from "@/app/(app)/role-badge";
import { UnreadCount } from "@/app/(app)/unread-count";
import { Ambient } from "@/components/motion/ambient";
import { Icon } from "@/components/ui/icons";

import { BrowserDrawer, BrowserMenuProvider, MobileDrawer, MobileMenuToggle, TabBar, TopNav } from "./nav-links";

const iconLink =
  "relative inline-flex size-11 items-center justify-center rounded-full text-foreground no-underline transition-colors duration-300 hover:bg-white/10";

/**
 * The frame of every signed-in page: sticky top bar, bottom tab bar on phones, one wide
 * content column. Pages still check the session themselves; nothing here reads member data
 * except the unread count, which sits in its own Suspense boundary.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="page-glow relative isolate flex min-h-full flex-1 flex-col overflow-x-clip bg-background">
      <Ambient />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-surface-2 focus:px-5 focus:py-3 focus:font-semibold focus:text-foreground focus:shadow-lift"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6">
        <BrowserMenuProvider>
          <div className="flex h-16 w-full items-center gap-2 rounded-full border border-white/20 bg-background/75 pr-2 pl-4 shadow-lift backdrop-blur-xl backdrop-saturate-150 lg:pl-5">
            <Link href="/dashboard" aria-label="IIUC Connect" className="wordmark flex items-center">
              <BrandLogo className="h-12 w-auto" />
            </Link>
            {/* usePathname() is request-time data, so the active highlight streams in. */}
            <Suspense fallback={<div className="mx-auto hidden h-11 md:block" />}>
              <TopNav className="mx-auto hidden md:flex" />
            </Suspense>

            <div className="ml-auto flex items-center gap-1 md:ml-0">
              <Link href="/notifications" className={`${iconLink} bell`}>
                <Icon name="bell" className="size-6" />
                <span className="sr-only">Notifications</span>
                <Suspense fallback={null}>
                  <UnreadCount />
                </Suspense>
              </Link>
              <Link href="/Community" className={iconLink}>
                <Icon name="message" className="size-6" />
                <span className="sr-only">Messages</span>
              </Link>
              <div className="hidden items-center gap-1.5 md:flex">
                <Link href="/profile" title="My Profile" className={iconLink}>
                  <Icon name="user" className="size-6" />
                  <span className="sr-only">My Profile</span>
                </Link>
                <form action={signOut}>
                  <button
                    type="submit"
                    title="Sign out"
                    className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-white/35 bg-linear-to-br from-white/25 via-white/10 to-white/5 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.4),0_4px_14px_rgba(0,0,0,0.35)] backdrop-blur-xl transition-all duration-200 hover:border-danger/60 hover:from-danger/30 hover:via-danger/15 hover:to-danger/5 hover:text-danger"
                  >
                    <Icon name="logout" className="size-5" />
                    <span className="sr-only">Sign out</span>
                  </button>
                </form>
              </div>
              <MobileMenuToggle />
            </div>
          </div>
          <MobileDrawer
            roleBadge={
              <Suspense fallback={null}>
                <RoleBadge />
              </Suspense>
            }
            signOutButton={
              <form action={signOut} className="w-full">
                <button type="submit" className="button button-quiet min-h-11 w-full justify-center text-sm">
                  <Icon name="logout" />
                  <span>Sign out</span>
                </button>
              </form>
            }
          />
          <Suspense fallback={null}>
            <BrowserDrawer />
          </Suspense>
        </BrowserMenuProvider>
      </header>

      <main
        id="main"
        className="mx-auto flex w-full max-w-[63rem] flex-1 flex-col gap-8 px-4 py-6 pb-28 sm:px-6 sm:py-10 md:pb-12 lg:px-0"
      >
        {children}
      </main>

      <Suspense fallback={<div className="fixed inset-x-0 bottom-0 z-30 h-16 border-t border-border bg-surface md:hidden" />}>
        <TabBar />
      </Suspense>
    </div>
  );
}
