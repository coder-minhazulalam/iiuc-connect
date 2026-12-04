import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Alert, Skeleton } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { audienceFilter } from "@/lib/events/audience";
import { WEEKDAYS } from "@/lib/mentorship/schemas";
import { formatDhaka } from "@/lib/mentorship/time";
import { createClient } from "@/lib/supabase/server";
import { isVerified } from "@/lib/verification/status";

import { EVENT_COLUMNS, EventCard } from "../events/event-card";
import { ReportLink } from "../report/report-link";

import { cancelRequest, markOutcome, removeRule } from "./actions";
import { FeedbackForm } from "./feedback-form";
import { MentorProfileForm } from "./mentor-profile-form";
import { RespondForm } from "./respond-form";
import { RuleForm } from "./rule-form";

export const metadata: Metadata = { title: "Mentoring" };

// Fixed messages looked up by code, so nothing from the URL is shown as text.
const NOTICES = {
  requested: "Request sent. The mentor has 72 hours to answer.",
  accepted: "Request accepted.",
  declined: "Request declined.",
  cancelled: "Cancelled.",
  closed: "Saved. Thank you for saying how it went.",
  already: "This session was already closed, so that answer stands.",
  rated: "Thank you. Your rating is saved.",
  saved: "Mentor profile saved.",
  rule: "Window added. Slots will appear in a moment.",
  ruleRemoved: "Window removed.",
} as const;

const LOAD_ERROR = "We could not load this. Reload the page.";

const STATUS_TEXT: Record<string, string> = {
  pending: "Waiting for an answer",
  accepted: "Accepted",
  declined: "Declined",
  expired: "Expired",
  cancelled: "Cancelled",
  scheduled: "Scheduled",
  completed: "Completed",
  no_show: "Did not take place",
};

const STATUS_TONE: Record<string, string> = {
  pending: "border-warn text-warn",
  accepted: "border-transparent bg-accent text-on-brand",
  scheduled: "border-transparent bg-accent text-on-brand",
  completed: "border-transparent bg-accent text-on-brand",
  declined: "border-danger text-danger",
  no_show: "border-danger text-danger",
};

/** A status pill; the same tones as the shared Badge, keyed by request or session status. */
function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center self-start rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        STATUS_TONE[status] ?? "border-transparent bg-surface-2 text-foreground"
      }`}
    >
      {STATUS_TEXT[status] ?? status}
    </span>
  );
}

function CancelButton({ requestId, label }: { requestId: string; label: string }) {
  return (
    <form action={cancelRequest}>
      <input type="hidden" name="requestId" value={requestId} />
      <button type="submit" className="button button-quiet min-h-11 px-4 text-sm">
        {label}
      </button>
    </form>
  );
}

function MeetingLink({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="button button-primary self-start"
    >
      Join the meeting (opens in a new tab)
    </a>
  );
}

export default function SessionsPage({ searchParams }: PageProps<"/sessions">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-3xl rounded-2xl" />}>
      <Sessions searchParams={searchParams} />
    </Suspense>
  );
}

async function Sessions({
  searchParams,
}: Pick<PageProps<"/sessions">, "searchParams">) {
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user) redirect("/sign-in?next=/sessions");

  const supabase = await createClient();
  const nowMs = new Date().getTime();
  // Row Level Security lets an admin read every row, so "yours" has to be asked for (D-052).
  const myRequestsOrSessions = `mentor_id.eq.${user.id},mentee_id.eq.${user.id}`;

  const [mentor, rules, requests, sessions, feedback, me] = await Promise.all([
    supabase
      .from("mentor_profiles")
      .select("expertise_areas, bio, max_sessions_per_week, accepting_requests")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("mentor_availability_rules")
      .select("id, weekday, start_time, end_time")
      .eq("mentor_id", user.id)
      .order("weekday")
      .order("start_time"),
    supabase
      .from("mentorship_requests")
      .select(
        "id, status, mentee_id, mentor_id, duration_minutes, goal, question_1, question_2, meeting_url, expires_at, slot:mentor_slots(starts_at), mentee:profiles!mentorship_requests_mentee_id_fkey(full_name), mentor:profiles!mentorship_requests_mentor_id_fkey(full_name)",
      )
      .or(myRequestsOrSessions)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("sessions")
      .select(
        "id, status, mentor_id, mentee_id, starts_at, duration_minutes, meeting_url, outcome_at, closed_by, request_id",
      )
      .or(myRequestsOrSessions)
      .order("starts_at", { ascending: false })
      .limit(50),
    supabase
      .from("session_feedback")
      .select("session_id, reviewer_id, reviewee_id, rating, comment")
      .or(`reviewer_id.eq.${user.id},reviewee_id.eq.${user.id}`),
    supabase
      .from("profiles")
      .select("affiliation, verification_status")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  for (const [name, result] of Object.entries({
    mentor,
    rules,
    requests,
    sessions,
    feedback,
    me,
  })) {
    if (result.error) console.error(`sessions page: ${name} failed:`, result.error.code);
  }

  const { data: groups } = await supabase.rpc("my_groups").maybeSingle();
  const workshops = await supabase
    .from("events")
    .select(EVENT_COLUMNS)
    .or(audienceFilter(groups))
    .eq("status", "approved")
    .eq("type", "workshop")
    .gt("ends_at", new Date().toISOString())
    .order("starts_at")
    .limit(3);
  if (workshops.error) console.error("sessions page: workshops failed:", workshops.error.code);

  if (me.data?.verification_status === "suspended") redirect("/verify");
  const verified = !!me.data && isVerified(me.data.verification_status);
  const isMentor = verified && me.data?.affiliation === "alumni";

  const allRequests = requests.data ?? [];
  const asMentee = allRequests.filter((r) => r.mentee_id === user.id);
  const asMentor = allRequests.filter((r) => r.mentor_id === user.id);
  const byId = new Map(allRequests.map((r) => [r.id, r]));
  // Once its session has ended, a request has nothing left to join or cancel.
  const scheduled = new Set(
    (sessions.data ?? [])
      .filter((s) => s.status === "scheduled" && nowMs < new Date(s.starts_at).getTime() + s.duration_minutes * 60000)
      .map((s) => s.request_id),
  );
  const live = asMentor.filter((r) => r.status === "pending" || scheduled.has(r.id));
  const allFeedback = feedback.data ?? [];

  const noticeKey = (Object.keys(NOTICES) as (keyof typeof NOTICES)[]).find(
    (key) => params[key] !== undefined,
  );
  const notice = noticeKey ? NOTICES[noticeKey] : undefined;
  const problem = params.problem !== undefined;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <PageHeader motif="meet"
        title="Mentoring"
        description={
          isMentor
            ? "Teach a workshop, or meet one to one for 15, 20 or 30 minutes. Students ask for a time you have set below, and you accept or decline. All times are Bangladesh time."
            : "Learn in a workshop, or meet a verified IIUC graduate one to one for 15, 20 or 30 minutes. You ask for a time, the graduate accepts or declines. All times are Bangladesh time."
        }
      />

      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {problem ? <Alert tone="danger">That did not work. Reload the page and try again.</Alert> : null}

      <section aria-labelledby="workshops-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1">
          <h2 id="workshops-heading" className="text-xl font-semibold">
            Upcoming workshops
          </h2>
          <span className="flex flex-wrap gap-x-5">
            <Link href="/events?show=workshops">All workshops</Link>
            {verified ? <Link href="/events/new">Run a workshop</Link> : null}
          </span>
        </div>
        {workshops.error ? (
          <p role="alert" className="text-danger">
            {LOAD_ERROR}
          </p>
        ) : workshops.data.length === 0 ? (
          <p className="text-muted">No workshops are planned yet.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {workshops.data.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </ul>
        )}
      </section>

      <h2 className="text-xl font-semibold">One to one</h2>
      <ol aria-label="How a session works" className="journey cascade grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(isMentor
          ? [
              ["A student asks", "They pick one of your free times and say what they want to talk about."],
              ["You answer", "You have 72 hours to accept or decline. Then the time opens up again."],
              ["You meet", "You add a meeting link when you accept."],
              ["You both reflect", "Afterwards each side can leave a short piece of feedback."],
            ]
          : [
              ["You ask", "Pick a free time, a length, and say what you want to talk about."],
              ["They answer", "The graduate has 72 hours to accept or decline. Then the time opens up again."],
              ["You meet", "The graduate adds a meeting link when they accept."],
              ["You both reflect", "Afterwards each side can leave a short piece of feedback."],
            ]
        ).map(([title, body], i) => (
          <li key={title} className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
            <span
              aria-hidden="true"
              className="grid size-8 place-items-center rounded-full bg-accent text-sm font-extrabold text-on-brand tabular-nums"
            >
              {i + 1}
            </span>
            <p className="font-bold">{title}</p>
            <p className="text-sm leading-6 text-muted">{body}</p>
          </li>
        ))}
      </ol>

      <section aria-labelledby="mine-heading" className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 sm:p-7">
        <h2 id="mine-heading" className="text-xl font-semibold">
          Your requests
        </h2>
        {requests.error ? (
          <p role="alert" className="text-danger">
            {LOAD_ERROR}
          </p>
        ) : asMentee.length === 0 ? (
          <p className="leading-7 text-muted">
            You have not asked for a session yet.{" "}
            {verified ? (
              <>
                Find a graduate in the <Link href="/directory">Network page</Link>{" "}
                and open their page to see their open times.
              </>
            ) : (
              <>
                Mentoring is for verified members.{" "}
                <Link href="/verify">Verify your affiliation</Link>
              </>
            )}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {asMentee.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 rounded-2xl bg-background p-4 sm:p-5">
                <p className="font-semibold">
                  {r.slot ? formatDhaka(r.slot.starts_at) : "Time no longer available"}
                </p>
                <p className="break-words">
                  With {r.mentor?.full_name || "a graduate"} · {r.duration_minutes} minutes
                </p>
                <StatusBadge status={r.status} />
                {r.status === "pending" ? (
                  <>
                    <p className="text-sm text-muted">Expires {formatDhaka(r.expires_at)}</p>
                    <CancelButton requestId={r.id} label="Cancel request" />
                  </>
                ) : null}
                {r.status === "accepted" && scheduled.has(r.id) ? (
                  <>
                    {r.meeting_url ? <MeetingLink url={r.meeting_url} /> : null}
                    <CancelButton requestId={r.id} label="Cancel session" />
                  </>
                ) : null}
                {r.status === "declined" ? (
                  <p className="text-sm text-muted">
                    The graduate could not take this one. Try another time.
                  </p>
                ) : null}
                {r.status === "expired" ? (
                  <p className="text-sm text-muted">
                    There was no answer within 72 hours, so the time was released.
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="sessions-heading" className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 sm:p-7">
        <h2 id="sessions-heading" className="text-xl font-semibold">
          Your sessions
        </h2>
        {sessions.error ? (
          <p role="alert" className="text-danger">
            {LOAD_ERROR}
          </p>
        ) : (sessions.data ?? []).length === 0 ? (
          <p className="leading-7 text-muted">Accepted requests become sessions here.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {(sessions.data ?? []).map((s) => {
              const request = byId.get(s.request_id);
              const iAmMentor = s.mentor_id === user.id;
              const other = iAmMentor
                ? request?.mentee?.full_name || "a verified member"
                : request?.mentor?.full_name || "a graduate";
              const ended =
                nowMs >= new Date(s.starts_at).getTime() + s.duration_minutes * 60000;
              const mine = allFeedback.find(
                (f) => f.session_id === s.id && f.reviewer_id === user.id,
              );
              const theirs = allFeedback.find(
                (f) => f.session_id === s.id && f.reviewee_id === user.id,
              );
              return (
                <li key={s.id} className="flex flex-col gap-2 rounded-2xl bg-background p-4 sm:p-5">
                  <p className="font-semibold">{formatDhaka(s.starts_at)}</p>
                  <p className="break-words">
                    With {other} · {s.duration_minutes} minutes
                  </p>
                  <StatusBadge status={s.status} />
                  {s.status === "scheduled" && !ended ? <MeetingLink url={s.meeting_url} /> : null}
                  {s.status === "scheduled" && ended ? (
                    <div className="flex flex-wrap gap-3">
                      {(["completed", "no_show"] as const).map((outcome) => (
                        <form action={markOutcome} key={outcome}>
                          <input type="hidden" name="sessionId" value={s.id} />
                          <input type="hidden" name="outcome" value={outcome} />
                          <button
                            type="submit"
                            className="button button-quiet min-h-11 px-4 text-sm"
                          >
                            {outcome === "completed" ? "It took place" : "It did not take place"}
                          </button>
                        </form>
                      ))}
                    </div>
                  ) : null}
                  {s.status === "scheduled" && ended ? (
                    <p className="text-sm text-muted">
                      Either of you can answer. With no answer it closes 3 days after it ended.
                    </p>
                  ) : null}
                  {s.status === "no_show" ? (
                    <p className="text-sm text-muted">
                      {s.closed_by === user.id ? "You" : other} said it did not take place.
                    </p>
                  ) : null}
                  {s.status === "completed" && !s.closed_by ? (
                    <p className="text-sm text-muted">Nobody said how it went, so it closed by itself.</p>
                  ) : null}
                  {s.status === "completed" && !mine ? <FeedbackForm sessionId={s.id} /> : null}
                  {mine ? (
                    <p className="text-sm break-words">
                      Your rating: {mine.rating} of 5{mine.comment ? ` · ${mine.comment}` : ""}
                    </p>
                  ) : null}
                  {theirs ? (
                    <p className="text-sm break-words">
                      Their rating: {theirs.rating} of 5
                      {theirs.comment ? ` · ${theirs.comment}` : ""}
                    </p>
                  ) : s.status === "completed" && mine ? (
                    <p className="text-sm text-muted">
                      Their rating appears once both of you have rated, or after 7 days.
                    </p>
                  ) : null}
                  <ReportLink
                    kind="member"
                    id={iAmMentor ? s.mentee_id : s.mentor_id}
                    label="Report this person"
                    about={other}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {isMentor || asMentor.length > 0 ? (
        <section aria-labelledby="incoming-heading" className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 sm:p-7">
          <h2 id="incoming-heading" className="text-xl font-semibold">
            Requests to you
          </h2>
          {live.length === 0 ? (
            <p className="leading-7 text-muted">No requests waiting.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {live.map((r) => (
                <li key={r.id} className="flex flex-col gap-2 rounded-2xl bg-background p-4 sm:p-5">
                  <p className="font-semibold">
                    {r.slot ? formatDhaka(r.slot.starts_at) : "Time no longer available"}
                  </p>
                  <p className="break-words">
                    From {r.mentee?.full_name || "a verified member"} · {r.duration_minutes} minutes
                  </p>
                  <StatusBadge status={r.status} />
                  <p className="text-sm break-words whitespace-pre-line">
                    <span className="font-medium">Goal:</span> {r.goal}
                  </p>
                  <p className="text-sm break-words">
                    <span className="font-medium">Question 1:</span> {r.question_1}
                  </p>
                  {r.question_2 ? (
                    <p className="text-sm break-words">
                      <span className="font-medium">Question 2:</span> {r.question_2}
                    </p>
                  ) : null}
                  {r.status === "pending" ? (
                    <RespondForm requestId={r.id} />
                  ) : (
                    <CancelButton requestId={r.id} label="Cancel session" />
                  )}
                  <ReportLink
                    kind="member"
                    id={r.mentee_id}
                    label="Report this person"
                    about={r.mentee?.full_name || "a verified member"}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {/* Only verified graduates can mentor, so nobody else is shown the section. */}
      {isMentor ? (
      <section aria-labelledby="mentor-heading" className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 sm:p-7">
        <h2 id="mentor-heading" className="text-xl font-semibold">
          Mentor settings
        </h2>
            {mentor.error ? (
              <p role="alert" className="text-danger">
                {LOAD_ERROR}
              </p>
            ) : (
              <MentorProfileForm profile={mentor.data} />
            )}
            <h3 className="text-lg font-semibold">Weekly availability</h3>
            {rules.error ? (
              <p role="alert" className="text-danger">
                {LOAD_ERROR}
              </p>
            ) : (rules.data ?? []).length === 0 ? (
              <p className="leading-7 text-muted">
                You have no weekly windows. Add one so members can request you.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {(rules.data ?? []).map((rule) => (
                  <li
                    key={rule.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-background px-4 py-3"
                  >
                    <span>
                      {WEEKDAYS[rule.weekday]} {rule.start_time.slice(0, 5)} to{" "}
                      {rule.end_time.slice(0, 5)} (Bangladesh time)
                    </span>
                    <form action={removeRule}>
                      <input type="hidden" name="ruleId" value={rule.id} />
                      <button type="submit" className="button button-quiet min-h-11 px-4 text-sm">
                        Remove
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <h3 className="text-lg font-semibold">Add a window</h3>
            <RuleForm />
      </section>
      ) : null}
    </div>
  );
}
