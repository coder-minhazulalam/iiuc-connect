"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef } from "react";

import { Alert } from "@/components/ui/feedback";
import { REASONS, type ReportFormState, type ReportKind } from "@/lib/moderation/report";

import { Field, aria } from "../field";

import { sendReport } from "./actions";

const idle: ReportFormState = { status: "idle" };

export function ReportForm({
  kind,
  targetId,
  back,
}: {
  kind: ReportKind;
  targetId: string;
  back: { href: string; text: string };
}) {
  const [state, action, pending] = useActionState(sendReport, idle);
  const id = useId();
  const sent = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The form is gone, so the keyboard and a screen reader start from the answer.
    if (state.status === "sent") sent.current?.focus();
  }, [state.status]);

  if (state.status === "sent") {
    return (
      <div ref={sent} tabIndex={-1} className="flex flex-col gap-5 outline-none">
        <Alert tone="success" title="Your report was sent.">
          An admin will read it. We tell you when they have looked at it, but not what they did.
        </Alert>
        <Link href={back.href}>{back.text}</Link>
      </div>
    );
  }

  const reasonError = state.fieldErrors?.reason;
  const noteError = state.fieldErrors?.note;
  return (
    <form action={action} className="flex flex-col gap-6">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="targetId" value={targetId} />
      {state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      <p className="text-muted">
        Not sure? <Link href="/rules">Read the rules</Link>.
      </p>
      <fieldset aria-describedby={reasonError ? `${id}-why-error` : undefined}>
        <legend className="mb-2 text-sm font-bold">What is wrong?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.entries(REASONS).map(([value, label]) => (
            <label key={value} className="choice">
              <input type="radio" name="reason" value={value} required defaultChecked={state.values?.reason === value} />
              {label}
            </label>
          ))}
        </div>
        {reasonError ? (
          <p id={`${id}-why-error`} className="mt-2 text-sm font-semibold text-danger">
            {reasonError}
          </p>
        ) : null}
      </fieldset>
      <Field
        id={`${id}-note`}
        label="What happened"
        hint="Optional, unless you chose “Something else”. Up to 1,000 characters."
        error={noteError}
      >
        <textarea
          id={`${id}-note`}
          name="note"
          rows={4}
          maxLength={1000}
          defaultValue={state.values?.note}
          {...aria(`${id}-note`, noteError, true)}
          className="field py-3"
        />
      </Field>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <button type="submit" disabled={pending} className="button button-primary">
          {pending ? "Sending…" : "Send report"}
        </button>
        <Link href={back.href}>{back.text}</Link>
      </div>
    </form>
  );
}
