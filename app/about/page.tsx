import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { RouteLink } from "@/components/landing/route-link";
import { Headline, Reveal } from "@/components/motion/primitives";
import { AppShell } from "@/components/shell/app-shell";
import { InfoPage } from "@/components/shell/info-page";
import { LinkButton } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "About",
  description:
    "What IIUC Connect is, why it exists, how members are verified, and what stays private.",
};

const steps = [
  {
    title: "Confirm your email",
    body: "Every account starts with a confirmed email address, so we know a message can reach you.",
  },
  {
    title: "Send your details",
    body: "Say whether you are a student or a graduate. Give your student ID, batch and section, and your graduation year if you have graduated. Attach a photo or scan of your student ID card, certificate or transcript: JPG, PNG, WebP or PDF, up to 5 MB.",
  },
  {
    title: "An admin checks it",
    body: "An admin compares the document with what you wrote, then approves it or declines it with a reason you can act on. Made a mistake? Withdraw the request and send a corrected one.",
  },
  {
    title: "Other members can find you",
    body: "Verified members can search the Network by name, skill or what someone does, ask for mentorship sessions and apply to jobs. Only verified graduates can post jobs and offer sessions.",
  },
] as const;

const private_ = [
  ["Your student ID", "You and admins."],
  ["Verification documents", "You and admins."],
  ["Your profile", "Whoever your visibility setting allows: verified IIUC members, or only you. Visitors who are not signed in see no profiles. Admins can open any profile, to deal with a problem."],
  ["A CV you attach to a job", "You and the person who posted the job."],
  ["Session requests", "You, the other person in the request, and admins."],
  ["Notifications", "You only."],
] as const;

const ABOUT_TITLE = "A verified network for IIUC";
const ABOUT_INTRO =
  "IIUC Connect lets students and graduates of International Islamic University Chittagong find each other, book short mentorship sessions and see jobs. Every member is checked first.";

async function AboutShell({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (user) {
    return (
      <AppShell>
        <div className="mx-auto w-full max-w-6xl py-6">
          <header className="page-enter max-w-3xl">
            <h1 className="text-4xl leading-[1.05] font-extrabold text-ink sm:text-5xl">
              <span className="wipe-title">{ABOUT_TITLE}</span>
            </h1>
            <p className="mt-5 max-w-2xl text-lg text-muted sm:text-xl">{ABOUT_INTRO}</p>
          </header>
          <div className="mt-14">{children}</div>
        </div>
      </AppShell>
    );
  }
  return (
    <InfoPage title={ABOUT_TITLE} intro={ABOUT_INTRO}>
      {children}
    </InfoPage>
  );
}

export default function AboutPage() {
  const content = (
    <>
      <section aria-labelledby="why-heading" className="mt-20 max-w-3xl">
        <Headline id="why-heading" className="text-3xl font-extrabold sm:text-4xl">
          Why it exists
        </Headline>
        <Reveal delay={120} className="mt-5 flex flex-col gap-4 text-lg leading-8 text-muted">
          <p>
            A student who wants to know what a software job in Dhaka is really like usually has to find a
            stranger and hope. A graduate who would gladly help has no easy way to be found. And on an open
            network, nobody can tell whether the person writing is who they say.
          </p>
          <p>
            IIUC Connect answers all three: a Network page to find graduates, short sessions to talk to them, a jobs
            board, and a check so you know who you are dealing with. All of it is open only to people who have been
            checked.
          </p>
        </Reveal>
      </section>

      <div className="my-6">
        <RouteLink shape="right" />
      </div>

      <div className="grid gap-12 lg:grid-cols-[1.35fr_1fr] lg:gap-16">
        <section aria-labelledby="verify-heading">
          <Headline id="verify-heading" className="text-3xl font-extrabold sm:text-4xl">
            How a member gets verified
          </Headline>
          <ol className="mt-10 flex flex-col">
            {steps.map((step, i) => (
              <Reveal
                as="li"
                key={step.title}
                from="left"
                delay={i * 80}
                className="relative pb-10 pl-16 last:pb-0 before:absolute before:top-12 before:bottom-0 before:left-[1.45rem] before:w-px before:bg-white/20 last:before:hidden"
              >
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-0 grid size-12 place-items-center rounded-full bg-accent text-lg font-extrabold text-on-brand tabular-nums"
                >
                  {i + 1}
                </span>
                <h3 className="text-xl font-bold">{step.title}</h3>
                <p className="mt-2 max-w-prose text-lg leading-8 text-muted">{step.body}</p>
              </Reveal>
            ))}
          </ol>
        </section>

        <Reveal as="aside" from="right" delay={120} className="lg:sticky lg:top-28 lg:self-start">
          <div className="glow-card flex flex-col gap-5 rounded-2xl border border-white/12 bg-white/[0.04] p-6 sm:p-8" data-glow="">
            <h3 className="text-xl font-bold">What the check proves, and what it does not</h3>
            <p className="leading-7 text-muted">
              It proves that a person gave an admin documents that matched what they wrote. It is a check made by
              people, not a guarantee, and a document can be mistaken or forged.
            </p>
            <ul className="flex flex-col gap-3 text-muted">
              <li className="flex gap-3">
                <Icon name="check" className="mt-1 size-5 shrink-0 text-brand" />
                <span>Every change of verification status is written to a log that nobody can edit.</span>
              </li>
              <li className="flex gap-3">
                <Icon name="check" className="mt-1 size-5 shrink-0 text-brand" />
                <span>Permissions are enforced inside the database, not only on the screens.</span>
              </li>
              <li className="flex gap-3">
                <Icon name="check" className="mt-1 size-5 shrink-0 text-brand" />
                <span>Anything sensitive is private by default.</span>
              </li>
            </ul>
          </div>
        </Reveal>
      </div>

      <div className="my-6">
        <RouteLink shape="left" />
      </div>

      <section aria-labelledby="private-heading">
        <Headline id="private-heading" className="max-w-2xl text-3xl font-extrabold sm:text-4xl">
          Who can see what
        </Headline>
        <dl className="mt-10 grid">
          {private_.map(([what, who], i) => (
            <Reveal
              key={what}
              delay={i * 50}
              className="grid gap-1 border-t border-white/12 py-5 sm:grid-cols-[16rem_1fr] sm:gap-8"
            >
              <dt className="font-bold">{what}</dt>
              <dd className="text-muted">{who}</dd>
            </Reveal>
          ))}
        </dl>
        <p className="mt-4 max-w-2xl text-muted">
          The full picture is on the <Link href="/privacy">privacy page</Link>.
        </p>
      </section>

      <Reveal as="section" className="mt-24 grid gap-6 rounded-2xl border border-white/12 bg-white/[0.04] p-6 sm:p-10 lg:grid-cols-[1fr_auto] lg:items-center">
        <div>
          <h2 className="text-2xl font-extrabold sm:text-3xl">A student project, in the open</h2>
          <p className="mt-3 max-w-2xl text-lg leading-8 text-muted">
            IIUC Connect is an undergraduate thesis project in Computer Science and Engineering. It is a student
            project, not an official service of the university, and it runs on free hosting, so expect rough
            edges.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <LinkButton href="/help" variant="quiet" className="rounded-full">
            Read the questions
          </LinkButton>
          <LinkButton href="/sign-up" icon="arrow-right" className="rounded-full">
            Create an account
          </LinkButton>
        </div>
      </Reveal>
    </>
  );

  return (
    <Suspense fallback={<InfoPage title={ABOUT_TITLE} intro={ABOUT_INTRO}>{content}</InfoPage>}>
      <AboutShell>{content}</AboutShell>
    </Suspense>
  );
}
