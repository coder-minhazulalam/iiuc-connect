"use client";

import Link from "next/link";
import { useActionState, useId } from "react";

import type { DeleteFormState } from "@/lib/auth/delete-account";

import { Field, aria } from "../../field";

import { deleteAccount } from "./actions";

const idle: DeleteFormState = { status: "idle" };

export function DeleteForm({ email }: { email: string | null }) {
  const [state, action, pending] = useActionState(deleteAccount, idle);
  const id = useId();
  return (
    <form action={action} className="flex flex-col gap-5">
      {/* Tells a password manager which account this is. */}
      <input type="text" name="username" autoComplete="username" defaultValue={email ?? ""} readOnly hidden />
      <Field
        id={`${id}-password`}
        label="Your password"
        hint="So that nobody else can do this on a phone you left open."
        error={state.message}
      >
        <input
          id={`${id}-password`}
          name="password"
          type="password"
          required
          maxLength={72}
          autoComplete="current-password"
          {...aria(`${id}-password`, state.message, true)}
          className="field min-h-13"
        />
      </Field>
      {state.message ? (
        <p role="alert" className="sr-only">
          {state.message}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <button type="submit" disabled={pending} className="button button-quiet border-danger text-danger">
          {pending ? "Deleting…" : "Delete my account"}
        </button>
        <Link href="/profile">Keep my account</Link>
      </div>
      <p className="text-sm text-muted">
        Forgot your password? <Link href="/forgot-password">Reset it</Link> first.
      </p>
    </form>
  );
}
