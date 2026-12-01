import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Portrait } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert, Skeleton } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { memberLine } from "@/lib/directory/format";
import { VISIBILITY_LABELS } from "@/lib/profile/schema";
import { createClient } from "@/lib/supabase/server";
import { isVerified } from "@/lib/verification/status";

import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Your profile" };

/** Why each missing field is worth adding, in the product's own terms. */
const TIPS: Record<string, string> = {
  Headline: "One line under your name, the first thing people read.",
  About: "A few sentences on what you do and what you can help with.",
  Skills: "Search matches skills, so this is how people find you.",
  "Job title": "Shown on your card in the directory.",
  Company: "Shown on your card in the directory.",
  City: "Helps people find someone near them.",
  Industry: "Tells people which field you work in.",
  LinkedIn: "A link to your work history.",
  GitHub: "Lets a job poster see your code.",
  Portfolio: "Lets a job poster see your work.",
};

export default function ProfilePage({ searchParams }: PageProps<"/profile">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-3xl rounded-2xl" />}>
      <Profile searchParams={searchParams} />
    </Suspense>
  );
}

async function Profile({
  searchParams,
}: Pick<PageProps<"/profile">, "searchParams">) {
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user) redirect("/sign-in?next=/profile");

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "id, full_name, headline, bio, job_title, company, location, industry, skills, linkedin_url, portfolio_url, github_url, visibility, verification_status, affiliation, department, batch, graduation_year, updated_at",
    )
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    return <Alert tone="danger">We could not load your profile. Refresh the page to try again.</Alert>;
  }

  const verified = isVerified(profile.verification_status);

  // The form is asked for; otherwise the page shows the profile as it is.
  if (params.edit === "1") {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <PageHeader
          title="Edit your profile"
          description={
            verified
              ? "Your name, department and batch come from your verified details and cannot be changed here."
              : undefined
          }
        />
        {/* Keyed on the save time so the form remounts with the saved values. */}
        <ProfileForm
          key={profile.updated_at}
          nameLocked={verified}
          initial={{
            fullName: profile.full_name,
            headline: profile.headline ?? "",
            bio: profile.bio ?? "",
            jobTitle: profile.job_title ?? "",
            company: profile.company ?? "",
            location: profile.location ?? "",
            industry: profile.industry ?? "",
            skills: profile.skills.join(", "),
            linkedinUrl: profile.linkedin_url ?? "",
            portfolioUrl: profile.portfolio_url ?? "",
            githubUrl: profile.github_url ?? "",
            visibility: profile.visibility,
          }}
        />
        <Link href="/profile">Cancel and go back to your profile</Link>
      </div>
    );
  }

  const details: { label: string; value: string | null }[] = [
    { label: "Headline", value: profile.headline },
    { label: "About", value: profile.bio },
    { label: "Skills", value: profile.skills.join(", ") || null },
    { label: "Job title", value: profile.job_title },
    { label: "Company", value: profile.company },
    { label: "City", value: profile.location },
    { label: "Industry", value: profile.industry },
    { label: "LinkedIn", value: profile.linkedin_url },
    { label: "GitHub", value: profile.github_url },
    { label: "Portfolio", value: profile.portfolio_url },
  ];
  const filled = details.filter((d) => d.value);
  const missing = details.filter((d) => !d.value);
  const ratio = filled.length / details.length;
  const graduate = profile.affiliation === "alumni";
  const visibility = VISIBILITY_LABELS[profile.visibility];

  return (
    <div className="grid items-start gap-x-12 gap-y-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <Portrait id={profile.id} name={profile.full_name} className="max-w-48 lg:max-w-none" />

      <div className="flex min-w-0 flex-col gap-6">
        {params.saved === "1" ? <Alert tone="success">Profile saved.</Alert> : null}

        <div className="flex flex-col gap-3">
          <PageHeader title={profile.full_name || "Your profile"} />
          {verified ? (
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="brand" icon="shield-check">
                Verified
              </Badge>
              <p className="text-muted">{memberLine(profile)}</p>
            </div>
          ) : (
            <Alert tone="info" title="Not in the directory yet">
              Other members can find you once your IIUC affiliation is verified.{" "}
              <Link href="/verify">Verify your affiliation</Link>
            </Alert>
          )}
          <div className="flex flex-wrap items-center gap-4">
            <LinkButton href="/profile?edit=1">Edit profile</LinkButton>
            {verified ? (
              <Link href={`/members/${profile.id}`}>See your profile as other members see it</Link>
            ) : null}
          </div>
        </div>

        {/* How complete the profile is, and the next thing worth adding, with the reason. */}
        <Card className="flex flex-col gap-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-extrabold">Profile strength</h2>
            <p className="text-sm font-semibold text-muted tabular-nums">
              {filled.length} of {details.length} added
            </p>
          </div>
          <div
            role="progressbar"
            aria-label="Profile strength"
            aria-valuemin={0}
            aria-valuemax={details.length}
            aria-valuenow={filled.length}
            className="h-2.5 overflow-hidden rounded-full bg-white/10"
          >
            <div
              style={{ transform: `scaleX(${ratio})` }}
              className="h-full origin-left rounded-full bg-accent [animation:meter-in_900ms_var(--ease-out)_backwards]"
            />
          </div>
          {missing.length > 0 ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {missing.slice(0, 6).map((item) => (
                <Card as="li" key={item.label} interactive padded={false} className="flex items-start gap-3 bg-background p-4">
                  <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border border-white/25">
                    <Icon name="plus" className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <Link
                      href="/profile?edit=1"
                      className="font-bold text-foreground no-underline after:absolute after:inset-0"
                    >
                      Add {item.label.toLowerCase()}
                    </Link>
                    <p className="mt-1 text-sm text-muted">{TIPS[item.label]}</p>
                  </div>
                </Card>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-2 font-semibold text-brand">
              <Icon name="check" className="size-5" />
              Everything is filled in. Check it still reads well.
            </p>
          )}
        </Card>

        {filled.length > 0 ? (
          <dl className="flex flex-col border-t border-border">
            {filled.map((d) => (
              <div key={d.label} className="grid gap-1 border-b border-border py-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
                <dt className="text-sm font-semibold text-muted">{d.label}</dt>
                <dd className="break-words whitespace-pre-line">{d.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        <ul className="grid gap-4 md:grid-cols-3">
          <Card as="li" className="flex flex-col gap-2">
            <Icon name="user" className="size-6 text-brand" />
            <h2 className="text-lg font-bold">Who can see you</h2>
            <p className="font-semibold">{visibility.title}</p>
            <p className="text-sm text-muted">{visibility.detail}</p>
            <Link href="/profile?edit=1" className="mt-auto pt-2 text-sm">
              Change this
            </Link>
          </Card>
          <Card as="li" className="flex flex-col gap-2">
            <Icon name="shield-check" className="size-6 text-brand" />
            <h2 className="text-lg font-bold">Verification</h2>
            <p className="font-semibold">{verified ? "Verified" : "Not verified yet"}</p>
            <p className="text-sm text-muted">
              {verified
                ? "Your name, department and batch come from your verified details."
                : "Send your details and a document, and an admin will check them."}
            </p>
            <Link href="/verify" className="mt-auto pt-2 text-sm">
              {verified ? "See your verification" : "Verify your affiliation"}
            </Link>
          </Card>
          <Card as="li" className="flex flex-col gap-2">
            <Icon name="calendar" className="size-6 text-brand" />
            <h2 className="text-lg font-bold">Sessions</h2>
            <p className="font-semibold">{!verified ? "After verification" : graduate ? "Offer your time" : "Ask for advice"}</p>
            <p className="text-sm text-muted">
              {!verified
                ? "Sessions open once you are verified."
                : graduate
                  ? "Set weekly time windows so students can ask for a session."
                  : "Pick a graduate marked Open to mentor and ask for 15, 20 or 30 minutes."}
            </p>
            <Link href={verified && !graduate ? "/directory" : "/sessions"} className="mt-auto pt-2 text-sm">
              {verified && !graduate ? "Find a mentor" : "Open Sessions"}
            </Link>
          </Card>
        </ul>
      </div>
    </div>
  );
}
