"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";

import { ErrorSummary } from "@/components/form/error-summary";
import { FormSection } from "@/components/form/section";
import type { EventField, EventFormState } from "@/lib/events/form-state";
import { EVENT_TYPES, EVENT_TYPE_LABEL } from "@/lib/events/format";

import { Field, aria } from "../field";

import { cancelEvent, changeEvent, createEvent } from "./actions";

const idle: EventFormState = { status: "idle" };
type Values = NonNullable<EventFormState["values"]>;

const LABELS = [
  ["type", "Kind of event"],
  ["title", "Title"],
  ["topic", "Topic"],
  ["speaker", "Speaker"],
  ["description", "What will happen"],
  ["startsAt", "Starts"],
  ["endsAt", "Ends"],
  ["place", "Place"],
  ["link", "Online link"],
  ["seats", "Seats"],
  ["audience", "Who it is for"],
] as const satisfies readonly (readonly [EventField, string])[];

const summaryFields = (id: string) => LABELS.map(([name, label]) => [name, `${id}-${name}`, label] as const);

/** When, where and how many: the part that may also change after approval. */
function WhenAndWhere({ id, values, state }: { id: string; values: Values; state: EventFormState }) {
  const err = (f: EventField) => state.fieldErrors?.[f]?.[0];
  const input = (name: EventField, props: React.ComponentProps<"input">, hint = false) => (
    <input id={`${id}-${name}`} name={name} defaultValue={values[name]} {...aria(`${id}-${name}`, err(name), hint)} className="field" {...props} />
  );
  return (
    <>
      <div className="form-grid">
        <Field id={`${id}-startsAt`} label="Starts" error={err("startsAt")}>
          {input("startsAt", { type: "datetime-local", required: true })}
        </Field>
        <Field id={`${id}-endsAt`} label="Ends" error={err("endsAt")}>
          {input("endsAt", { type: "datetime-local", required: true })}
        </Field>
      </div>
      <Field id={`${id}-place`} label="Place" optional error={err("place")}>
        {input("place", { maxLength: 200 })}
      </Field>
      <Field
        id={`${id}-link`}
        label="Online link"
        optional
        error={err("link")}
        hint="Starts with https://. Only people who are going can see it."
      >
        {input("link", { type: "url", maxLength: 300 }, true)}
      </Field>
      <Field
        id={`${id}-seats`}
        label="Seats"
        optional
        error={err("seats")}
        hint="Leave it empty for no limit. When it is full, others join a waiting list."
      >
        {input("seats", { inputMode: "numeric", maxLength: 4 }, true)}
      </Field>
    </>
  );
}

export type AudienceChoice = { value: "community" | "batch" | "section"; label: string; unavailable?: string };

export function EventForm({ audiences, initial, admin }: { audiences: AudienceChoice[]; initial: Values; admin: boolean }) {
  const [state, formAction, pending] = useActionState(createEvent, idle);
  const id = useId();
  const values = state.values ?? initial;
  const [type, setType] = useState(initial.type ?? "gathering");
  const err = (f: EventField) => state.fieldErrors?.[f]?.[0];

  return (
    <form action={formAction} className="form-card">
      <ErrorSummary message={state.message} errors={state.fieldErrors} fields={summaryFields(id)} />

      <FormSection title="What" note="This part cannot be changed after it is approved.">
        <fieldset>
          <legend className="mb-2 text-sm font-bold">Kind of event</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {EVENT_TYPES.map((t, i) => (
              <label key={t} className="choice">
                <input
                  id={i === 0 ? `${id}-type` : undefined}
                  type="radio"
                  name="type"
                  value={t}
                  defaultChecked={(values.type ?? "gathering") === t}
                  onChange={() => setType(t)}
                />
                {t === "other" ? "Something else" : EVENT_TYPE_LABEL[t]}
              </label>
            ))}
          </div>
        </fieldset>
        <Field id={`${id}-title`} label="Title" error={err("title")}>
          <input
            id={`${id}-title`} name="title" required maxLength={120} defaultValue={values.title}
            {...aria(`${id}-title`, err("title"), false)} className="field"
          />
        </Field>
        {type === "workshop" ? (
          <div className="form-grid">
            <Field id={`${id}-topic`} label="Topic" error={err("topic")}>
              <input
                id={`${id}-topic`} name="topic" required maxLength={120} defaultValue={values.topic}
                {...aria(`${id}-topic`, err("topic"), false)} className="field"
              />
            </Field>
            <Field id={`${id}-speaker`} label="Speaker" error={err("speaker")}>
              <input
                id={`${id}-speaker`} name="speaker" required maxLength={120} defaultValue={values.speaker}
                {...aria(`${id}-speaker`, err("speaker"), false)} className="field"
              />
            </Field>
          </div>
        ) : null}
        <Field id={`${id}-description`} label="What will happen" hint="At least 20 characters." error={err("description")}>
          <textarea
            id={`${id}-description`} name="description" rows={6} required maxLength={3000} defaultValue={values.description}
            {...aria(`${id}-description`, err("description"), true)} className="field py-3"
          />
        </Field>
      </FormSection>

      <FormSection
        title="When and where"
        note={`Bangladesh time. ${admin ? "Start at least an hour from now." : "Start at least 24 hours from now, so an admin has time to check it."} You can change this part later.`}
      >
        <WhenAndWhere id={id} values={values} state={state} />
      </FormSection>

      <FormSection title="Who it is for" note="Nobody else can see it. This cannot be changed after it is approved.">
        <fieldset aria-describedby={`${id}-audience-note${err("audience") ? ` ${id}-audience-error` : ""}`}>
          <legend className="sr-only">Who it is for</legend>
          <div className="grid gap-3">
            {audiences.map((a, i) => (
              <div key={a.value} className="flex flex-col gap-1">
                <label className={`choice ${a.unavailable ? "cursor-not-allowed opacity-70" : ""}`}>
                  <input
                    id={i === 0 ? `${id}-audience` : undefined}
                    type="radio"
                    name="audience"
                    value={a.value}
                    disabled={!!a.unavailable}
                    defaultChecked={(values.audience ?? "community") === a.value && !a.unavailable}
                  />
                  {a.label}
                </label>
                {a.unavailable ? <p className="text-sm text-muted">{a.unavailable}</p> : null}
              </div>
            ))}
          </div>
          {err("audience") ? (
            <p id={`${id}-audience-error`} className="mt-2 text-sm font-semibold text-danger">
              {err("audience")}
            </p>
          ) : null}
        </fieldset>
        <p id={`${id}-audience-note`} className="text-sm leading-6 text-muted">
          {admin
            ? "Your own events are published at once."
            : "An admin reads every event before anyone else sees it. That includes events for a section, and the admin may be a man or a woman."}
        </p>
      </FormSection>

      <div className="form-footer form-pin">
        <Link href="/events" className="button button-quiet">
          Cancel
        </Link>
        <button type="submit" disabled={pending} className="button button-primary">
          {pending ? "Sending…" : admin ? "Publish" : "Send for approval"}
        </button>
      </div>
    </form>
  );
}

export function ChangeForm({ eventId, initial }: { eventId: string; initial: Values }) {
  const [state, formAction, pending] = useActionState(changeEvent, idle);
  const id = useId();
  return (
    <form action={formAction} className="flex flex-col gap-5 pt-3">
      <input type="hidden" name="eventId" value={eventId} />
      <ErrorSummary message={state.message} errors={state.fieldErrors} fields={summaryFields(id)} />
      <WhenAndWhere id={id} values={state.values ?? initial} state={state} />
      <p className="text-sm text-muted">Everyone going or waiting is told when the time, place or link changes.</p>
      <button type="submit" disabled={pending} className="button button-primary self-start">
        {pending ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}

/** An organiser just confirms; an admin cancelling someone else's event writes why. */
export function CancelForm({ eventId, needsReason, waiting }: { eventId: string; needsReason: boolean; waiting: boolean }) {
  const [state, formAction, pending] = useActionState(cancelEvent, idle);
  const id = useId();
  return (
    <form action={formAction} className="flex flex-col gap-3 pt-2">
      <input type="hidden" name="eventId" value={eventId} />
      <p className="text-sm leading-6 text-muted">
        {waiting ? "It will not be checked or shown to anyone." : "Everyone going or waiting is told."} It cannot be undone.
      </p>
      {needsReason ? (
        <Field id={`${id}-note`} label="Reason" hint="The organiser will see it. Others will not.">
          <textarea
            id={`${id}-note`} name="note" rows={2} required maxLength={500} defaultValue={state.values?.note}
            {...aria(`${id}-note`, undefined, true)} className="field py-3"
          />
        </Field>
      ) : null}
      {state.message ? (
        <p role="alert" className="text-sm font-semibold text-danger">
          {state.message}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className="button button-quiet min-h-11 self-start px-4 text-sm">
        {pending ? "Cancelling…" : waiting ? "Yes, withdraw it" : "Yes, cancel this event"}
      </button>
    </form>
  );
}
