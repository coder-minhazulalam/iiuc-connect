import type { Metadata } from "next";

import { JobsDemo, NotifyDemo, PrivacyDemo, RequestDemo, SearchDemo } from "@/components/landing/demos";
import { GlobeHero } from "@/components/landing/globe-hero";
import { Live, PinnedScene, Reveal, Scene } from "@/components/motion/primitives";
import { SiteFooter } from "@/components/shell/site-footer";
import { SiteHeader } from "@/components/shell/site-header";
import { LinkButton } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";

export const metadata: Metadata = {
  description:
    "A verified network for students and graduates of International Islamic University Chittagong: find people by skill, book a 30-minute mentorship session, see jobs.",
};

const steps = [
  {
    title: "Prove you belong",
    body: "Sign up, confirm your email and submit your IIUC student or graduate record. An admin reviews it before you appear in the directory.",
  },
  {
    title: "Find the right person",
    body: "Search by name, skill, company or department. Results are ranked best match first, and a small typo still finds them.",
  },
  {
    title: "Book 30 minutes",
    body: "Pick a free slot from an alumnus, send a short request, and get a meeting link when they accept.",
  },
] as const;

/** Glass tile used by the closing bento. `data-glow` gives it the pointer spotlight. */
const tile = "glow-card rounded-2xl border border-white/12 bg-white/[0.04] p-6 sm:p-8";

export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col bg-background">
      <SiteHeader />
      <GlobeHero
        hero={
          <div className="flex max-w-3xl flex-col items-center gap-5 text-center sm:gap-6">
            <p className="inline-flex items-center gap-2 rounded-full border border-leaf/30 bg-forest/80 px-4 py-1.5 text-sm font-medium text-leaf-light">
              <span aria-hidden="true" className="size-2 rounded-full bg-leaf" />
              Verified IIUC community
            </p>
            <h1 className="text-4xl leading-[1.04] font-extrabold text-white [text-shadow:0_2px_24px_rgb(6_26_16/0.9)] sm:text-6xl lg:text-7xl">
              Connect with
              <br />
              <span className="text-leaf">IIUC alumni.</span>
              <br />
              Build what&apos;s next.
            </h1>
            <p className="max-w-xl text-base text-white [text-shadow:0_1px_12px_rgb(6_26_16/0.95)] sm:text-lg">
              A verified network for students and graduates of International Islamic University
              Chittagong. Find people by skill, book a mentor and see jobs.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <LinkButton
                href="/sign-up"
                variant="quiet"
                size="lg"
                icon="arrow-right"
                className="rounded-full border-transparent bg-white text-forest hover:bg-white/90"
              >
                Create an account
              </LinkButton>
              <a
                href="#globe"
                className="button button-lg hidden rounded-full border border-white/30 bg-forest/75 text-white hover:bg-forest sm:inline-flex"
              >
                See the globe
              </a>
            </div>
          </div>
        }
        about={
          <div className="mx-auto flex h-full w-full max-w-6xl items-start px-4 pt-28 sm:px-6 lg:items-center lg:pt-0">
            <div className="flex max-w-md flex-col gap-5">
              <h2 id="globe-heading" className="text-3xl font-extrabold text-white sm:text-5xl">
                A network that goes where you go
              </h2>
              <p className="text-lg text-white/85">
                Search verified members by name, skill, company or department, wherever they are
                working now.
              </p>
              <p className="text-sm text-white/75">
                Drag the globe to look around. Its dots are illustrative cities, not member
                locations.
              </p>
              <LinkButton
                href="/directory"
                variant="quiet"
                size="lg"
                className="self-start rounded-full border-transparent bg-white text-forest hover:bg-white/90"
              >
                Explore the directory
              </LinkButton>
            </div>
          </div>
        }
      />

      <main className="overflow-x-clip">
        {/*
          Below the globe the page keeps its themes: places joined by a route. The line that links
          the three steps draws itself as you scroll (--draw, set by Scene), and each step lights as
          the line reaches it. The same dots-and-routes language as the globe, at page scale.
        */}
        <PinnedScene
          pin={260}
          aria-labelledby="how-heading"
          className="parallax-dots relative bg-forest"
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-0 h-40 bg-linear-to-b from-forest-deep to-transparent" />
          <div className="relative z-10 px-[max(1rem,calc((100%-72rem)/2+1.5rem))]">
            <Reveal as="h2" id="how-heading" className="max-w-2xl text-3xl font-extrabold sm:text-4xl">
              How it works
            </Reveal>
            <ol className="mt-10 grid gap-6 md:mt-12 md:grid-cols-3">
              {steps.map((step, i) => (
                <Reveal
                  as="li"
                  key={step.title}
                  delay={i * 110}
                  style={{ "--k": i }}
                  className="route-step relative rounded-2xl border p-4 sm:p-7"
                >
                  {i < steps.length - 1 ? <span aria-hidden="true" className="route-seg" /> : null}
                  <span className="route-node flex size-10 items-center justify-center rounded-full text-lg font-extrabold tabular-nums sm:size-12 sm:text-xl" aria-hidden="true">
                    {i + 1}
                  </span>
                  <h3 className="mt-3 text-lg font-bold sm:mt-4 sm:text-xl">{step.title}</h3>
                  <p className="route-body mt-2 text-base text-muted sm:text-lg">{step.body}</p>
                </Reveal>
              ))}
            </ol>
            <p aria-hidden="true" className="pin-hint mt-8 flex items-center gap-2 text-sm font-semibold text-muted">
              <Icon name="chevron-down" className="size-5 animate-bounce" />
              Keep scrolling and the line follows
            </p>
          </div>
        </PinnedScene>

        {/*
          Two small working models, each doing what the words beside it describe: a misspelt search
          that still finds people, and a time chosen and a request sent. Each plays once on arrival.
        */}
        <Scene className="scene drift page-glow py-20 sm:py-28">
          <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-col gap-24 px-4 sm:px-6">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
              <Reveal from="left">
                <h2 className="text-3xl font-extrabold sm:text-4xl">A directory you can trust</h2>
                <p className="mt-4 max-w-lg text-lg text-muted">
                  Every member has been checked against IIUC records. Search puts the best match first
                  and forgives small typos, so a misspelt skill still finds the people who have it.
                </p>
              </Reveal>
              <Reveal from="right" delay={120}>
                <SearchDemo />
              </Reveal>
            </div>

            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
              <Reveal from="scale" className="order-2 lg:order-1">
                <RequestDemo />
              </Reveal>
              <Reveal from="up" delay={120} className="order-1 lg:order-2">
                <h2 className="text-3xl font-extrabold sm:text-4xl">Mentorship that fits a busy week</h2>
                <p className="mt-4 max-w-lg text-lg text-muted">
                  Alumni publish the times they are free. You choose a slot and add a short note. They
                  accept with a meeting link, and after the session each side leaves feedback.
                </p>
              </Reveal>
            </div>
          </div>
        </Scene>

        {/* The rest of the product as one bento: three tiles of different weight, each with a live model. */}
        <section aria-labelledby="also-heading" className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <Reveal as="h2" id="also-heading" className="max-w-2xl text-3xl font-extrabold sm:text-4xl">
            And the rest of what a network needs
          </Reveal>
          <div className="mt-12 grid gap-4 md:grid-cols-6">
            <Reveal from="left" data-glow="" className={`${tile} md:col-span-4`}>
              <Live className="grid h-full gap-6 lg:grid-cols-2 lg:content-center lg:items-center">
                <div>
                  <h3 className="text-xl font-bold">A jobs board</h3>
                  <p className="mt-2 text-lg text-muted">
                    Alumni post openings. Members apply with a message and an optional CV, and the poster
                    shortlists or replies.
                  </p>
                </div>
                <JobsDemo />
              </Live>
            </Reveal>
            <Reveal from="right" delay={100} data-glow="" className={`${tile} md:col-span-2`}>
              <Live className="flex h-full flex-col gap-5">
                <div>
                  <h3 className="text-xl font-bold">Notifications</h3>
                  <p className="mt-2 text-lg text-muted">
                    You are told when a request is answered, a session is confirmed or an application
                    changes.
                  </p>
                </div>
                <NotifyDemo />
              </Live>
            </Reveal>
            <Reveal from="up" delay={60} data-glow="" className={`${tile} md:col-span-6`}>
              <div className="grid gap-6 lg:grid-cols-2 lg:items-center lg:gap-12">
                <div>
                  <h3 className="text-xl font-bold">Privacy you control</h3>
                  <p className="mt-2 max-w-lg text-lg text-muted">
                    Choose who sees your profile: everyone, the IIUC community, or only you. Contact
                    details stay private.
                  </p>
                </div>
                <PrivacyDemo />
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
