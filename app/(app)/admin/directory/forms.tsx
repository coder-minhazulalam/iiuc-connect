"use client";

import { useActionState, useId } from "react";

import { FileDrop } from "@/components/form/file-drop";
import { Alert } from "@/components/ui/feedback";
import type { DirectoryFormState } from "@/lib/groups/form-state";

import { Field, aria } from "../../field";

import { applyPlacement, correctBatch, importDirectory } from "./actions";

const idle: DirectoryFormState = { status: "idle" };

function Result({ state }: { state: DirectoryFormState }) {
  if (state.status === "idle" || !state.message) return null;
  return (
    <Alert tone={state.status === "done" ? "success" : "danger"}>
      <p>{state.message}</p>
      {state.faults ? (
        <ul className="mt-2 list-disc pl-5">
          {state.faults.map((fault) => (
            <li key={fault}>{fault}</li>
          ))}
        </ul>
      ) : null}
    </Alert>
  );
}

export function ImportForm() {
  const [state, action, pending] = useActionState(importDirectory, idle);
  const id = useId();
  return (
    <form action={action} className="flex flex-col gap-4">
      <Result state={state} />
      <Field
        id={`${id}-file`}
        label="CSV file"
        hint="First row: student_id,full_name,batch,section. Section as 4DM or DM. Up to 5,000 students and 1 MB."
      >
        <FileDrop>
          <input
            id={`${id}-file`}
            name="file"
            type="file"
            required
            accept=".csv,text/csv"
            {...aria(`${id}-file`, undefined, true)}
            className="field px-2 py-2.5 sm:px-4 file:mr-2 sm:file:mr-4 file:rounded-lg file:border-0 file:bg-surface file:px-3 file:py-2 file:text-sm file:font-medium file:text-foreground"
          />
        </FileDrop>
      </Field>
      <button type="submit" disabled={pending} className="button button-primary self-start">
        {pending ? "Uploading…" : "Upload the directory"}
      </button>
    </form>
  );
}

export function ApplyForm({ userId, name }: { userId: string; name: string }) {
  const [state, action, pending] = useActionState(applyPlacement, idle);
  return (
    <form action={action} className="flex flex-col gap-3">
      <Result state={state} />
      <input type="hidden" name="userId" value={userId} />
      <button type="submit" disabled={pending} className="button button-quiet self-start">
        {pending ? "Saving…" : "Use the directory's details"}
        <span className="sr-only"> for {name}</span>
      </button>
    </form>
  );
}

export function BatchForm({ members }: { members: { id: string; label: string }[] }) {
  const [state, action, pending] = useActionState(correctBatch, idle);
  const id = useId();
  return (
    <form action={action} className="flex flex-col gap-4">
      <Result state={state} />
      <Field id={`${id}-member`} label="Member">
        <select id={`${id}-member`} name="userId" required defaultValue="" className="field">
          <option value="" disabled>
            Choose a member
          </option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </Field>
      <Field id={`${id}-batch`} label="Correct batch">
        <input
          id={`${id}-batch`}
          name="batch"
          type="text"
          inputMode="numeric"
          required
          maxLength={3}
          autoComplete="off"
          className="field"
        />
      </Field>
      <Field id={`${id}-reason`} label="Reason" hint="Kept in the log. The member can read it.">
        <input
          id={`${id}-reason`}
          name="reason"
          type="text"
          required
          maxLength={500}
          autoComplete="off"
          {...aria(`${id}-reason`, undefined, true)}
          className="field"
        />
      </Field>
      <button type="submit" disabled={pending} className="button button-primary self-start">
        {pending ? "Saving…" : "Correct the batch"}
      </button>
    </form>
  );
}
