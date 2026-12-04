import type { Metadata } from "next";
import Link from "next/link";

import { Reveal } from "@/components/motion/primitives";
import { InfoPage } from "@/components/shell/info-page";

export const metadata: Metadata = {
  title: "Rules",
  description: "What we ask of everyone on IIUC Connect, and what happens when someone breaks a rule.",
};

const rules = [
  ["Be who you say you are", "Use your real name and your own documents. One person, one account."],
  ["Be respectful", "No insults, threats or harassment. If someone says no, or does not answer, leave it there."],
  ["No spam and no paid schemes", "Never ask for money for a job, an interview, a session or a place in an event. No selling and no investment offers."],
  ["Post only what is real", "Jobs and events must exist. Close or cancel them when they no longer do."],
  ["Keep section events inside the section", "Do not pass on their place, their link or who is coming. The same goes for anything a member tells you in a session."],
] as const;

export default function RulesPage() {
  return (
    <InfoPage motif="underline" title="The rules" intro="Five rules for everyone here. They apply to admins too.">
      <ol className="mt-14 max-w-3xl">
        {rules.map(([title, body], i) => (
          <Reveal as="li" key={title} delay={i * 50} className="flex gap-5 border-t border-white/12 py-6">
            <span aria-hidden="true" className="text-2xl font-extrabold text-brand tabular-nums">
              {i + 1}
            </span>
            <div>
              <h2 className="text-xl font-bold">{title}</h2>
              <p className="mt-1 text-lg leading-8 text-muted">{body}</p>
            </div>
          </Reveal>
        ))}
      </ol>

      <section aria-labelledby="after-heading" className="mt-14 max-w-3xl">
        <h2 id="after-heading" className="text-2xl font-extrabold sm:text-3xl">
          When someone breaks a rule
        </h2>
        <ul className="mt-4 flex list-disc flex-col gap-3 pl-5 text-lg leading-8 text-muted">
          <li>Use the report link on the member, the job or the event. Only admins read it, and the person is not told.</li>
          <li>An admin reads it. They may close the job, cancel the event or suspend the member.</li>
          <li>A suspended member is told why and whom to ask. An admin can lift it.</li>
          <li>You are told when your report was looked at, but not what was done.</li>
        </ul>
        <p className="mt-6 text-lg leading-8 text-muted">
          If you are in danger, go to the police or the university first. This is a student project and nobody watches
          it day and night.
        </p>
        <p className="mt-6 text-muted">
          What we keep about a report is on the <Link href="/privacy">privacy page</Link>.
        </p>
      </section>
    </InfoPage>
  );
}
