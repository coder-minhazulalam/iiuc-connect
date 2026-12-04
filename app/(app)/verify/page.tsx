import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert, Skeleton } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { sectionCode } from "@/lib/groups/section";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { formatDay } from "@/lib/ui/format";
import { DOCUMENT_KIND_LABELS, EVIDENCE_MAX_BYTES } from "@/lib/verification/claim";

import { withdrawClaim } from "./actions";
import { ClaimForm } from "./claim-form";

export const metadata: Metadata = { title: "Verify your affiliation" };

export default function VerifyPage({ searchParams }: PageProps<"/verify">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-2xl rounded-2xl" />}>
      <VerifyContent searchParams={searchParams} />
    </Suspense>
  );
}

async function VerifyContent({ searchParams }: Pick<PageProps<"/verify">, "searchParams">) {
  const params = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/verify");

  const supabase = await createClient();
  const [{ data: profile }, { data: requests }] = await Promise.all([
    supabase
      .from("profiles")
      .select("verification_status, full_name, affiliation, department, batch")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("verification_requests")
      .select(
        "status, claimed_affiliation, claimed_student_id, claimed_department, claimed_batch, claimed_section_letter, claimed_section_gender, claimed_graduation_year, review_notes, created_at, verification_documents(kind)",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1),
  ]);

  if (!profile) {
    return <Alert tone="danger">We could not load your account. Refresh the page to try again.</Alert>;
  }
  if (profile.verification_status === "suspended") return <Suspended />;

  const latest = requests?.[0];
  const sent = latest ? (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      <Item label="You said you are">
        {latest.claimed_affiliation === "alumni" ? "A graduate" : "A current student"}
      </Item>
      <Item label="Student ID">{latest.claimed_student_id}</Item>
      <Item label="Department">{latest.claimed_department}</Item>
      <Item label="Batch">{latest.claimed_batch}</Item>
      {latest.claimed_section_letter && latest.claimed_section_gender ? (
        <Item label="Section">{sectionCode(latest.claimed_section_letter, latest.claimed_section_gender)}</Item>
      ) : null}
      {latest.claimed_graduation_year ? <Item label="Graduated">{latest.claimed_graduation_year}</Item> : null}
      <Item label="Document">
        {latest.verification_documents.map((d) => DOCUMENT_KIND_LABELS[d.kind]).join(", ") || "None attached"}
      </Item>
      <Item label="Sent on">{formatDay(latest.created_at)}</Item>
    </dl>
  ) : null;
  const withdraw = (
    <form action={withdrawClaim} className="flex flex-col gap-2">
      <button type="submit" className="button button-quiet self-start">
        Withdraw this request
      </button>
      <p className="text-sm text-muted">Made a mistake? Withdraw it and send a corrected one.</p>
    </form>
  );

  switch (profile.verification_status) {
    case "unverified":
      return (
        <Page title="Confirm your email first">
          <p className="leading-7 text-muted">
            We can only look at your IIUC details once your email address is
            confirmed. Open the link we emailed you, then come back.
          </p>
          <BackLink />
        </Page>
      );

    case "email_verified":
      return (
        <Page
          title="Verify your IIUC affiliation"
          intro="Tell us who you are and send a photo or scan of your student ID card, certificate or transcript. An admin checks that the document matches the details you give."
          step={0}
          wide
        >
          {latest?.status === "rejected" ? (
            <Alert tone="warn">
              Your last request was not approved
              {latest.review_notes ? `: ${latest.review_notes}` : "."} You can
              send a new one below.
            </Alert>
          ) : null}
          <div className="rounded-xl border border-border bg-background p-5">
            <p className="font-bold">Have these ready</p>
            <ul className="cascade mt-3 grid gap-2 text-muted sm:grid-cols-2">
              {[
                "Your student ID",
                "Your batch and section, for example 55 and 4DM",
                "Your graduation year, if you have graduated",
                `A photo or scan of your student ID card, certificate or transcript (JPG, PNG, WebP or PDF, up to ${EVIDENCE_MAX_BYTES / 1024 / 1024} MB)`,
              ].map((item) => (
                <li key={item} className="flex gap-2">
                  <Icon name="check" className="mt-1 size-4 shrink-0 text-brand" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-muted">
              Only you and admins can see what you send. No IIUC mailbox is needed.{" "}
              <Link href="/help#verification">More about verification</Link>
            </p>
          </div>
          <ClaimForm defaultName={profile.full_name} />
        </Page>
      );

    case "affiliation_pending":
      return (
        <Page
          title="Your request is being reviewed"
          intro="An admin will check it. We tell you in Notifications when they have."
          step={1}
        >
          {sent}
          {withdraw}
        </Page>
      );

    default: {
      const student = profile.verification_status === "verified_student";
      if (student && latest?.status === "pending") {
        return (
          <Page
            title="Your graduation is being checked"
            intro="You stay verified as a student until an admin has checked it. We tell you in Notifications when they have."
          >
            {sent}
            {withdraw}
            <BackLink />
          </Page>
        );
      }
      const refused =
        student && latest?.status === "rejected" && latest.claimed_affiliation === "alumni" ? (
          <Alert tone="warn">
            Your graduation was not approved{latest.review_notes ? `: ${latest.review_notes}` : "."} You are still
            verified as a student and can send it again.
          </Alert>
        ) : null;
      if (student && params.graduated !== undefined) {
        const { data: kept } = await supabase
          .from("profile_private")
          .select("student_id")
          .eq("user_id", user.id)
          .maybeSingle();
        return (
          <Page
            title="Tell us you graduated"
            intro="Send your certificate or transcript. You stay verified as a student while an admin checks it. Then you can mentor students and post jobs."
            wide
          >
            {refused}
            <ClaimForm
              defaultName={profile.full_name}
              graduating={{ studentId: kept?.student_id ?? null, batch: profile.batch }}
            />
            <Link href="/verify" className="self-start">
              Back
            </Link>
          </Page>
        );
      }
      return (
        <Page title="You are verified" step={2}>
          {refused}
          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <Item label="Status">
              {profile.affiliation === "alumni" ? "IIUC graduate" : "IIUC student"}
            </Item>
            {profile.department ? (
              <Item label="Department">{profile.department}</Item>
            ) : null}
            {profile.batch ? <Item label="Batch">{profile.batch}</Item> : null}
          </dl>
          <div className="flex flex-col gap-3 border-t border-border pt-6">
            <p className="font-bold">What you can do now</p>
            <ul className="cascade grid gap-2 sm:grid-cols-3">
              {(
                [
                  ["/directory", "users", "Find a member"],
                  ["/sessions", "calendar", profile.affiliation === "alumni" ? "Offer your time" : "Ask for a session"],
                  ["/jobs", "briefcase", profile.affiliation === "alumni" ? "Post or browse jobs" : "Browse jobs"],
                ] as const
              ).map(([href, icon, label]) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="flex min-h-14 items-center gap-3 rounded-xl border border-border bg-background px-4 font-semibold text-foreground no-underline transition-colors duration-200 hover:bg-white/[0.06]"
                  >
                    <Icon name={icon} className="size-5 text-brand" />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          {student ? (
            <div className="flex flex-col items-start gap-3 border-t border-border pt-6">
              <p className="font-bold">Have you graduated?</p>
              <p className="text-muted">
                Graduates can mentor students and post jobs. Your batch and section stay the same.
              </p>
              <LinkButton href="/verify?graduated=1" variant="quiet" icon="arrow-right">
                I have graduated
              </LinkButton>
            </div>
          ) : null}
          <BackLink />
        </Page>
      );
    }
  }
}

/** All that a suspended member gets: every other page sends them here. */
async function Suspended() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_suspension").maybeSingle();
  if (error) console.error("suspension reason failed:", error.code);
  const contact = publicEnv.NEXT_PUBLIC_CONTACT_EMAIL;
  return (
    <Page
      title="Your account is suspended"
      intro={data ? `Since ${formatDay(data.since)}. Other members cannot find you, and you cannot use the site.` : undefined}
    >
      {data ? (
        <div className="flex flex-col gap-1">
          <h2 className="font-bold">Reason</h2>
          <p className="break-words whitespace-pre-line">{data.reason}</p>
        </div>
      ) : (
        <Alert tone="danger">We could not load the reason. Refresh the page to try again.</Alert>
      )}
      <p className="text-muted">
        Your open requests, coming sessions and events were cancelled, and your jobs were closed.
      </p>
      <div className="flex flex-col gap-1 border-t border-border pt-6">
        <h2 className="font-bold">Is this a mistake?</h2>
        <p className="break-words text-muted">
          {contact ? (
            <>
              Write to <a href={`mailto:${contact}`}>{contact}</a> from the address you signed up with.
            </>
          ) : (
            "Speak to one of the people who run IIUC Connect."
          )}{" "}
          An admin can lift the suspension.
        </p>
      </div>
    </Page>
  );
}

const PROGRESS = ["Send your details", "Admin review", "Verified"] as const;

function Page({
  title,
  intro,
  step,
  wide = false,
  children,
}: {
  title: string;
  intro?: string;
  /** Which of the three stages this status is at; none before the email is confirmed. */
  step?: 0 | 1 | 2;
  /** For the claim form, which is its own card and needs room for titles beside the fields. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`mx-auto flex w-full flex-col gap-6 ${wide ? "max-w-4xl" : "max-w-2xl"}`}>
      {step === 2 ? (
        <span
          aria-hidden="true"
          className="beacon flex size-18 items-center justify-center rounded-full bg-accent text-on-brand"
        >
          <Icon name="shield-check" className="size-9" />
        </span>
      ) : null}
      <PageHeader title={title} description={intro} />
      {step === undefined ? null : (
        <ol aria-label="Progress" className="steps-line grid grid-cols-3 gap-2 pt-2">
          {PROGRESS.map((label, i) => (
            <li
              key={label}
              aria-current={i === step ? "step" : undefined}
              data-reached={i <= step ? "" : undefined}
              className={`flex flex-col gap-2 border-t-4 border-border pt-3 text-sm font-semibold ${
                i < step || (i === step && step === 2)
                  ? "text-brand"
                  : i === step
                    ? "text-foreground"
                    : "text-muted"
              }`}
            >
              {label}
            </li>
          ))}
        </ol>
      )}
      {wide ? children : <Card className="flex flex-col gap-6">{children}</Card>}
    </div>
  );
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-medium break-words">{children}</dd>
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/dashboard" className="self-start">
      Back to Home
    </Link>
  );
}
