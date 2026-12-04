import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { DEFAULT_SIGNED_IN_PATH } from "@/lib/auth/schemas";
import { getCurrentUser } from "@/lib/auth/session";

import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Create an account" };

export default function SignUpPage() {
  return (
    <>
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold tracking-tight">
          Create an account
        </h1>
        <p className="leading-7 text-muted">
          An account is the first step. After you confirm your email, we check
          that you are an IIUC student or graduate.
        </p>
      </div>
      <Suspense fallback={<AuthForm mode="sign-up" />}>
        <SignUpForm />
      </Suspense>
      <div className="border-t border-border pt-5">
        <p className="font-bold">What happens next</p>
        <ol className="mt-3 flex flex-col gap-3 text-sm leading-6 text-muted">
          {[
            "Confirm your email. We send you a link.",
            "Send your student ID, batch, section and a photo or scan of a document. CSE only for now.",
            "An admin checks it. Then Network, Mentoring, Events and Jobs open up.",
          ].map((step, i) => (
            <li key={step} className="flex gap-3">
              <span
                aria-hidden="true"
                className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-extrabold text-on-brand tabular-nums"
              >
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-muted">
          Read <Link href="/about">how verification works</Link> or the <Link href="/privacy">privacy page</Link>.
        </p>
      </div>
    </>
  );
}

async function SignUpForm() {
  if (await getCurrentUser()) {
    redirect(DEFAULT_SIGNED_IN_PATH);
  }

  return <AuthForm mode="sign-up" />;
}
