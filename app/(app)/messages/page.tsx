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
  type MessengerGroupMember,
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
  id: string;
  group_id: string;
  user_id: string;
  status: "pending" | "approved" | "rejected";
};

type DbMessage = {
  id: string;
  group_id: string;
  sender_id: string;
  body: string;
  attachment_url?: string | null;
  attachment_name?: string | null;
  attachment_type?: string | null;
  created_at: string;
};

async function MessagesContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const supabase = await createClient();
  const db = untypedDb(supabase);

  const [{ data: profile }, { data: myGroups }, { data: claimRow }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, batch, affiliation, role, verification_status")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.rpc("my_groups").maybeSingle(),
    supabase
      .from("verification_requests")
      .select("claimed_section_gender")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const isAdmin = profile?.role === "admin";
  const verified = Boolean(profile && isVerified(profile.verification_status));
  const sectionGender = myGroups?.section_gender
    ? String(myGroups.section_gender)
    : claimRow?.claimed_section_gender
      ? String(claimRow.claimed_section_gender)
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
  let initialGroupMembers: MessengerGroupMember[] = [];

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

    const [{ data: memberRows }, msgQueryWithAttachments] =
      visibleIds.length > 0
        ? await Promise.all([
            db
              .from("batch_group_members")
              .select("id, group_id, user_id, status")
              .in("group_id", visibleIds),
            db
              .from("batch_group_messages")
              .select("id, group_id, sender_id, body, attachment_url, attachment_name, attachment_type, created_at")
              .in("group_id", visibleIds)
              .order("created_at", { ascending: true })
              .limit(200),
          ])
        : [{ data: [] }, { data: [], error: null }];

    const messageRows = msgQueryWithAttachments.error
      ? (
          await db
            .from("batch_group_messages")
            .select("id, group_id, sender_id, body, created_at")
            .in("group_id", visibleIds)
            .order("created_at", { ascending: true })
            .limit(200)
        ).data
      : msgQueryWithAttachments.data;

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
        title: g.title.replace(/Â·/g, "·"),
        membershipStatus: (myRow?.status ?? null) as GroupMembershipStatus,
        memberCount: approvedCount,
      };
    });

    const profileIds = Array.from(
      new Set([
        ...rawMessages.map((m) => m.sender_id),
        ...members.map((m) => m.user_id),
      ]),
    );
    const senderMap = new Map<
      string,
      { full_name: string | null; batch: string | null; affiliation: string | null; role: string | null; is_restricted?: boolean | null }
    >();

    if (profileIds.length > 0) {
      const { data: senders } = await supabase
        .from("profiles")
        .select("id, full_name, batch, affiliation, role")
        .in("id", profileIds);
      for (const s of senders ?? []) {
        senderMap.set(s.id, {
          full_name: s.full_name,
          batch: s.batch,
          affiliation: s.affiliation,
          role: s.role,
        });
      }
    }

    initialGroupMembers = members
      .filter((m) => m.status === "approved" || (isAdmin && m.status === "rejected"))
      .map((m) => {
        const p = senderMap.get(m.user_id);
        return {
          id: m.id,
          groupId: m.group_id,
          userId: m.user_id,
          userName: p?.full_name || "IIUC Member",
          userBatch: p?.batch ?? null,
          userAffiliation: p?.affiliation ?? null,
          userRole: p?.role ?? "member",
          status: m.status === "rejected" ? "muted" : "approved",
        };
      });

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
        attachmentUrl: m.attachment_url ?? null,
        attachmentName: m.attachment_name ?? null,
        attachmentType: m.attachment_type ?? null,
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
    <div className="mx-auto w-full max-w-7xl min-w-0">
      <div className="mb-3 hidden items-center gap-2.5 sm:flex">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 shadow-sm">
          <span className="h-2 w-2 animate-ping rounded-full bg-sky-400" />
        </span>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Messenger
        </h1>
      </div>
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
          initialGroupMembers={initialGroupMembers}
        />
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-7xl">
          <Skeleton className="h-[calc(100dvh-13.5rem)] w-full rounded-2xl" />
        </div>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}
