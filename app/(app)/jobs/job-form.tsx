"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";

import { ErrorSummary } from "@/components/form/error-summary";
import { FormSection } from "@/components/form/section";
import type { JobField, JobFormState } from "@/lib/jobs/form-state";
import { JOB_TYPES, JOB_TYPE_LABEL } from "@/lib/jobs/schemas";

import { Field, aria } from "../field";

import { postJob } from "./actions";

const initialState: JobFormState = { status: "idle" };
const DESCRIPTION_MAX = 3000;

/** A graduate posts a job. */
export function JobForm({ today, latest }: { today: string; latest: string }) {
  const [state, formAction, pending] = useActionState(postJob, initialState);
  const id = useId();
  const err = (f: JobField) => state.fieldErrors?.[f]?.[0];
  const chosen = state.values?.jobType ?? "full_time";
  // What has been typed since the last reply; after a reply, the text it sent back.
  const [typed, setTyped] = useState({ since: initialState, length: 0 });
  const length = typed.since === state ? typed.length : (state.values?.description?.length ?? 0);
  const about = aria(`${id}-description`, err("description"), true);

  return (
    <form action={formAction} className="form-card">
      <ErrorSummary
        message={state.message}
        errors={state.fieldErrors}
        fields={[
          ["title", `${id}-title`, "Job title"],
          ["company", `${id}-company`, "Company"],
          ["location", `${id}-location`, "Location"],
          ["jobType", `${id}-type`, "Type"],
          ["description", `${id}-description`, "About the job"],
          ["closesOn", `${id}-closes`, "Closing date"],
        ]}
      />

      <FormSection title="The role" note="What people see in the jobs list.">
        <div className="form-grid">
          <Field id={`${id}-title`} label="Job title" error={err("title")} className="sm:col-span-2">
            <input
              id={`${id}-title`}
              name="title"
              maxLength={120}
              defaultValue={state.values?.title}
              {...aria(`${id}-title`, err("title"), false)}
              className="field"
            />
          </Field>
          <Field id={`${id}-company`} label="Company" error={err("company")}>
            <input
              id={`${id}-company`}
              name="company"
              maxLength={120}
              defaultValue={state.values?.company}
              {...aria(`${id}-company`, err("company"), false)}
              className="field"
            />
          </Field>
          <Field id={`${id}-location`} label="Location" optional error={err("location")}>
            <input
              id={`${id}-location`}
              name="location"
              maxLength={120}
              defaultValue={state.values?.location}
              {...aria(`${id}-location`, err("location"), false)}
              className="field"
            />
          </Field>
        </div>
        <fieldset aria-describedby={err("jobType") ? `${id}-type-error` : undefined}>
          <legend className="mb-2 text-sm font-bold">Type</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {JOB_TYPES.map((t, index) => (
              <label key={t} className="choice">
                <input
                  id={index === 0 ? `${id}-type` : undefined}
                  type="radio"
                  name="jobType"
                  value={t}
                  defaultChecked={chosen === t}
                />
                {JOB_TYPE_LABEL[t]}
              </label>
            ))}
          </div>
          {err("jobType") ? (
            <p id={`${id}-type-error`} className="mt-2 text-sm font-semibold text-danger">
              {err("jobType")}
            </p>
          ) : null}
        </fieldset>
      </FormSection>

      <FormSection title="Details" note="Say what the work is and who it suits.">
        <Field
          id={`${id}-description`}
          label="About the job"
          hint="At least 20 characters."
          error={err("description")}
          aside={
            <span id={`${id}-count`} className="text-sm text-muted tabular-nums">
              {length} of {DESCRIPTION_MAX}
            </span>
          }
        >
          <textarea
            id={`${id}-description`}
            name="description"
            rows={6}
            maxLength={DESCRIPTION_MAX}
            defaultValue={state.values?.description}
            onInput={(event) => setTyped({ since: state, length: event.currentTarget.value.length })}
            {...about}
            aria-describedby={`${about["aria-describedby"]} ${id}-count`}
            className="field py-3"
          />
        </Field>
      </FormSection>

      <FormSection title="Closing date" note="Leave it empty to close the job yourself.">
        <Field
          id={`${id}-closes`}
          label="Last day to apply (optional)"
          optional
          hint="The job closes by itself after this day, Bangladesh time."
          error={err("closesOn")}
        >
          <input
            id={`${id}-closes`}
            name="closesOn"
            type="date"
            min={today}
            max={latest}
            defaultValue={state.values?.closesOn}
            {...aria(`${id}-closes`, err("closesOn"), true)}
            className="field sm:max-w-xs"
          />
        </Field>
      </FormSection>

      <div className="form-footer form-pin">
        <Link href="/jobs" className="button button-quiet">
          Cancel
        </Link>
        <button type="submit" disabled={pending} className="button button-primary">
          {pending ? "Posting…" : "Post this job"}
        </button>
      </div>
    </form>
  );
}
