import Link from "next/link";

import type { FaqItem } from "@/components/ui/faq";

/** Questions and answers shared by the help page and the landing page's short list. */
export type FaqGroup = { id: string; title: string; items: FaqItem[] };

export const faqGroups: FaqGroup[] = [
  {
    id: "start",
    title: "Getting started",
    items: [
      {
        q: "Who can use IIUC Connect?",
        a: (
          <p>
            Students and graduates of International Islamic University Chittagong. Anyone can create an
            account, but Network, Mentoring, Events and Jobs are open only to members whose affiliation has been
            verified.
          </p>
        ),
      },
      {
        q: "Is it free?",
        a: <p>Yes. It is a student project that runs on free hosting.</p>,
      },
      {
        q: "Is this an official IIUC service?",
        a: (
          <p>
            No. It is an undergraduate thesis project, not a service run by the university. Read more on the{" "}
            <Link href="/about">about page</Link>.
          </p>
        ),
      },
      {
        q: "I forgot my password.",
        a: (
          <p>
            Use <Link href="/forgot-password">Forgot your password</Link>. We email you a link to choose a new one.
          </p>
        ),
      },
    ],
  },
  {
    id: "verification",
    title: "Verification",
    items: [
      {
        q: "What do I need to get verified?",
        a: (
          <>
            <p>
              IIUC Connect is open to CSE students and graduates for now. You need your student ID, batch and section
              (and your graduation year if you have graduated), and a photo or scan of your student ID card, certificate
              or transcript. JPG, PNG, WebP or PDF, up to 5 MB.
            </p>
            <p>
              Start on the <Link href="/verify">verify page</Link>.
            </p>
          </>
        ),
      },
      {
        q: "How long does review take?",
        a: (
          <p>
            An admin reviews each request by hand, so there is no fixed time. You are told in Notifications, and the
            result is on your verify page.
          </p>
        ),
      },
      {
        q: "My request was declined. What now?",
        a: <p>The admin&apos;s note says why. Send a new request with a clearer document or corrected details.</p>,
      },
      {
        q: "I made a mistake in my request.",
        a: <p>Withdraw it from the verify page, then send a corrected one.</p>,
      },
      {
        q: "I graduated years ago and have no IIUC email any more.",
        a: (
          <p>
            Choose &quot;graduate&quot;, give your batch and graduation year, and attach a certificate or transcript.
            You do not need an IIUC mailbox.
          </p>
        ),
      },
      {
        q: "I was verified as a student and have now graduated.",
        a: (
          <p>
            Open the <Link href="/verify">verify page</Link>, choose &quot;I have graduated&quot; and send your
            certificate or transcript. You stay verified while an admin checks it.
          </p>
        ),
      },
      {
        q: "Who can see my documents?",
        a: <p>Only you and admins.</p>,
      },
    ],
  },
  {
    id: "directory",
    title: "People and privacy",
    items: [
      {
        q: "Who can see my profile?",
        a: (
          <p>
            You choose: verified IIUC members, or only you. Visitors who are not signed in see no profiles. Change it any
            time on your{" "}
            <Link href="/profile">profile</Link>.
          </p>
        ),
      },
      {
        q: "Can people see my student ID?",
        a: <p>No. Your student ID is visible only to you and admins.</p>,
      },
      {
        q: "How does search work?",
        a: (
          <p>
            Type a name, skill, company, department or batch. Results are ranked best match first, and a small typo
            still finds people. Search also understands meaning: &quot;lawyer&quot; can find someone who studies
            law, shown after the exact matches. It runs on the same server that stores the site&apos;s data, not
            on another company&apos;s.
          </p>
        ),
      },
      {
        q: "How do I stop others finding me?",
        a: <p>Set your profile visibility to &quot;Only me&quot;. Other members will not find you.</p>,
      },
      {
        q: "Someone is rude, or something looks like a scam.",
        a: (
          <p>
            Use the report link on the member, the job or the event. Only admins read it, and the person is not told.
            What counts is in <Link href="/rules">the rules</Link>.
          </p>
        ),
      },
      {
        q: "How do I delete my account?",
        a: (
          <p>
            At the bottom of your profile, choose <Link href="/profile/delete">Delete your account</Link>. The page says
            what goes and what stays, and asks for your password. It cannot be undone.
          </p>
        ),
      },
    ],
  },
  {
    id: "sessions",
    title: "Mentorship sessions",
    items: [
      {
        q: "What is a session?",
        a: (
          <p>
            A short one-to-one meeting online, of 15, 20 or 30 minutes, with a verified graduate. The graduate adds a
            meeting link when they accept. All times are Bangladesh time.
          </p>
        ),
      },
      {
        q: "How do I ask for one?",
        a: (
          <p>
            Open the profile of a graduate marked &quot;Open to mentor&quot;, choose a free time and a length, say what
            you want to talk about, and add one or two questions.
          </p>
        ),
      },
      {
        q: "What if nobody answers?",
        a: <p>A mentor has 72 hours. After that the request expires and the time opens up again.</p>,
      },
      {
        q: "Can I cancel?",
        a: (
          <p>
            Yes. You can cancel a request or a session from <Link href="/sessions">Mentoring</Link>.
          </p>
        ),
      },
      {
        q: "What happens after a session?",
        a: (
          <p>
            You are both asked whether it took place. The first answer stands, and with no answer it closes after 3 days.
            If it took place, each of you can leave a rating.
          </p>
        ),
      },
      {
        q: "How do I become a mentor?",
        a: (
          <p>
            Verified graduates can turn on mentoring on the <Link href="/sessions">Mentoring</Link> page, set weekly time
            windows and choose a weekly limit. After a session each side can leave feedback.
          </p>
        ),
      },
    ],
  },
  {
    id: "events",
    title: "Events",
    items: [
      {
        q: "Who can create an event?",
        a: (
          <p>
            Any verified member, for all of CSE, their own batch or their own section. An admin checks it before anyone
            else sees it, so send it at least 24 hours before it starts. <Link href="/events/new">Create an event</Link>.
          </p>
        ),
      },
      {
        q: "Who can see an event for my section?",
        a: <p>Your section and the admins. An admin has to read it to approve it, and may be a man or a woman.</p>,
      },
      {
        q: "What happens when an event is full?",
        a: <p>You join a waiting list. When someone leaves, the first in line gets the seat and is told.</p>,
      },
      {
        q: "Can I change an event after it is approved?",
        a: (
          <p>
            You can change the time, place, link and seats, or cancel it. The title, text and audience stay as they were
            approved.
          </p>
        ),
      },
    ],
  },
  {
    id: "jobs",
    title: "Jobs",
    items: [
      { q: "Who can post a job?", a: <p>Verified graduates.</p> },
      {
        q: "How do I apply?",
        a: (
          <p>
            Open a job, add a short message if you like, attach a PDF CV (optional, up to 2 MB) and send. The person
            who posted the job sees your name and message.
          </p>
        ),
      },
      { q: "Who can open my CV?", a: <p>Only you and the person who posted the job.</p> },
      {
        q: "How will I know what happened to my application?",
        a: (
          <p>
            You are told in <Link href="/notifications">Notifications</Link> when an application is shortlisted or not
            taken forward. You can withdraw an application yourself.
          </p>
        ),
      },
    ],
  },
];
