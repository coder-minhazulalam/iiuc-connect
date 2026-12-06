import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { Ambient } from "@/components/motion/ambient";
import { Motif } from "@/components/ui/motif";
import { RisingWords } from "@/components/ui/rising";

import { SkipLink } from "./skip-link";

/**
 * Sign-in, sign-up and password pages. From lg the campus photo takes the left half; below that
 * the form has the whole screen. The page supplies its own h1 and form.
 */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-full flex-1 lg:grid-cols-2">
      <SkipLink />
      <aside className="relative hidden overflow-hidden bg-forest lg:block">
        <Image
          src="/brand/campus-aerial.webp"
          alt=""
          fill
          // Lazy, so a phone, where this half is not shown, does not download the photo.
          fetchPriority="high"
          sizes="50vw"
          className="ken-burns object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-linear-to-t from-forest-deep/95 via-forest-deep/60 to-forest/35" />
        <div aria-hidden="true" className="glow glow-main" />
        <div aria-hidden="true" className="glow glow-accent" />
        <div className="relative z-10 flex h-full flex-col justify-between p-12 text-white">
          <Link href="/" className="flex items-center gap-3 text-white no-underline hover:no-underline">
            <Image src="/brand/iiuc-crest.webp" alt="" width={44} height={46} className="h-11 w-auto" />
            <span className="text-xl font-extrabold tracking-tight">IIUC Connect</span>
          </Link>
          <div className="max-w-md">
            <Motif name="orbit" className="mb-6" />
            <p className="text-3xl leading-tight font-extrabold">
              <RisingWords text="Students and graduates of IIUC," />{" "}
              <span className="text-accent">
                <RisingWords text="in one verified place." />
              </span>
            </p>
            <p className="mt-3 text-lg text-white/85">
              Every member sends proof of their IIUC affiliation, and an admin checks it, before other members can find them.
            </p>
            <ul className="cascade mt-6 flex flex-col gap-3 text-white/90">
              {[
                "Find graduates by skill, company or department",
                "Ask for a 15, 20 or 30 minute session",
                "See jobs posted by graduates",
              ].map((line) => (
                <li key={line} className="flex items-center gap-3">
                  <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-accent" />
                  {line}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>

      <div className="page-glow relative isolate flex flex-col overflow-hidden bg-background px-4 py-8 sm:px-10">
        <Ambient contained />
        <header className="self-start lg:hidden">
          <Link href="/" className="wordmark flex min-h-11 items-center gap-2.5">
            <Image src="/brand/iiuc-crest.webp" alt="" width={32} height={34} className="h-8 w-auto" />
            IIUC Connect
          </Link>
        </header>
        <main id="main" className="m-auto my-8 flex w-full max-w-lg flex-col gap-6 rounded-2xl border border-border bg-surface/85 p-6 sm:p-10 lg:my-auto">
          <Motif name="orbit" className="motif-orbit-small self-center lg:hidden" />
          {children}
        </main>
      </div>
    </div>
  );
}
