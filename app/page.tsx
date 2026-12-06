import type { Metadata } from "next";
import Link from "next/link";

import { faqGroups } from "@/components/content/faq-data";
import { FaqList } from "@/components/ui/faq";
import { JobsDemo, NotifyDemo, PrivacyDemo, RequestDemo, SearchDemo } from "@/components/landing/demos";
import { GlobeHero } from "@/components/landing/globe-hero";
import { RouteLink } from "@/components/landing/route-link";
import { Headline, Live, PinnedScene, Reveal, Scene, Tilt } from "@/components/motion/primitives";
import { SiteFooter } from "@/components/shell/site-footer";
import { SiteHeader } from "@/components/shell/site-header";
import { SkipLink } from "@/components/shell/skip-link";
import { LinkButton } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";

export const metadata: Metadata = {
  description:
    "A verified network for students and graduates of International Islamic University Chittagong: find people by skill, book a 30-minute mentorship session, see jobs.",
};

const steps = [
  {
    title: "Prove you belong",
    body: "Sign up, confirm your email, then send your IIUC details and a document that shows them. An admin reviews it before other members can find you.",
  },
  {
    title: "Find the right person",
    body: "Search by name, skill, company or department. Results are ranked best match first, and a small typo still finds them.",
  },
  {
    title: "Book a short session",
    body: "Pick a free time from a graduate, choose 15, 20 or 30 minutes, send a short request, and get a meeting link when they accept.",
  },
] as const;

const audiences = [
  {
    title: "For students",
    lead: "Ask someone who has been where you are going.",
    points: [
      "Search graduates by skill, company or department",
      "Request a 15, 20 or 30 minute session",
      "Apply to jobs, with an optional CV",
      "Verify with your student ID card",
    ],
  },
  {
    title: "For graduates",
    lead: "Be found, and be useful.",
    points: [
      "Choose who sees your profile",
      "Offer weekly time windows, with a weekly limit",
      "Post jobs and shortlist the people who apply",
      "Verify with a certificate or transcript: no IIUC mailbox needed",
    ],
  },
] as const;

const trust = [
  { icon: "shield-check", title: "Checked by a person", body: "An admin compares your document with your details before other members can find you." },
  { icon: "clock", title: "Recorded permanently", body: "Every change of verification status is written to a log that nobody can edit." },
  { icon: "building", title: "Built into the database", body: "The rules about who can see what are part of the database itself, not only of the screens." },
] as const;

const TEASER = [
  "Who can use IIUC Connect?",
  "What do I need to get verified?",
  "Who can see my profile?",
  "What if nobody answers?",
];
const teaser = faqGroups.flatMap((group) => group.items).filter((item) => TEASER.includes(item.q));

/** Glass tile used by the closing bento. `data-glow` gives it the pointer spotlight. */
const tile = "glow-card rounded-2xl border border-white/12 bg-white/[0.04] p-6 sm:p-8";

export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col bg-background">
      <SkipLink />
      <SiteHeader />
      {/* The page's one heading is in the hero, so the hero is part of the main content. */}
      <main id="main">
        <GlobeHero
          hero={
            <div className="flex max-w-3xl flex-col items-center gap-5 text-center sm:gap-6">
              <p className="inline-flex items-center gap-2 rounded-full border border-leaf/30 bg-forest/80 px-4 py-1.5 text-sm font-medium text-leaf-light">
                <span aria-hidden="true" className="size-2 rounded-full bg-leaf" />
                Verified IIUC community
              </p>
              <h1 className="text-4xl leading-[1.04] font-extrabold text-white [text-shadow:0_2px_24px_rgb(6_26_16/0.9)] sm:text-6xl lg:text-7xl">
                <span className="slide-title block">Connect with</span>
                <span className="animate-pulse bg-gradient-to-r from-leaf via-white to-leaf bg-[length:200%_auto] bg-clip-text text-transparent">
                  IIUC alumni.
                </span>
                <br />
                <span className="slide-title block">Build what&apos;s next.</span>
              </h1>
              <p className="max-w-xl text-base text-white [text-shadow:0_1px_12px_rgb(6_26_16/0.95)] sm:text-lg">
                A verified network for students and graduates of International Islamic University
                Chittagong. Find people by skill, book a mentor and see jobs.
              </p>
              <div className="flex w-full max-w-md justify-center pt-2">
                <Link
                  href="/sign-up"
                  className="group relative inline-flex min-h-14 w-full items-center justify-center gap-3 overflow-hidden rounded-full bg-white px-8 text-base font-extrabold text-forest no-underline shadow-[0_0_32px_rgba(34,197,94,0.45)] transition-all duration-300 hover:scale-[1.02] hover:bg-white/95 hover:no-underline"
                >
                  <span>Join the Community</span>
                  <span
                    aria-hidden="true"
                    className="inline-block transition-transform duration-300 group-hover:translate-x-1.5 animate-pulse"
                  >
                    →
                  </span>
                </Link>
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
                  Find people
                </LinkButton>
              </div>
            </div>
          }
        />

        <div className="overflow-x-clip">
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
              <Headline id="how-heading" className="max-w-2xl text-3xl font-extrabold sm:text-4xl">
                How it works
              </Headline>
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

          <div className="bg-linear-to-b from-forest to-background">
            <RouteLink />
          </div>

          {/*
            Two small working models, each doing what the words beside it describe: a misspelt search
            that still finds people, and a time chosen and a request sent. Each plays once on arrival.
          */}
          <Scene className="scene drift page-glow py-20 sm:py-28">
            <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-col gap-24 px-4 sm:px-6">
              <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
                <Reveal from="left">
                  <Headline className="text-3xl font-extrabold sm:text-4xl">People you can trust</Headline>
                  <p className="mt-4 max-w-lg text-lg text-muted">
                    Every member has sent proof of their IIUC affiliation, and an admin has checked it.
                    Search puts the best match first and forgives small typos, so a misspelt skill still
                    finds the people who have it.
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
                  <Headline className="text-3xl font-extrabold sm:text-4xl">Mentorship that fits a busy week</Headline>
                  <p className="mt-4 max-w-lg text-lg text-muted">
                    Graduates publish the times they are free. You choose a time and say what you want to
                    talk about. They accept with a meeting link, and after the session each side can leave
                    feedback.
                  </p>
                </Reveal>
              </div>
            </div>
          </Scene>

          <RouteLink shape="tick" />

          {/* The rest of the product as one bento: three tiles of different weight, each with a live model. */}
          <section aria-labelledby="also-heading" className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
            <Headline id="also-heading" className="max-w-2xl text-3xl font-extrabold sm:text-4xl">
              And the rest of what a network needs
            </Headline>
            <div className="mt-12 grid gap-4 md:grid-cols-6">
              <Tilt className="md:col-span-4">
              <Reveal from="left" data-glow="" className={`${tile} h-full`}>
                <Live className="grid h-full gap-6 lg:grid-cols-2 lg:content-center lg:items-center">
                  <div>
                    <h3 className="text-xl font-bold">A jobs board</h3>
                    <p className="mt-2 text-lg text-muted">
                      Graduates post openings. Verified members apply with an optional message and CV, and the
                      graduate who posted the job shortlists or turns down each application.
                    </p>
                  </div>
                  <JobsDemo />
                </Live>
              </Reveal>
              </Tilt>
              <Tilt className="md:col-span-2">
              <Reveal from="right" delay={100} data-glow="" className={`${tile} h-full`}>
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
              </Tilt>
              <Tilt className="md:col-span-6">
              <Reveal from="up" delay={60} data-glow="" className={`${tile} h-full`}>
                <div className="grid gap-6 lg:grid-cols-2 lg:items-center lg:gap-12">
                  <div>
                    <h3 className="text-xl font-bold">Privacy you control</h3>
                    <p className="mt-2 max-w-lg text-lg text-muted">
                      Choose who sees your profile: verified IIUC members, or only you. Your student
                      ID and verification documents are never shown to other members.
                    </p>
                  </div>
                  <PrivacyDemo />
                </div>
              </Reveal>
              </Tilt>
            </div>
          </section>

          <RouteLink shape="merge" />

          {/* Who it is for: two panels that answer "what is in it for me" for each kind of member. */}
          <section aria-labelledby="who-heading" className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6 sm:pb-28">
            <Headline id="who-heading" className="max-w-2xl text-3xl font-extrabold sm:text-4xl">
              Whichever side you are on
            </Headline>
            <div className="mt-12 grid gap-4 lg:grid-cols-2">
              {audiences.map((who, i) => (
                <Tilt key={who.title}>
                  <Reveal
                    from={i === 0 ? "left" : "right"}
                    delay={i * 100}
                    data-glow=""
                    className="glow-card group h-full rounded-2xl border border-white/12 bg-white/[0.04] p-6 sm:p-10"
                  >
                    <h3 className="text-2xl font-extrabold sm:text-3xl">{who.title}</h3>
                    <p className="mt-3 text-lg text-muted">{who.lead}</p>
                    <ul className="mt-8 flex flex-col gap-1">
                      {who.points.map((point) => (
                        <li
                          key={point}
                          className="flex gap-3 rounded-xl px-3 py-3 text-lg transition-[background-color,transform] duration-300 [transition-timing-function:var(--ease-out)] hover:translate-x-1 hover:bg-white/[0.06]"
                        >
                          <Icon name="check" className="mt-1.5 size-5 shrink-0 text-brand" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </Reveal>
                </Tilt>
              ))}
            </div>
          </section>

          {/* Why the check can be trusted: three plain facts, each one true of the product today. */}
          <section aria-labelledby="trust-heading" className="border-y border-white/10 bg-forest px-4 py-20 sm:px-6 sm:py-28">
            <div className="mx-auto w-full max-w-6xl">
              <Headline id="trust-heading" className="max-w-3xl text-3xl font-extrabold sm:text-4xl">
                Checked by people, recorded permanently
              </Headline>
              <ul className="mt-12 grid gap-10 md:grid-cols-3 md:gap-12">
                {trust.map((fact, i) => (
                  <Reveal as="li" key={fact.title} delay={i * 110} className="border-t-2 border-accent pt-5">
                    <Icon name={fact.icon} className="size-8 text-brand" />
                    <h3 className="mt-4 text-xl font-bold">{fact.title}</h3>
                    <p className="mt-2 text-lg text-muted">{fact.body}</p>
                  </Reveal>
                ))}
              </ul>
              <Reveal delay={200} className="mt-12">
                <LinkButton href="/about" variant="quiet" icon="arrow-right" className="rounded-full">
                  How verification works
                </LinkButton>
              </Reveal>
            </div>
          </section>

          {/* The questions people ask before they sign up, answered in place. */}
          <section aria-labelledby="faq-heading" className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
            <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
              <div>
                <Headline id="faq-heading" className="text-3xl font-extrabold sm:text-4xl">
                  Before you sign up
                </Headline>
                <Reveal delay={120} className="mt-4 flex flex-col items-start gap-5">
                  <p className="text-lg text-muted">The short answers. The rest are on the help page.</p>
                  <LinkButton href="/help" variant="quiet" icon="arrow-right" className="rounded-full">
                    All questions
                  </LinkButton>
                </Reveal>
              </div>
              <Reveal delay={100}>
                <FaqList items={teaser} />
              </Reveal>
            </div>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
