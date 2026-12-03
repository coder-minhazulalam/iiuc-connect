"use client";

import Link from "next/link";
import { useActionState, useId } from "react";

import { ErrorSummary } from "@/components/form/error-summary";
import { FormSection } from "@/components/form/section";
import type { ProfileFormState } from "@/lib/profile/form-state";
import {
  MAX_SKILLS,
  VISIBILITY_LABELS,
  VISIBILITY_OPTIONS,
} from "@/lib/profile/schema";

import { Field, aria, optionalTag } from "../field";

import { saveProfile } from "./actions";

export type ProfileValues = {
  fullName: string;
  headline: string;
  bio: string;
  jobTitle: string;
  company: string;
  location: string;
  industry: string;
  skills: string;
  linkedinUrl: string;
  portfolioUrl: string;
  githubUrl: string;
  visibility: (typeof VISIBILITY_OPTIONS)[number];
};

const initialState: ProfileFormState = { status: "idle" };

export function ProfileForm({
  initial,
  nameLocked,
}: {
  initial: ProfileValues;
  nameLocked: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    saveProfile,
    initialState,
  );
  const id = useId();
  const errors = state.fieldErrors ?? {};
  // After a failed save, show what the member typed rather than the saved copy.
  const value = <K extends keyof ProfileValues>(key: K): ProfileValues[K] =>
    (state.values?.[key] as ProfileValues[K] | undefined) ?? initial[key];

  return (
    <form action={formAction} className="form-card">
      <ErrorSummary
        message={state.message}
        errors={state.fieldErrors}
        fields={[
          ["fullName", `${id}-name`, "Full name"],
          ["headline", `${id}-headline`, "Headline"],
          ["jobTitle", `${id}-job`, "Job title"],
          ["company", `${id}-company`, "Company"],
          ["location", `${id}-loc`, "City"],
          ["industry", `${id}-industry`, "Industry"],
          ["skills", `${id}-skills`, "Skills"],
          ["bio", `${id}-bio`, "About you"],
          ["linkedinUrl", `${id}-li`, "LinkedIn address"],
          ["githubUrl", `${id}-gh`, "GitHub address"],
          ["portfolioUrl", `${id}-pf`, "Portfolio or personal site"],
          ["visibility", `${id}-visibility`, "Who can find you"],
        ]}
      />

      {nameLocked ? null : (
        <FormSection title="Your name" note="You can change it until your affiliation is verified.">
        <Field
          id={`${id}-name`}
          label="Full name"
          hint="Once your affiliation is verified, your name is fixed."
          error={errors.fullName?.[0]}
        >
          <input
            id={`${id}-name`}
            name="fullName"
            type="text"
            required
            maxLength={120}
            autoComplete="name"
            defaultValue={value("fullName")}
            {...aria(`${id}-name`, errors.fullName?.[0], true)}
            className="field"
          />
        </Field>
        </FormSection>
      )}

      <FormSection title="Work" note="What you do now and where.">
        <div className="form-grid">
      <Field
        className="sm:col-span-2"
        id={`${id}-headline`}
        label="Headline"
        hint="One line, for example: Backend engineer at Acme."
        error={errors.headline?.[0]}
      >
        <input
          id={`${id}-headline`}
          name="headline"
          type="text"
          maxLength={160}
          defaultValue={value("headline")}
          {...aria(`${id}-headline`, errors.headline?.[0], true)}
          className="field"
        />
      </Field>

        <Field id={`${id}-job`} label="Job title" error={errors.jobTitle?.[0]}>
          <input
            id={`${id}-job`}
            name="jobTitle"
            type="text"
            maxLength={120}
            autoComplete="organization-title"
            defaultValue={value("jobTitle")}
            {...aria(`${id}-job`, errors.jobTitle?.[0], false)}
            className="field"
          />
        </Field>
        <Field id={`${id}-company`} label="Company" error={errors.company?.[0]}>
          <input
            id={`${id}-company`}
            name="company"
            type="text"
            maxLength={120}
            autoComplete="organization"
            defaultValue={value("company")}
            {...aria(`${id}-company`, errors.company?.[0], false)}
            className="field"
          />
        </Field>
        <Field id={`${id}-loc`} label="City" error={errors.location?.[0]}>
          <input
            id={`${id}-loc`}
            name="location"
            type="text"
            maxLength={120}
            autoComplete="address-level2"
            defaultValue={value("location")}
            {...aria(`${id}-loc`, errors.location?.[0], false)}
            className="field"
          />
        </Field>
        <Field id={`${id}-industry`} label="Industry" error={errors.industry?.[0]}>
          <input
            id={`${id}-industry`}
            name="industry"
            type="text"
            maxLength={80}
            defaultValue={value("industry")}
            {...aria(`${id}-industry`, errors.industry?.[0], false)}
            className="field"
          />
        </Field>
        </div>
      </FormSection>

      <FormSection title="About you" note="Skills and a short introduction help people find you.">
      <Field
        id={`${id}-skills`}
        label="Skills"
        hint={`Separate with commas. Up to ${MAX_SKILLS}.`}
        error={errors.skills?.[0]}
      >
        <input
          id={`${id}-skills`}
          name="skills"
          type="text"
          defaultValue={value("skills")}
          {...aria(`${id}-skills`, errors.skills?.[0], true)}
          className="field"
        />
      </Field>

      <Field id={`${id}-bio`} label="About you" error={errors.bio?.[0]}>
        <textarea
          id={`${id}-bio`}
          name="bio"
          rows={5}
          maxLength={2000}
          defaultValue={value("bio")}
          {...aria(`${id}-bio`, errors.bio?.[0], false)}
          className="field py-3"
        />
      </Field>

      </FormSection>

      <FormSection title="Links" note="All optional. Job posters can open them from your profile.">
      <Field
        id={`${id}-li`}
        label="LinkedIn address"
        aside={optionalTag}
        hint={<><span className="sr-only">Optional. </span>Starts with https://linkedin.com/</>}
        error={errors.linkedinUrl?.[0]}
      >
        <input
          id={`${id}-li`}
          name="linkedinUrl"
          type="url"
          maxLength={300}
          autoComplete="off"
          spellCheck={false}
          defaultValue={value("linkedinUrl")}
          {...aria(`${id}-li`, errors.linkedinUrl?.[0], true)}
          className="field"
        />
      </Field>

      <Field
        id={`${id}-gh`}
        label="GitHub address"
        aside={optionalTag}
        hint={<><span className="sr-only">Optional. </span>Starts with https://github.com/</>}
        error={errors.githubUrl?.[0]}
      >
        <input
          id={`${id}-gh`}
          name="githubUrl"
          type="url"
          maxLength={300}
          autoComplete="off"
          spellCheck={false}
          defaultValue={value("githubUrl")}
          {...aria(`${id}-gh`, errors.githubUrl?.[0], true)}
          className="field"
        />
      </Field>

      <Field
        id={`${id}-pf`}
        label="Portfolio or personal site"
        aside={optionalTag}
        hint={<><span className="sr-only">Optional. </span>A full address starting with https://</>}
        error={errors.portfolioUrl?.[0]}
      >
        <input
          id={`${id}-pf`}
          name="portfolioUrl"
          type="url"
          maxLength={300}
          autoComplete="off"
          spellCheck={false}
          defaultValue={value("portfolioUrl")}
          {...aria(`${id}-pf`, errors.portfolioUrl?.[0], true)}
          className="field"
        />
      </Field>
      </FormSection>

      <FormSection title="Who can find you" note="You can change this at any time." group>
        <div className="flex flex-col gap-3">
          {VISIBILITY_OPTIONS.map((option, index) => (
            <label key={option} className="choice items-start">
              <input
                id={index === 0 ? `${id}-visibility` : undefined}
                type="radio"
                name="visibility"
                value={option}
                required
                defaultChecked={value("visibility") === option}
                className="mt-0.5"
              />
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-bold">
                  {VISIBILITY_LABELS[option].title}
                </span>
                <span className="text-sm font-medium text-muted">
                  {VISIBILITY_LABELS[option].detail}
                </span>
              </span>
            </label>
          ))}
          {errors.visibility?.[0] ? (
            <p className="text-sm font-semibold text-danger">{errors.visibility[0]}</p>
          ) : null}
        </div>
      </FormSection>

      <div className="form-footer form-pin">
        <p className="text-sm text-muted sm:mr-auto">Nothing changes until you save.</p>
        <Link href="/profile" className="button button-quiet">
          Cancel
        </Link>
        <button type="submit" disabled={pending} className="button button-primary">
          {pending ? "Saving…" : "Save profile"}
        </button>
      </div>
    </form>
  );
}
