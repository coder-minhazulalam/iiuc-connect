"use client";

import Link from "next/link";
import { useEffect } from "react";

import { InfoPage } from "@/components/shell/info-page";

/**
 * What shows when a page fails on our side. Says so plainly, offers a retry, and gives a reference
 * number (the server's digest) to quote if it keeps happening.
 */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest =
    typeof error === "object" && error !== null && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : null;

  return (
    <InfoPage title="Something went wrong" intro="That was a problem on our side, not yours. Trying again often fixes it.">
      <div className="mt-10 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => retry()} className="button button-primary rounded-full">
          Try again
        </button>
        <Link href="/" className="button button-quiet rounded-full no-underline">
          Back to the home page
        </Link>
      </div>
      {digest ? <p className="mt-8 text-sm text-muted">Reference: {digest}</p> : null}
    </InfoPage>
  );
}
