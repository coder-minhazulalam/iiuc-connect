import type { Metadata } from "next";

import { Headline, Reveal } from "@/components/motion/primitives";
import { InfoPage } from "@/components/shell/info-page";
import { faqGroups } from "@/components/content/faq-data";
import { FaqList } from "@/components/ui/faq";

export const metadata: Metadata = {
  title: "Help and questions",
  description:
    "Answers about verification, finding people, mentorship sessions, jobs and your privacy on IIUC Connect.",
};

export default function HelpPage() {
  return (
    <InfoPage
      motif="bubble"
      title="Help and questions"
      intro="Short answers, in the order you are likely to need them. Pick a topic on the left, or read straight down."
    >
      <div className="mt-16 grid gap-12 lg:grid-cols-[14rem_1fr] lg:gap-16">
        <nav aria-label="Topics" className="lg:sticky lg:top-28 lg:self-start">
          <ul className="cascade flex flex-wrap gap-2 lg:flex-col lg:gap-1">
            {faqGroups.map((group) => (
              <li key={group.id}>
                <a
                  href={`#${group.id}`}
                  className="pill inline-flex min-h-11 items-center rounded-full border border-white/20 px-4 text-sm font-semibold text-foreground no-underline hover:bg-white/10 lg:w-full lg:border-transparent"
                >
                  {group.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex flex-col gap-16">
          {faqGroups.map((group) => (
            <section key={group.id} id={group.id} aria-labelledby={`${group.id}-heading`} className="scroll-mt-28">
              <Headline id={`${group.id}-heading`} className="text-2xl font-extrabold sm:text-3xl">
                {group.title}
              </Headline>
              <Reveal delay={100} className="mt-6">
                <FaqList items={group.items} />
              </Reveal>
            </section>
          ))}
        </div>
      </div>
    </InfoPage>
  );
}
