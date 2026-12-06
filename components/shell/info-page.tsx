import type { ReactNode } from "react";

import { Ambient } from "@/components/motion/ambient";
import { Motif, type MotifName } from "@/components/ui/motif";

import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import { SkipLink } from "./skip-link";

/**
 * Frame for the public reading pages (about, help, privacy, not found). Same glass bar and footer
 * as the landing page; the content sits in a wide column so each page can lay itself out.
 */
export function InfoPage({
  title,
  intro,
  motif,
  children,
}: {
  title: string;
  intro?: ReactNode;
  motif?: MotifName;
  children: ReactNode;
}) {
  return (
    <div className="relative isolate flex flex-1 flex-col bg-background">
      <SkipLink />
      <Ambient />
      <SiteHeader />
      <main id="main" className="page-glow flex-1 overflow-x-clip">
        <div className="mx-auto w-full max-w-6xl px-4 pt-32 pb-20 sm:px-6 sm:pt-40 sm:pb-28">
          <header className="page-enter max-w-3xl">
            <h1 className="text-4xl leading-[1.05] font-extrabold text-ink sm:text-6xl">
              <span className="wipe-title">{title}</span>
            </h1>
            {motif ? <Motif name={motif} className="mt-5" /> : null}
            {intro ? <p className="mt-5 max-w-2xl text-lg text-muted sm:text-xl">{intro}</p> : null}
          </header>
          <div className="mt-14">{children}</div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
