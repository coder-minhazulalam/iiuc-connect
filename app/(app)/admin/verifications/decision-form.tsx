"use client";

import { useActionState, useId, useState } from "react";

import type { DecisionFormState } from "@/lib/verification/form-state";

import { decideClaim } from "./actions";

const initialState: DecisionFormState = { status: "idle" };

export type ClaimDocument = { id: string; label: string; href: string | null };

/**
 * The documents and the decision for one request. Approving is the trust gate, so it takes an
 * opened document and then a second step that names the member (D-052).
 */
export function DecisionForm({
  requestId,
  name,
  studentId,
  documents,
}: {
  requestId: string;
  name: string;
  studentId: string;
  documents: ClaimDocument[];
}) {
  const [state, formAction, pending] = useActionState(
    decideClaim,
    initialState,
  );
  const id = useId();
  // Held here, because the form is reset after every save, also one that failed.
  const [notes, setNotes] = useState("");
  const [opened, setOpened] = useState(false);
  const [step, setStep] = useState<"choose" | "unopened" | "confirm">("choose");
  const openable = documents.some((d) => d.href);

  function markOpened() {
    setOpened(true);
    setStep((s) => (s === "unopened" ? "choose" : s));
  }

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="requestId" value={requestId} />

      <ul className="mb-2 flex flex-col gap-2">
        {documents.map((document) => (
          <li key={document.id}>
            {document.href ? (
              <a
                href={document.href}
                target="_blank"
                rel="noreferrer"
                onClick={markOpened}
                onAuxClick={markOpened}
              >
                {document.label} (opens in a new tab)
              </a>
            ) : (
              <span className="text-danger">{document.label} could not be loaded</span>
            )}
          </li>
        ))}
        {documents.length === 0 ? <li className="text-danger">No document attached</li> : null}
      </ul>

      {state.message ? (
        <p
          role="alert"
          className="rounded-xl border border-danger px-4 py-3 text-sm leading-6 text-danger"
        >
          {state.message}
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-notes`} className="text-sm font-medium">
          Note to the member
        </label>
        <textarea
          id={`${id}-notes`}
          name="notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={2}
          maxLength={1000}
          aria-describedby={`${id}-notes-hint`}
          className="field py-3"
        />
        <p id={`${id}-notes-hint`} className="text-sm text-muted">
          Required when you reject. The member will see it.
        </p>
      </div>

      {step === "unopened" ? (
        <p role="alert" className="text-sm font-semibold text-warn">
          {openable
            ? "Open the document first, then approve."
            : "No document could be loaded, so this cannot be approved. Reload the page, or reject with a note."}
        </p>
      ) : null}

      {step === "confirm" ? (
        <div role="group" aria-labelledby={`${id}-confirm`} className="flex flex-col gap-3 rounded-xl border border-brand p-4">
          <p id={`${id}-confirm`} className="font-semibold break-words">
            Approve {name}, student ID {studentId}?
          </p>
          <p className="text-sm text-muted">
            They become a verified member and other members can find them. There is no undo on this page.
          </p>
          <input type="hidden" name="confirmed" value="yes" />
          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="submit" name="decision" value="approve" disabled={pending} className="button button-primary">
              {pending ? "Approving…" : "Yes, approve"}
            </button>
            <button type="button" disabled={pending} onClick={() => setStep("choose")} className="button button-quiet">
              Go back
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            key="approve"
            type="button"
            disabled={pending}
            onClick={() => setStep(opened ? "confirm" : "unopened")}
            className="button button-primary"
          >
            Approve
          </button>
          <button
            key="reject"
            type="submit"
            name="decision"
            value="reject"
            disabled={pending}
            className="button button-quiet border-danger text-danger"
          >
            Reject
          </button>
        </div>
      )}
    </form>
  );
}
