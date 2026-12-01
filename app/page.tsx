import type { Metadata } from "next";

import { GlobeHero } from "@/components/landing/globe-hero";
import { SiteFooter } from "@/components/shell/site-footer";
import { SiteHeader } from "@/components/shell/site-header";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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

const also = [
  {
    title: "A jobs board",
    body: "Alumni post openings. Members apply with a message and an optional CV, and the poster shortlists or replies.",
  },
  {
    title: "Notifications",
    body: "You are told when a request is answered, a session is confirmed or an application changes.",
  },
  {
    title: "Privacy you control",
    body: "Choose who sees your profile: everyone, the IIUC community, or only you. Contact details stay private.",
  },
] as const;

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

      <main>
        <section aria-labelledby="how-heading" className="dot-grid bg-forest px-[max(1rem,calc((100%-72rem)/2+1.5rem))] py-20 sm:py-28">
          <h2 id="how-heading" className="max-w-2xl text-3xl font-extrabold sm:text-4xl">
            How it works
          </h2>
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {steps.map((step, i) => (
              <li key={step.title} className="rounded-2xl border border-white/15 bg-white/5 p-7">
                <span className="flex size-12 items-center justify-center rounded-full bg-accent text-xl font-extrabold text-on-brand tabular-nums" aria-hidden="true">
                  {i + 1}
                </span>
                <h3 className="mt-4 text-xl font-bold">{step.title}</h3>
                <p className="mt-2 text-lg text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="page-glow py-20 sm:py-28">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-24 px-4 sm:px-6">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
              <div>
                <h2 className="text-3xl font-extrabold sm:text-4xl">A directory you can trust</h2>
                <p className="mt-4 max-w-lg text-lg text-muted">
                  Every member has been checked against IIUC records. Search puts the best match first
                  and forgives small typos, so a misspelt skill still finds the people who have it.
                </p>
              </div>
              <div aria-hidden="true" className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5 sm:p-7">
                <p className="text-sm font-semibold text-muted">Example search</p>
                <div className="flex min-h-12 items-center gap-3 rounded-full border border-brand bg-background px-5">
                  <Icon name="search" className="text-muted" />
                  <span>pythn</span>
                </div>
                {[
                  ["Rahim Chowdhury", "Software engineer", "Alumni"],
                  ["Nusrat Jahan", "Data analyst", "Alumni"],
                ].map(([name, role, who]) => (
                  <Card key={name} className="flex items-center gap-4 bg-background">
                    <Avatar id={name ?? ""} name={name ?? ""} size={56} />
                    <div className="min-w-0">
                      <p className="font-bold">{name}</p>
                      <p className="text-sm text-muted">{role}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Badge tone="accent">{who}</Badge>
                        <Badge tone="brand" icon="shield-check">Verified</Badge>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
              <div aria-hidden="true" className="order-2 flex flex-col gap-3 lg:order-1">
                <p className="text-sm font-semibold text-muted">Example request</p>
                <Card className="flex flex-col gap-4">
                  <div className="flex items-center gap-3">
                    <Avatar id="Sara Lee" name="Sara Lee" size={40} />
                    <p className="font-bold">Sara Lee, mentor</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {["Tue 8:00 pm", "Wed 9:30 pm", "Fri 7:00 pm"].map((slot, i) => (
                      <span
                        key={slot}
                        className={
                          i === 1
                            ? "inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-4 text-sm font-bold text-on-brand"
                            : "inline-flex min-h-11 items-center gap-2 rounded-full border border-white/30 px-4 text-sm font-semibold"
                        }
                      >
                        <Icon name="clock" className="size-4" />
                        {slot}
                      </span>
                    ))}
                  </div>
                  <div className="flex min-h-12 items-center justify-center rounded-full bg-white px-5 font-bold text-forest">
                    Request this session
                  </div>
                </Card>
              </div>
              <div className="order-1 lg:order-2">
                <h2 className="text-3xl font-extrabold sm:text-4xl">Mentorship that fits a busy week</h2>
                <p className="mt-4 max-w-lg text-lg text-muted">
                  Alumni publish the times they are free. You choose a slot and add a short note. They
                  accept with a meeting link, and after the session each side leaves feedback.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="also-heading" className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <h2 id="also-heading" className="max-w-2xl text-3xl font-extrabold sm:text-4xl">
            And the rest of what a network needs
          </h2>
          <ul className="mt-12 grid gap-10 md:grid-cols-3 md:gap-12">
            {also.map((item) => (
              <li key={item.title} className="border-t-2 border-accent pt-5">
                <h3 className="text-xl font-bold">{item.title}</h3>
                <p className="mt-2 text-lg text-muted">{item.body}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
