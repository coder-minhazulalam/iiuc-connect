import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { UnreadCount } from "@/app/(app)/unread-count";
import { Ambient } from "@/components/motion/ambient";
import { BrandLogo } from "@/components/ui/brand-logo";
import { Icon } from "@/components/ui/icons";

import { BrowserDrawer, BrowserMenuProvider, TabBar, TopNav } from "./nav-links";
import { PushNotifierLoader } from "./push-notifier-loader";

const iconLink =
  "relative inline-flex size-11 items-center justify-center rounded-full text-foreground no-underline transition-colors duration-300 hover:bg-white/10";

/**
 * The frame of every signed-in page: sticky top bar, bottom tab bar on phones, one wide
 * content column.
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
          <div className="@container flex h-16 w-full items-center gap-2 rounded-full border border-white/20 bg-background/75 pr-2 pl-4 shadow-lift backdrop-blur-xl backdrop-saturate-150 lg:pl-5">
            <Link href="/dashboard" aria-label="IIUC Connect" className="wordmark flex items-center">
              <BrandLogo className="h-11 w-auto sm:h-12" />
            </Link>
            {/* Desktop/tablet centered nav: Explore & About (logo goes Home). */}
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
              <Link href="/messages" title="Messages" className={iconLink}>
                <Icon name="message" className="size-6" />
                <span className="sr-only">Messages</span>
              </Link>
              <Link href="/profile" title="My Profile" className={iconLink}>
                <Icon name="user" className="size-6" />
                <span className="sr-only">My Profile</span>
              </Link>
            </div>
          </div>
          <Suspense fallback={null}>
            <BrowserDrawer />
          </Suspense>
        </BrowserMenuProvider>
      </header>

      <main
        id="main"
        className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-4 py-6 pb-28 sm:px-6 sm:py-10 md:pb-12 lg:px-6"
      >
        {children}
      </main>

      <Suspense fallback={null}>
        <TabBar />
      </Suspense>
      <Suspense fallback={null}>
        <PushNotifierLoader />
      </Suspense>
    </div>
  );
}
