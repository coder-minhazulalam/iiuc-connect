import Image from "next/image";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { signOut } from "@/app/(auth)/actions";
import { UnreadCount } from "@/app/(app)/unread-count";
import { Ambient } from "@/components/motion/ambient";
import { Icon } from "@/components/ui/icons";

import { IconLink, TabBar, TopNav } from "./nav-links";
import { SkipLink } from "./skip-link";

const iconLink =
  "relative inline-flex size-11 items-center justify-center rounded-full text-foreground no-underline transition-colors duration-300 hover:bg-white/10";

/**
 * The frame of every signed-in page: sticky top bar, bottom tab bar on phones, one wide
 * content column. Pages still check the session themselves; nothing here reads member data
 * except the unread count, which sits in its own Suspense boundary.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell page-glow relative isolate flex min-h-full flex-1 flex-col overflow-x-clip bg-background">
      <Ambient />
      <SkipLink />

      <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6">
        <div className="@container mx-auto flex h-16 w-full max-w-[63rem] items-center gap-2 rounded-full border border-white/20 bg-background/75 pr-2 pl-4 shadow-lift backdrop-blur-xl backdrop-saturate-150 lg:pl-5">
          <Link href="/dashboard" className="wordmark flex min-h-11 items-center gap-2.5">
            <Image src="/brand/iiuc-crest.webp" alt="" width={32} height={34} priority className="h-8 w-auto" />
            {/* With large text on a phone the name gives way to the buttons; the crest stays. */}
            <span className="md:max-lg:sr-only @max-[15rem]:sr-only">IIUC Connect</span>
          </Link>
          {/* usePathname() is request-time data, so the active highlight streams in. */}
          <Suspense fallback={<div className="ml-2 hidden h-11 md:block lg:ml-6" />}>
            <TopNav className="ml-2 hidden md:block lg:ml-6" />
          </Suspense>

          <div className="ml-auto flex items-center gap-1">
            {/* Which page is open is request-time data, like the highlight in the top navigation. */}
            {/* Until then the same links stand there unmarked, so the header never waits to be usable. */}
            <Suspense
              fallback={
                <Link href="/notifications" className={`${iconLink} bell`}>
                  <Icon name="bell" className="size-6" />
                  <span className="sr-only">Notifications</span>
                </Link>
              }
            >
              <IconLink href="/notifications" className={`${iconLink} bell`}>
                <Icon name="bell" className="size-6" />
                <span className="sr-only">Notifications</span>
                <Suspense fallback={null}>
                  <UnreadCount />
                </Suspense>
              </IconLink>
            </Suspense>
            <Suspense
              fallback={
                <Link href="/profile" className={`${iconLink} max-md:hidden`}>
                  <Icon name="user" className="size-6" />
                  <span className="sr-only">Profile</span>
                </Link>
              }
            >
              <IconLink href="/profile" className={`${iconLink} max-md:hidden`}>
                <Icon name="user" className="size-6" />
                <span className="sr-only">Profile</span>
              </IconLink>
            </Suspense>
            <form action={signOut}>
              <button type="submit" className="button button-quiet min-h-11 px-3 text-sm md:px-4">
                <Icon name="logout" />
                <span className="sr-only md:not-sr-only">Sign out</span>
              </button>
            </form>
          </div>
        </div>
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
