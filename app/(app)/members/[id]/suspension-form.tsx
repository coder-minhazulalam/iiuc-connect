"use client";

import { useActionState, useId } from "react";

import type { SuspensionFormState } from "@/lib/moderation/suspension";

import { Field, aria } from "../../field";

import { liftSuspension, suspendMember } from "./admin-actions";

const idle: SuspensionFormState = { status: "idle" };

/** One text and one button: suspends the member, or lifts the suspension. */
export function SuspensionForm({ userId, name, suspended }: { userId: string; name: string; suspended: boolean }) {
  const [state, action, pending] = useActionState(suspended ? liftSuspension : suspendMember, idle);
  const id = useId();
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="userId" value={userId} />
      <Field
        id={`${id}-reason`}
        label={suspended ? "Why it is lifted" : "Reason"}
        hint={suspended ? "Kept in the record. Only admins read it." : "The member reads this. Name nobody who complained."}
        error={state.message}
      >
        <textarea
          id={`${id}-reason`}
          name="reason"
          rows={3}
          required
          maxLength={500}
          defaultValue={state.reason}
          {...aria(`${id}-reason`, state.message, true)}
          className="field py-3"
        />
      </Field>
      {state.message ? (
        <p role="alert" className="sr-only">
          {state.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className={`button self-start ${suspended ? "button-primary" : "button-quiet border-danger text-danger"}`}
      >
        {pending ? "Saving…" : suspended ? "Lift the suspension" : "Suspend this member"}
        <span className="sr-only">: {name}</span>
      </button>
    </form>
  );
}
