import type { Metadata } from "next";
import Link from "next/link";

import { InfoPage } from "@/components/shell/info-page";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

/** Any address that does not exist. Offers the ways back rather than a dead end. */
export default function NotFound() {
  return (
    <InfoPage
      motif="broken"
      title="That page is not here"
      intro="The address may have a typo, or the page may have moved. These are good places to start."
    >
      <p aria-hidden="true" className="pointer-events-none mt-10 text-[9rem] leading-none font-extrabold text-leaf/20 select-none sm:text-[14rem]">
        404
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <LinkButton href="/" className="rounded-full">
          Back to the home page
        </LinkButton>
        <LinkButton href="/directory" variant="quiet" className="rounded-full">
          Find a member
        </LinkButton>
        <LinkButton href="/jobs" variant="quiet" className="rounded-full">
          See jobs
        </LinkButton>
      </div>
      <p className="mt-8 text-muted">
        Still lost? <Link href="/help">Read the questions</Link> or <Link href="/sign-in">sign in</Link>.
      </p>
    </InfoPage>
  );
}
