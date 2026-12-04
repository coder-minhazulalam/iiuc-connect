import type { Metadata } from "next";
import Link from "next/link";

import { Headline, Reveal } from "@/components/motion/primitives";
import { InfoPage } from "@/components/shell/info-page";
import { Icon, type IconName } from "@/components/ui/icons";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What IIUC Connect keeps, who can see it, where it is stored, and the choices you have.",
};

const summary: { icon: IconName; title: string; body: string }[] = [
  { icon: "shield-check", title: "Private by default", body: "Your student ID and verification documents are visible only to you and admins." },
  { icon: "user", title: "You choose who sees your profile", body: "Verified IIUC members, or only you. Never visitors." },
  { icon: "link", title: "No ads, no trackers", body: "One cookie keeps you signed in. We do not use advertising or analytics scripts." },
  { icon: "info", title: "A student project", body: "This page is a plain summary, not a legal policy." },
];

const kept = [
  ["Your account", "Your email address and a password. The password is handled by our sign-in provider; we never see it."],
  ["Your profile", "Whatever you add: name, headline, about, skills, job title, company, city, industry and links."],
  ["Search summary", "A list of numbers made from your profile text, so the Network search can find you by meaning. It is made on the same server that stores your data and is never sent to another company. It is removed when your profile is set to \"Only me\" or is not verified."],
  ["Verification", "The details you give (student ID, department, batch, section, graduation year), the document you attach, and the admin's decision. Every change of status is recorded in a log nobody can edit."],
  ["The student list", "The official list of CSE students: student ID, name, batch and section. It includes students who have not joined. We use it only to confirm sections."],
  ["Mentorship", "Mentor settings, session requests (goal and questions), meeting links, session outcomes and feedback."],
  ["Jobs", "Jobs you post, applications you send with their messages, and any CV you attach."],
  ["Events", "Events you create, which ones you join, and an admin's decision on each."],
  ["Suspensions", "When an admin suspends a member or lifts it: the reason, the date and which admin. It cannot be edited, and it goes when the account goes."],
  ["Reports", "When a member reports someone, a job or an event: who sent it, the reason, what they wrote, a copy of what it was about, and an admin's note. It is deleted 12 months after it was closed, or with the account it is about."],
  ["Notifications", "A short record of what changed on your verification, sessions, jobs, events and reports. We may also send it to your email address through Gmail. The email says what kind of thing changed and links to it; it names nobody and holds nothing anyone wrote."],
] as const;

const seen = [
  ["Your student ID", "You and admins."],
  ["Your section", "You and admins. Sections are separate for men and women, so it is kept off your profile and out of search. Others in your section will know you are in it when you take part in its group."],
  ["The student list", "Admins only."],
  ["Verification documents", "You and admins."],
  ["Profile details", "Whoever your visibility setting allows: verified IIUC members, or only you. Visitors who are not signed in see no profiles. Admins can open any profile, to deal with a problem."],
  ["A suspension and its reason", "You and admins. You are not told which admin it was."],
  ["A report", "Admins only, and never an admin it is about. The person who was reported is not told about it or who sent it."],
  ["A job application and its message", "You, the person who posted the job, and admins. The poster can open your profile."],
  ["A CV", "You and the person who posted the job. Admins cannot open it."],
  ["Session requests and feedback", "You, the other person in the session, and admins."],
  ["An event", "The people it is for: all verified members, one batch or one section. Admins read every event, including a section's, because they approve it."],
  ["That you are going to an event", "The organiser and admins see your name. Others see only how many are going."],
  ["An event's online link", "People who are going, the organiser and admins."],
  ["Notifications", "You only."],
] as const;

export default function PrivacyPage() {
  return (
    <InfoPage
      motif="shield"
      title="Privacy, in plain words"
      intro="What IIUC Connect keeps, who can see it, where it lives, and what you can change."
    >
      <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summary.map((item, i) => (
          <Reveal as="li" key={item.title} delay={i * 80} data-glow="" className="glow-card rounded-2xl border border-white/12 bg-white/[0.04] p-6">
            <Icon name={item.icon} className="size-7 text-brand" />
            <h2 className="mt-4 text-lg font-bold">{item.title}</h2>
            <p className="mt-2 text-muted">{item.body}</p>
          </Reveal>
        ))}
      </ul>

      <hr className="my-16 border-white/12 sm:my-20" />

      <section aria-labelledby="kept-heading" className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <div>
          <Headline id="kept-heading" className="text-3xl font-extrabold sm:text-4xl">
            What we keep
          </Headline>
          <Reveal delay={120} className="mt-4 text-lg leading-8 text-muted">
            <p>Only what the features need. Nothing is sold, and nothing is sent to advertisers.</p>
          </Reveal>
        </div>
        <dl>
          {kept.map(([what, detail], i) => (
            <Reveal key={what} delay={i * 50} className="grid gap-1 border-t border-white/12 py-5 sm:grid-cols-[11rem_1fr] sm:gap-8">
              <dt className="font-bold">{what}</dt>
              <dd className="text-muted">{detail}</dd>
            </Reveal>
          ))}
        </dl>
      </section>

      <hr className="my-16 border-white/12 sm:my-20" />

      <section aria-labelledby="seen-heading" className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <div>
          <Headline id="seen-heading" className="text-3xl font-extrabold sm:text-4xl">
            Who can see it
          </Headline>
          <Reveal delay={120} className="mt-4 text-lg leading-8 text-muted">
            <p>These rules are enforced inside the database, not only on the screens.</p>
          </Reveal>
        </div>
        <dl>
          {seen.map(([what, who], i) => (
            <Reveal key={what} delay={i * 50} className="grid gap-1 border-t border-white/12 py-5 sm:grid-cols-[13rem_1fr] sm:gap-8">
              <dt className="font-bold">{what}</dt>
              <dd className="text-muted">{who}</dd>
            </Reveal>
          ))}
        </dl>
      </section>

      <div className="mt-24 grid gap-6 lg:grid-cols-2">
        <Reveal as="section" from="left" aria-labelledby="where-heading" className="rounded-2xl border border-white/12 bg-white/[0.04] p-6 sm:p-8">
          <h2 id="where-heading" className="text-2xl font-extrabold">
            Where it is kept
          </h2>
          <p className="mt-3 leading-7 text-muted">
            Data and uploaded files are stored with Supabase, in its Singapore region. The site is served by Vercel.
            A sign-in cookie keeps you signed in; we do not set advertising or analytics cookies.
          </p>
        </Reveal>
        <Reveal as="section" from="right" delay={100} aria-labelledby="choices-heading" className="rounded-2xl border border-white/12 bg-white/[0.04] p-6 sm:p-8">
          <h2 id="choices-heading" className="text-2xl font-extrabold">
            Your choices
          </h2>
          <ul className="mt-3 flex flex-col gap-2 leading-7 text-muted">
            <li>Change who sees your profile on <Link href="/profile">your profile</Link>.</li>
            <li>Withdraw a verification request, an application, or cancel a session before it happens.</li>
            <li>Stop showing up under Network by choosing &quot;Only me&quot;.</li>
            <li>
              <Link href="/profile/delete">Delete your account</Link>. It goes at once, and your files within two days.
              The logs of verification decisions and of batch and section changes, events you organised and reports you sent stay without your name. A
              suspended member has to ask an admin.
            </li>
          </ul>
        </Reveal>
      </div>

      <p className="mt-16 max-w-3xl text-muted">
        IIUC Connect is a student project, not an official service of the university. This page summarises how it
        behaves today; it is not legal advice and not a formal privacy policy, and it will change as the project does.
      </p>
    </InfoPage>
  );
}
