"use client";

import { useActionState, useId, useState } from "react";

import { ErrorSummary } from "@/components/form/error-summary";
import { FileDrop } from "@/components/form/file-drop";
import { FormSection } from "@/components/form/section";
import {
  DEPARTMENT,
  DOCUMENT_KINDS,
  DOCUMENT_KIND_LABELS,
  EVIDENCE_MAX_BYTES,
} from "@/lib/verification/claim";
import type { ClaimFormState } from "@/lib/verification/form-state";

import { Field, aria } from "../field";

import { submitClaim } from "./actions";

const initialState: ClaimFormState = { status: "idle" };

/** `graduating` is a verified student's record: what it holds was checked once and is not asked again. */
export function ClaimForm({
  defaultName,
  graduating,
}: {
  defaultName: string;
  graduating?: { studentId: string | null; batch: string | null };
}) {
  const [state, formAction, pending] = useActionState(
    submitClaim,
    initialState,
  );
  const id = useId();
  const values = state.values ?? {};
  const errors = state.fieldErrors ?? {};
  // Kept in state so the graduation-year field follows the choice.
  const [affiliation, setAffiliation] = useState(graduating ? "alumni" : (values.affiliation ?? "student"));

  return (
    <form action={formAction} className="form-card">
      <ErrorSummary
        message={state.message}
        errors={state.fieldErrors}
        fields={[
          ["fullName", `${id}-name`, "Full name"],
          ["affiliation", `${id}-affiliation`, "I am"],
          ["studentId", `${id}-sid`, "Student ID"],
          ["batch", `${id}-batch`, "Batch"],
          ["section", `${id}-section`, "Section"],
          ["graduationYear", `${id}-year`, "Year you graduated"],
          ["documentKind", `${id}-kind`, "Document"],
          ["document", `${id}-file`, "Photo or scan"],
        ]}
      />

      {graduating ? null : (
      <FormSection title="About you" note="Use your name as it appears on your document.">
      <Field
        id={`${id}-name`}
        label="Full name"
        hint="As it appears on your document."
        hintHidden
        error={errors.fullName?.[0]}
      >
        <input
          id={`${id}-name`}
          name="fullName"
          type="text"
          required
          maxLength={120}
          autoComplete="name"
          defaultValue={values.fullName ?? defaultName}
          {...aria(`${id}-name`, errors.fullName?.[0], true)}
          className="field"
        />
      </Field>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-bold">I am</legend>
        <div className="form-grid gap-3">
          {(
            [
              ["student", "A current student"],
              ["alumni", "A graduate"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="choice">
              <input
                id={value === "student" ? `${id}-affiliation` : undefined}
                type="radio"
                name="affiliation"
                value={value}
                required
                checked={affiliation === value}
                onChange={() => setAffiliation(value)}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
        {errors.affiliation?.[0] ? (
          <p className="text-sm font-semibold text-danger">{errors.affiliation[0]}</p>
        ) : null}
      </fieldset>
      </FormSection>
      )}

      <FormSection
        title="Your studies"
        note={
          graduating
            ? "Your name, student ID, batch and section stay as they are."
            : `IIUC Connect is open to ${DEPARTMENT} students and graduates for now. The graduation year is asked only of graduates.`
        }
      >
        <div className="form-grid">
      {graduating?.studentId ? null : (
      <Field
        id={`${id}-sid`}
        label="Student ID"
        error={errors.studentId?.[0]}
      >
        <input
          id={`${id}-sid`}
          name="studentId"
          type="text"
          required
          maxLength={20}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          defaultValue={values.studentId}
          {...aria(`${id}-sid`, errors.studentId?.[0], false)}
          className="field"
        />
      </Field>
      )}

      {graduating?.batch ? null : (
        <Field id={`${id}-batch`} label="Batch" error={errors.batch?.[0]}>
          <input
            id={`${id}-batch`}
            name="batch"
            type="text"
            inputMode="numeric"
            required
            maxLength={3}
            autoComplete="off"
            defaultValue={values.batch}
            {...aria(`${id}-batch`, errors.batch?.[0], false)}
            className="field"
          />
        </Field>
      )}
      {graduating ? null : (
        <Field
          id={`${id}-section`}
          label="Section"
          optional={affiliation === "alumni"}
          hint="As on your routine, for example 4DM. Only you, admins and your section's group can see it."
          hintBelow
          error={errors.section?.[0]}
        >
          <input
            id={`${id}-section`}
            name="section"
            type="text"
            required={affiliation === "student"}
            maxLength={4}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            defaultValue={values.section}
            {...aria(`${id}-section`, errors.section?.[0], true)}
            className="field"
          />
        </Field>
      )}

      {affiliation === "alumni" ? (
        <Field
          id={`${id}-year`}
          label="Year you graduated"
          error={errors.graduationYear?.[0]}
        >
          <input
            id={`${id}-year`}
            name="graduationYear"
            type="text"
            inputMode="numeric"
            pattern="[0-9]{4}"
            required
            maxLength={4}
            autoComplete="off"
            defaultValue={values.graduationYear}
            {...aria(`${id}-year`, errors.graduationYear?.[0], false)}
            className="field"
          />
        </Field>
      ) : null}
        </div>
      </FormSection>

      <FormSection title="Your document" note="Only you and IIUC Connect admins can see it.">
      <Field
        id={`${id}-kind`}
        label="Document"
        error={errors.documentKind?.[0]}
      >
        <select
          id={`${id}-kind`}
          name="documentKind"
          required
          defaultValue={values.documentKind ?? (graduating ? "certificate" : "student_id_card")}
          {...aria(`${id}-kind`, errors.documentKind?.[0], false)}
          className="field"
        >
          {DOCUMENT_KINDS.filter((kind) => !graduating || kind !== "student_id_card").map((kind) => (
            <option key={kind} value={kind}>
              {DOCUMENT_KIND_LABELS[kind]}
            </option>
          ))}
        </select>
      </Field>

      <Field
        id={`${id}-file`}
        label="Photo or scan"
        hint={
          <>
            {`JPG, PNG, WebP or PDF, up to ${EVIDENCE_MAX_BYTES / 1024 / 1024} MB.${state.status === "error" ? " Choose the file again." : ""}`}
            <span className="sr-only"> Only you and IIUC Connect admins can see it.</span>
          </>
        }
        error={errors.document?.[0]}
      >
        <FileDrop>
        <input
          id={`${id}-file`}
          name="document"
          type="file"
          required
          accept="image/jpeg,image/png,image/webp,application/pdf"
          {...aria(`${id}-file`, errors.document?.[0], true)}
          className="field px-2 py-2.5 sm:px-4 file:mr-2 sm:file:mr-4 file:rounded-lg file:border-0 file:bg-surface file:px-3 file:py-2 file:text-sm file:font-medium file:text-foreground"
        />
        </FileDrop>
      </Field>

      </FormSection>

      <div className="form-footer form-pin">
        <button type="submit" disabled={pending} className="button button-primary">
          {pending ? "Sending…" : "Send for review"}
        </button>
      </div>
    </form>
  );
}
