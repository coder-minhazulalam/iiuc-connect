import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/feedback";
import { getCurrentUser } from "@/lib/auth/session";
import { recommendBatchGroups } from "@/lib/groups/chat";
import { createClient } from "@/lib/supabase/server";
import { isVerified } from "@/lib/verification/status";

import {
  MessengerClient,
  type GroupMembershipStatus,
  type MessengerGroup,
  type MessengerMessage,
} from "./messenger-client";

export const metadata: Metadata = { title: "Messages" };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function untypedDb(supabase: Awaited<ReturnType<typeof createClient>>): any {
  return supabase;
}

type DbGroup = {
  id: string;
  batch: string;
  gender: "male" | "female";
  kind: "alumni" | "student";
  title: string;
};

type DbMember = {
  group_id: string;
  user_id: string;
  status: "pending" | "approved" | "rejected";
};

type DbMessage = {
  id: string;
  group_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

async function MessagesContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const supabase = await createClient();
  const db = untypedDb(supabase);

  const [{ data: profile }, { data: myGroups }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, batch, affiliation, role, verification_status")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.rpc("my_groups").maybeSingle(),
  ]);

  const isAdmin = profile?.role === "admin";
  const verified = Boolean(profile && isVerified(profile.verification_status));
  const sectionGender = myGroups?.section_gender
    ? String(myGroups.section_gender)
    : null;

  const recommendedSpecs = recommendBatchGroups(profile?.batch, sectionGender);

  const { data: rawGroups, error: groupsErr } = await db
    .from("batch_groups")
    .select("id, batch, gender, kind, title")
    .order("batch", { ascending: false })
    .order("gender", { ascending: true });

  const migrationReady = !groupsErr && Array.isArray(rawGroups);

  let messengerGroups: MessengerGroup[] = [];
  let initialMessages: MessengerMessage[] = [];

  if (migrationReady) {
    const allGroups = rawGroups as DbGroup[];
    const visibleGroups = isAdmin
      ? allGroups
      : allGroups.filter((g) =>
          recommendedSpecs.some(
            (spec) => spec.batch === String(g.batch) && spec.gender === g.gender,
          ),
        );

    const visibleIds = visibleGroups.map((g) => g.id);

    const [{ data: memberRows }, { data: messageRows }] =
      visibleIds.length > 0
        ? await Promise.all([
            db
              .from("batch_group_members")
              .select("group_id, user_id, status")
              .in("group_id", visibleIds),
            db
              .from("batch_group_messages")
              .select("id, group_id, sender_id, body, created_at")
              .in("group_id", visibleIds)
              .order("created_at", { ascending: true })
              .limit(200),
          ])
        : [{ data: [] }, { data: [] }];

    const members = Array.isArray(memberRows) ? (memberRows as DbMember[]) : [];
    const rawMessages = Array.isArray(messageRows)
      ? (messageRows as DbMessage[])
      : [];

    messengerGroups = visibleGroups.map((g) => {
      const myRow = members.find(
        (m) => m.group_id === g.id && m.user_id === user.id,
      );
      const approvedCount = members.filter(
        (m) => m.group_id === g.id && m.status === "approved",
      ).length;
      return {
        id: g.id,
        batch: String(g.batch),
        gender: g.gender,
        kind: g.kind,
        title: g.title,
        membershipStatus: (myRow?.status ?? null) as GroupMembershipStatus,
        memberCount: approvedCount,
      };
    });

    const senderIds = Array.from(new Set(rawMessages.map((m) => m.sender_id)));
    const senderMap = new Map<
      string,
      { full_name: string | null; batch: string | null; affiliation: string | null }
    >();

    if (senderIds.length > 0) {
      const { data: senders } = await supabase
        .from("profiles")
        .select("id, full_name, batch, affiliation")
        .in("id", senderIds);
      for (const s of senders ?? []) {
        senderMap.set(s.id, {
          full_name: s.full_name,
          batch: s.batch,
          affiliation: s.affiliation,
        });
      }
    }

    initialMessages = rawMessages.map((m) => {
      const s = senderMap.get(m.sender_id);
      const meta = [
        s?.batch ? `Batch ${s.batch}` : null,
        s?.affiliation ?? null,
      ]
        .filter(Boolean)
        .join(" · ");
      return {
        id: m.id,
        groupId: m.group_id,
        senderId: m.sender_id,
        senderName: s?.full_name ?? "Member",
        senderMeta: meta,
        body: m.body,
        createdAt: m.created_at,
      };
    });
  } else {
    // Graceful fallback before Supabase SQL migration is run.
    messengerGroups = recommendedSpecs.map((spec) => ({
      id: `preview-${spec.batch}-${spec.gender}`,
      batch: spec.batch,
      gender: spec.gender,
      kind: spec.kind,
      title: spec.title,
      membershipStatus: null,
      memberCount: 0,
      isPreview: true,
    }));
  }

  const currentUserMeta = [
    profile?.batch ? `Batch ${profile.batch}` : null,
    profile?.affiliation ?? null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex items-center gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-accent/15 text-accent shadow-sm">
          <span className="h-2.5 w-2.5 animate-ping rounded-full bg-accent" />
        </span>
        <h1 className="bg-gradient-to-r from-ink via-accent to-ink bg-[length:200%_auto] bg-clip-text text-4xl leading-[1.05] font-extrabold text-transparent animate-pulse sm:text-[3.25rem]">
          Messages
        </h1>
      </div>
      <div className="mt-6">
        <MessengerClient
          currentUserId={user.id}
          currentUserName={profile?.full_name ?? "You"}
          currentUserMeta={currentUserMeta}
          isAdmin={isAdmin}
          isVerifiedUser={verified}
          userBatch={profile?.batch ?? null}
          migrationReady={migrationReady}
          initialGroups={messengerGroups}
          initialMessages={initialMessages}
        />
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="mt-2 h-4 w-80" />
          <Skeleton className="mt-6 h-[540px] w-full rounded-2xl" />
        </div>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}
