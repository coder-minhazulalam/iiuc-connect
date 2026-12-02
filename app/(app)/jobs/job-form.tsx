"use client";

import { useActionState, useId } from "react";

import { ErrorSummary } from "@/components/form/error-summary";
import type { JobField, JobFormState } from "@/lib/jobs/form-state";
import { JOB_TYPES, JOB_TYPE_LABEL } from "@/lib/jobs/schemas";

import { Field, aria } from "../field";

import { postJob } from "./actions";

const initialState: JobFormState = { status: "idle" };

/** A graduate posts a job. */
export function JobForm() {
  const [state, formAction, pending] = useActionState(postJob, initialState);
  const id = useId();
  const err = (f: JobField) => state.fieldErrors?.[f]?.[0];
  const chosen = state.values?.jobType ?? "full_time";

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <ErrorSummary
        message={state.message}
        errors={state.fieldErrors}
        fields={[
          ["title", `${id}-title`, "Job title"],
          ["company", `${id}-company`, "Company"],
          ["location", `${id}-location`, "Location"],
          ["jobType", `${id}-type`, "Type"],
          ["description", `${id}-description`, "About the job"],
        ]}
      />

      <div className="form-section">
        <h2 className="form-title">The role</h2>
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
          <Field id={`${id}-location`} label="Location (optional)" error={err("location")}>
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
      </div>

      <div className="form-section">
        <h2 className="form-title">Details</h2>
        <Field
          id={`${id}-description`}
          label="About the job"
          hint="At least 20 characters. Say what the work is and who it suits."
          error={err("description")}
        >
          <textarea
            id={`${id}-description`}
            name="description"
            rows={6}
            maxLength={3000}
            defaultValue={state.values?.description}
            {...aria(`${id}-description`, err("description"), true)}
            className="field py-3"
          />
        </Field>
      </div>

      <div className="form-footer">
        <button type="submit" disabled={pending} className="button button-primary">
          {pending ? "Posting…" : "Post this job"}
        </button>
      </div>
    </form>
  );
}
