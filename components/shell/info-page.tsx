import type { ReactNode } from "react";

import { Ambient } from "@/components/motion/ambient";
import { RisingWords, RouteMark } from "@/components/ui/rising";

import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

/**
 * Frame for the public reading pages (about, help, privacy, not found). Same glass bar and footer
 * as the landing page; the content sits in a wide column so each page can lay itself out.
 */
export function InfoPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="relative isolate flex flex-1 flex-col bg-background">
      <Ambient />
      <SiteHeader />
      <main id="main" className="page-glow flex-1 overflow-x-clip">
        <div className="mx-auto w-full max-w-6xl px-4 pt-32 pb-20 sm:px-6 sm:pt-40 sm:pb-28">
          <header className="page-enter max-w-3xl">
            <h1 className="text-4xl leading-[1.05] font-extrabold text-ink sm:text-6xl">
              <RisingWords text={title} />
            </h1>
            <RouteMark className="mt-4" />
            {intro ? <p className="mt-5 max-w-2xl text-lg text-muted sm:text-xl">{intro}</p> : null}
          </header>
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
