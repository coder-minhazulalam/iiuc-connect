"use client";

import { useActionState, useId } from "react";

import type { NoteFormState } from "@/lib/moderation/note";

import { Field, aria } from "./field";

const idle: NoteFormState = { status: "idle" };

/** For admins: one text and one button. Suspend, lift, close a job, close a report. */
export function NoteForm({
  action: run,
  id: subject,
  label,
  hint,
  button,
  about,
  danger = false,
}: {
  action: (previous: NoteFormState, formData: FormData) => Promise<NoteFormState>;
  /** What it is done to. */
  id: string;
  label: string;
  hint: string;
  button: string;
  /** Read out after the button's words, so buttons in a list differ. */
  about: string;
  danger?: boolean;
}) {
  const [state, action, pending] = useActionState(run, idle);
  const id = useId();
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={subject} />
      <Field id={`${id}-reason`} label={label} hint={hint} error={state.message}>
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
        className={`button self-start ${danger ? "button-quiet border-danger text-danger" : "button-primary"}`}
      >
        {pending ? "Saving…" : button}
        <span className="sr-only">: {about}</span>
      </button>
    </form>
  );
}
