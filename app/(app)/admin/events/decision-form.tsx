"use client";

import { useActionState, useId } from "react";

import type { EventFormState } from "@/lib/events/form-state";

import { Field, aria } from "../../field";

import { decideEvent } from "./actions";

const idle: EventFormState = { status: "idle" };

export function EventDecisionForm({ eventId, title }: { eventId: string; title: string }) {
  const [state, formAction, pending] = useActionState(decideEvent, idle);
  const id = useId();
  return (
    <form action={formAction} className="flex flex-col gap-4 border-t border-border pt-5">
      <input type="hidden" name="eventId" value={eventId} />
      <Field id={`${id}-note`} label="Reason" hint="Required when you reject. The organiser will see it." error={state.message}>
        <textarea
          id={`${id}-note`} name="note" rows={2} maxLength={500} defaultValue={state.values?.note}
          {...aria(`${id}-note`, state.message, true)} className="field py-3"
        />
      </Field>
      {state.message ? <p role="alert" className="sr-only">{state.message}</p> : null}
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="submit" name="decision" value="approve" disabled={pending} className="button button-primary">
          Approve <span className="sr-only">{title}</span>
        </button>
        <button type="submit" name="decision" value="reject" disabled={pending} className="button button-quiet border-danger text-danger">
          Reject <span className="sr-only">{title}</span>
        </button>
      </div>
    </form>
  );
}
