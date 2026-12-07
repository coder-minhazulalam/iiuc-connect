import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { recommendBatchGroups } from "@/lib/groups/chat";
import { createClient } from "@/lib/supabase/server";

import {
  CommunityFeedClient,
  type CommunityComment,
  type CommunityPost,
} from "./community-feed-client";

export const metadata: Metadata = { title: "Community" };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function untypedDb(supabase: Awaited<ReturnType<typeof createClient>>): any {
  return supabase;
}

const SAMPLE_POSTS: CommunityPost[] = [
  {
    id: "sample-1",
    authorId: "sample-alumni-1",
    authorName: "Tariqul Islam",
    authorRole: "alumni",
    authorMeta: "Batch 48 · Senior Software Engineer @ Brain Station 23",
    category: "Career & Tech",
    body: "Just wrapped up a system design review with two IIUC CSE juniors! If you're in Batch 58–62 preparing for backend internships, focus on PostgreSQL indexing, clean REST/Next.js API boundaries, and writing solid unit tests. Happy to review CVs in the comments or via Mentoring.",
    imageUrl: "/brand/campus-aerial.webp",
    createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    likesCount: 24,
    likedByMe: false,
    isSample: true,
    comments: [
      {
        id: "sample-c-1",
        authorId: "sample-student-1",
        authorName: "Nafisa Rahman",
        authorRole: "student",
        authorBatch: "58",
        body: "Thank you bhaiya! That PostgreSQL indexing tip helped me a lot in my lab project.",
        createdAt: new Date(Date.now() - 50 * 60 * 1000).toISOString(),
      },
    ],
  },
  {
    id: "sample-2",
    authorId: "sample-student-2",
    authorName: "Mahmudul Hasan",
    authorRole: "student",
    authorMeta: "Batch 59 · Dept. of CSE",
    category: "Campus Story",
    body: "Morning view over Kumira campus before our Compiler Design lab! Good luck to everyone presenting their semester projects this week.",
    imageUrl: null,
    createdAt: new Date(Date.now() - 7 * 3600 * 1000).toISOString(),
    likesCount: 15,
    likedByMe: false,
    isSample: true,
    comments: [],
  },
];

export default function CommunityPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-7xl rounded-2xl" />}>
      <CommunityContent />
    </Suspense>
  );
}

async function CommunityContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/Community");

  const supabase = await createClient();
  const db = untypedDb(supabase);

  const [{ data: me }, { data: groups }, { data: rawPosts }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, role, affiliation, verification_status, batch, job_title, company")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.rpc("my_groups").maybeSingle(),
    db
      .from("community_posts")
      .select("id, author_id, category, body, image_url, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  if (me?.verification_status === "suspended") redirect("/verify");

  const recommendedBatchGroups = recommendBatchGroups(
    me?.batch,
    groups?.section_gender ?? null,
  );

  let posts: CommunityPost[] = [];

  if (Array.isArray(rawPosts) && rawPosts.length > 0) {
    const postIds = rawPosts.map((p: { id: string }) => p.id);
    const [{ data: likeRows }, { data: commentRows }] = await Promise.all([
      db
        .from("community_post_likes")
        .select("post_id, user_id")
        .in("post_id", postIds),
      db
        .from("community_post_comments")
        .select("id, post_id, author_id, body, created_at")
        .in("post_id", postIds)
        .order("created_at", { ascending: true }),
    ]);

    const likes = Array.isArray(likeRows)
      ? (likeRows as { post_id: string; user_id: string }[])
      : [];
    const comments = Array.isArray(commentRows)
      ? (commentRows as {
          id: string;
          post_id: string;
          author_id: string;
          body: string;
          created_at: string;
        }[])
      : [];

    const authorIds = Array.from(
      new Set([
        ...rawPosts.map((p: { author_id: string }) => p.author_id),
        ...comments.map((c) => c.author_id),
      ]),
    );

    const { data: profiles } =
      authorIds.length > 0
        ? await supabase
            .from("profiles")
            .select("id, full_name, role, affiliation, batch, job_title, company")
            .in("id", authorIds)
        : { data: [] };

    const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

    posts = rawPosts.map(
      (p: {
        id: string;
        author_id: string;
        category: string;
        body: string;
        image_url: string | null;
        created_at: string;
      }) => {
        const author = profileMap.get(p.author_id);
        const authorRole: "alumni" | "student" | "admin" =
          author?.role === "admin"
            ? "admin"
            : author?.affiliation === "alumni"
              ? "alumni"
              : "student";
        const authorMeta = [
          author?.batch ? `Batch ${author.batch}` : null,
          author?.job_title && author?.company
            ? `${author.job_title} @ ${author.company}`
            : author?.company ?? null,
        ]
          .filter(Boolean)
          .join(" · ");

        const postLikes = likes.filter((l) => l.post_id === p.id);
        const postComments: CommunityComment[] = comments
          .filter((c) => c.post_id === p.id)
          .map((c) => {
            const cAuthor = profileMap.get(c.author_id);
            return {
              id: c.id,
              authorId: c.author_id,
              authorName: cAuthor?.full_name ?? "Member",
              authorRole:
                cAuthor?.role === "admin"
                  ? "admin"
                  : cAuthor?.affiliation === "alumni"
                    ? "alumni"
                    : "student",
              authorBatch: cAuthor?.batch ?? null,
              body: c.body,
              createdAt: c.created_at,
            };
          });

        return {
          id: p.id,
          authorId: p.author_id,
          authorName: author?.full_name ?? "IIUC Member",
          authorRole,
          authorMeta,
          category: p.category || "General",
          body: p.body,
          imageUrl: p.image_url,
          createdAt: p.created_at,
          likesCount: postLikes.length,
          likedByMe: postLikes.some((l) => l.user_id === user.id),
          comments: postComments,
        };
      },
    );
  } else {
    posts = SAMPLE_POSTS;
  }

  const currentUserRole: "alumni" | "student" | "admin" =
    me?.role === "admin"
      ? "admin"
      : me?.affiliation === "alumni"
        ? "alumni"
        : "student";

  const currentUserMeta = [
    me?.batch ? `Batch ${me.batch}` : null,
    me?.job_title && me?.company
      ? `${me.job_title} @ ${me.company}`
      : me?.company ?? null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        motif="ripple"
        title="IIUC CSE Community"
        description="Share updates, photos, career milestones, and stories with students and alumni."
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <CommunityFeedClient
          key={posts.map((p) => p.id).join(",")}
          currentUserId={user.id}
          currentUserName={me?.full_name ?? "IIUC Member"}
          currentUserRole={currentUserRole}
          currentUserMeta={currentUserMeta}
          initialPosts={posts}
        />

        {/* Right Community Sidebar */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
          {recommendedBatchGroups.length > 0 ? (
            <div className="rounded-2xl border border-line bg-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                Your Batch Group
              </p>
              <h2 className="mt-1 text-base font-bold text-ink">
                {recommendedBatchGroups.map((g) => g.title).join(" / ")}
              </h2>
              <p className="mt-1 text-xs text-muted">
                {recommendedBatchGroups[0]?.kind === "alumni"
                  ? "Alumni batch Messenger group (40–54)."
                  : "Student batch Messenger group (55–65)."}
              </p>
              <Link
                href="/messages"
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-on-brand no-underline transition-opacity hover:opacity-90"
              >
                <Icon name="message" className="h-3.5 w-3.5" />
                Open Batch Messenger
              </Link>
            </div>
          ) : null}

          <div className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="text-sm font-bold text-ink">Explore More</h2>
            <div className="mt-3 flex flex-col gap-2.5">
              <Link
                href="/campusLife"
                className="flex items-center gap-3 rounded-xl border border-line bg-bg/50 p-3 no-underline transition-colors hover:border-accent/50"
              >
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
                  <Icon name="calendar" className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-ink">
                    Events &amp; Seminars
                  </p>
                  <p className="text-[11px] text-muted">
                    Moved to CampusLife
                  </p>
                </div>
              </Link>

              <Link
                href="/sessions"
                className="flex items-center gap-3 rounded-xl border border-line bg-bg/50 p-3 no-underline transition-colors hover:border-accent/50"
              >
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
                  <Icon name="clock" className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-ink">
                    Mentoring Sessions
                  </p>
                  <p className="text-[11px] text-muted">
                    1:1 alumni guidance
                  </p>
                </div>
              </Link>

              <Link
                href="/Network"
                className="flex items-center gap-3 rounded-xl border border-line bg-bg/50 p-3 no-underline transition-colors hover:border-accent/50"
              >
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
                  <Icon name="users" className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-ink">
                    Member Network
                  </p>
                  <p className="text-[11px] text-muted">
                    Find alumni &amp; batchmates
                  </p>
                </div>
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
