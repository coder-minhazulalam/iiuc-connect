"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";

import {
  moderateGroupMember,
  toggleUserRestriction,
} from "@/app/(app)/admin/verifications/actions";
import { Icon } from "@/components/ui/icons";
import { createClient } from "@/lib/supabase/client";

import {
  deleteGroupMessage,
  editGroupMessage,
  requestJoinBatchGroup,
  sendGroupMessage,
} from "./actions";

export type GroupMembershipStatus = "pending" | "approved" | "rejected" | null;

export type MessengerGroup = {
  id: string;
  batch: string;
  gender: "male" | "female";
  kind: "alumni" | "student";
  title: string;
  membershipStatus: GroupMembershipStatus;
  memberCount: number;
  isPreview?: boolean;
};

export type MessengerMessage = {
  id: string;
  groupId: string;
  senderId: string;
  senderName: string;
  senderMeta: string;
  body: string;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  attachmentType?: string | null;
  createdAt: string;
};

export type MessengerGroupMember = {
  id: string;
  groupId: string;
  userId: string;
  userName: string;
  userBatch: string | null;
  userAffiliation: string | null;
  userRole: string;
  status: "approved" | "muted";
};

type Props = {
  currentUserId: string;
  currentUserName: string;
  currentUserMeta: string;
  isAdmin: boolean;
  isVerifiedUser: boolean;
  userBatch: string | null;
  migrationReady: boolean;
  initialGroups: MessengerGroup[];
  initialMessages: MessengerMessage[];
  initialGroupMembers?: MessengerGroupMember[];
};

const EMOJIS = [
  "👍", "❤️", "😂", "🔥", "🎉", "👏", "🙏", "😊",
  "🎓", "💻", "🚀", "✅", "💡", "✨", "🤝", "👋",
];

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

async function readAttachmentFile(file: File): Promise<{ url: string; name: string; type: string }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });

  if (!file.type.startsWith("image/") || file.size <= 350_000) {
    return { url: dataUrl, name: file.name, type: file.type || "application/octet-stream" };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxWidth = 1200;
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve({ url: dataUrl, name: file.name, type: file.type });
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve({
        url: canvas.toDataURL("image/jpeg", 0.82),
        name: file.name,
        type: "image/jpeg",
      });
    };
    img.onerror = () => resolve({ url: dataUrl, name: file.name, type: file.type });
    img.src = dataUrl;
  });
}

export function MessengerClient({
  currentUserId,
  currentUserName,
  currentUserMeta,
  isAdmin,
  isVerifiedUser,
  userBatch,
  migrationReady,
  initialGroups,
  initialMessages,
  initialGroupMembers = [],
}: Props) {
  const [groups, setGroups] = useState<MessengerGroup[]>(initialGroups);
  const [messages, setMessages] = useState<MessengerMessage[]>(initialMessages);
  const [groupMembers, setGroupMembers] =
    useState<MessengerGroupMember[]>(initialGroupMembers);
  const [activeGroupId, setActiveGroupId] = useState<string>(
    initialGroups[0]?.id ?? "",
  );
  const [mobilePane, setMobilePane] = useState<"list" | "chat">("list");
  const [showMembers, setShowMembers] = useState(false);
  const [showAdminControls, setShowAdminControls] = useState(false);
  const [showPinnedOnly, setShowPinnedOnly] = useState(false);
  const [pinnedIds, setPinnedIds] = useState<Record<string, boolean>>({});
  const [pausedGroups, setPausedGroups] = useState<Record<string, boolean>>({});
  const [isAnnouncement, setIsAnnouncement] = useState(false);
  const [batchFilterPill, setBatchFilterPill] = useState<"all" | "male" | "female" | "student" | "alumni">("all");
  const [batchRange, setBatchRange] = useState<"all" | "60-65" | "55-59" | "40-54">("all");
  const [restrictedMap, setRestrictedMap] = useState<Record<string, boolean>>({});
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [pendingAttachment, setPendingAttachment] = useState<{
    url: string;
    name: string;
    type: string;
  } | null>(null);
  const [showEmoji, setShowEmoji] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeGroup = useMemo(
    () => groups.find((g) => g.id === activeGroupId) ?? groups[0] ?? null,
    [groups, activeGroupId],
  );

  const activeMembers = useMemo(
    () =>
      activeGroup
        ? groupMembers.filter((m) => m.groupId === activeGroup.id)
        : [],
    [groupMembers, activeGroup],
  );

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return groups.filter((g) => {
      if (batchFilterPill === "male" && g.gender !== "male") return false;
      if (batchFilterPill === "female" && g.gender !== "female") return false;
      if (batchFilterPill === "student" && g.kind !== "student") return false;
      if (batchFilterPill === "alumni" && g.kind !== "alumni") return false;
      if (batchRange !== "all") {
        const num = Number.parseInt(g.batch, 10);
        if (batchRange === "60-65" && (num < 60 || num > 65)) return false;
        if (batchRange === "55-59" && (num < 55 || num > 59)) return false;
        if (batchRange === "40-54" && (num < 40 || num > 54)) return false;
      }
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.batch.toLowerCase().includes(q) ||
        g.kind.toLowerCase().includes(q) ||
        g.gender.toLowerCase().includes(q)
      );
    });
  }, [groups, searchQuery, batchFilterPill, batchRange]);

  const activeMessages = useMemo(() => {
    if (!activeGroup) return [];
    const list = messages.filter((m) => m.groupId === activeGroup.id);
    return showPinnedOnly ? list.filter((m) => pinnedIds[m.id]) : list;
  }, [messages, activeGroup, showPinnedOnly, pinnedIds]);

  const canChat = Boolean(
    activeGroup &&
      !activeGroup.isPreview &&
      (isAdmin || activeGroup.membershipStatus === "approved"),
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeMessages.length, activeGroup?.id]);

  // Real-time subscription for group membership approval updates (unlocks chat live).
  useEffect(() => {
    if (!migrationReady || isAdmin) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`batch-membership-${currentUserId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "batch_group_members",
          filter: `user_id=eq.${currentUserId}`,
        },
        (payload) => {
          const row = payload.new as { group_id?: string; status?: GroupMembershipStatus };
          if (!row.group_id || !row.status) return;
          setGroups((prev) =>
            prev.map((g) =>
              g.id === row.group_id ? { ...g, membershipStatus: row.status! } : g,
            ),
          );
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [migrationReady, isAdmin, currentUserId]);

  // Real-time subscription for live Messenger updates in the active group.
  useEffect(() => {
    if (!migrationReady || !activeGroup || activeGroup.isPreview || !canChat) {
      return;
    }

    const supabase = createClient();
    const channel = supabase
      .channel(`batch-group-${activeGroup.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "batch_group_messages",
          filter: `group_id=eq.${activeGroup.id}`,
        },
        async (payload) => {
          const row = payload.new as {
            id?: string;
            group_id?: string;
            sender_id?: string;
            body?: string;
            attachment_url?: string | null;
            attachment_name?: string | null;
            attachment_type?: string | null;
            created_at?: string;
          };
          if (!row.id || !row.group_id || !row.sender_id) return;

          // Fetch sender name if it came from another member.
          let senderName = currentUserName;
          let senderMeta = currentUserMeta;
          if (row.sender_id !== currentUserId) {
            const { data: sender } = await supabase
              .from("profiles")
              .select("full_name, batch, affiliation")
              .eq("id", row.sender_id)
              .maybeSingle();
            senderName = sender?.full_name ?? "Member";
            senderMeta = [
              sender?.batch ? `Batch ${sender.batch}` : null,
              sender?.affiliation ?? null,
            ]
              .filter(Boolean)
              .join(" · ");
          }

          setMessages((prev) => {
            if (prev.some((m) => m.id === row.id)) return prev;
            // Remove optimistic match if same sender + body within 10s.
            const filtered = prev.filter(
              (m) =>
                !(
                  m.id.startsWith("temp-") &&
                  m.senderId === row.sender_id &&
                  m.body === row.body
                ),
            );
            return [
              ...filtered,
              {
                id: row.id!,
                groupId: row.group_id!,
                senderId: row.sender_id!,
                senderName,
                senderMeta,
                body: row.body ?? "",
                attachmentUrl: row.attachment_url ?? null,
                attachmentName: row.attachment_name ?? null,
                attachmentType: row.attachment_type ?? null,
                createdAt: row.created_at ?? new Date().toISOString(),
              },
            ];
          });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "batch_group_messages",
          filter: `group_id=eq.${activeGroup.id}`,
        },
        (payload) => {
          const row = payload.new as { id?: string; body?: string };
          if (!row.id || !row.body) return;
          setMessages((prev) =>
            prev.map((m) => (m.id === row.id ? { ...m, body: row.body! } : m)),
          );
        },
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "batch_group_messages",
          filter: `group_id=eq.${activeGroup.id}`,
        },
        (payload) => {
          const row = payload.old as { id?: string };
          if (!row.id) return;
          setMessages((prev) => prev.filter((m) => m.id !== row.id));
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [
    migrationReady,
    activeGroup,
    canChat,
    currentUserId,
    currentUserName,
    currentUserMeta,
  ]);

  function handleSelectGroup(groupId: string) {
    setActiveGroupId(groupId);
    setMobilePane("chat");
    setShowMembers(false);
    setEditingMsgId(null);
    setFeedback(null);
  }

  function handleSaveEdit(messageId: string) {
    const trimmed = editingDraft.trim();
    if (!trimmed) return;
    const previous = messages.find((m) => m.id === messageId)?.body ?? "";
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, body: trimmed } : m)),
    );
    setEditingMsgId(null);
    startTransition(async () => {
      const res = await editGroupMessage(messageId, trimmed);
      if (!res.ok) {
        setMessages((prev) =>
          prev.map((m) => (m.id === messageId ? { ...m, body: previous } : m)),
        );
        setFeedback(res.error ?? "Could not edit message.");
      }
    });
  }

  function handleDeleteMessage(messageId: string) {
    const snapshot = messages;
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
    startTransition(async () => {
      const res = await deleteGroupMessage(messageId);
      if (!res.ok) {
        setMessages(snapshot);
        setFeedback(res.error ?? "Could not delete message.");
      }
    });
  }

  function handleModerateMember(
    memberId: string,
    action: "mute" | "unmute" | "remove",
  ) {
    const snapshot = groupMembers;
    if (action === "remove") {
      setGroupMembers((prev) => prev.filter((m) => m.id !== memberId));
    } else {
      setGroupMembers((prev) =>
        prev.map((m) =>
          m.id === memberId
            ? { ...m, status: action === "mute" ? "muted" : "approved" }
            : m,
        ),
      );
    }
    startTransition(async () => {
      const res = await moderateGroupMember(memberId, action);
      if (!res.ok) {
        setGroupMembers(snapshot);
        setFeedback(res.error ?? "Could not update member.");
      }
    });
  }

  function handleRestrictUser(userId: string) {
    const next = !(restrictedMap[userId] ?? false);
    setRestrictedMap((prev) => ({ ...prev, [userId]: next }));
    startTransition(async () => {
      await toggleUserRestriction(userId, next);
    });
  }

  function handleJoinRequest(group: MessengerGroup) {
    if (group.isPreview || !migrationReady) {
      setFeedback(
        "Database chat tables are not initialized yet. Ask an admin to run the batch group chat migration in Supabase.",
      );
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const res = await requestJoinBatchGroup(group.id);
      if (!res.ok) {
        setFeedback(res.error ?? "Could not send join request.");
        return;
      }
      setGroups((prev) =>
        prev.map((g) =>
          g.id === group.id ? { ...g, membershipStatus: "pending" } : g,
        ),
      );
      setFeedback("Join request sent! Admin will review and approve it.");
    });
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_800_000 && !file.type.startsWith("image/")) {
      setFeedback("File is too large (max 1.8 MB).");
      return;
    }
    setFeedback(null);
    const att = await readAttachmentFile(file);
    setPendingAttachment(att);
  }

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!activeGroup || !canChat) return;
    const text =
      isAdmin && isAnnouncement && draft.trim()
        ? `[Announcement] ${draft.trim()}`
        : draft.trim();
    const att = pendingAttachment;
    if (!text && !att) return;

    const rawDraft = draft;
    const tempId = `temp-${Date.now()}`;
    const optimistic: MessengerMessage = {
      id: tempId,
      groupId: activeGroup.id,
      senderId: currentUserId,
      senderName: currentUserName,
      senderMeta: currentUserMeta,
      body: text || (att ? `Sent ${att.name}` : ""),
      attachmentUrl: att?.url ?? null,
      attachmentName: att?.name ?? null,
      attachmentType: att?.type ?? null,
      createdAt: new Date().toISOString(),
    };

    setDraft("");
    setIsAnnouncement(false);
    setPendingAttachment(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setFeedback(null);
    setMessages((prev) => [...prev, optimistic]);

    startTransition(async () => {
      const res = await sendGroupMessage(activeGroup.id, text, att);
      if (!res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setDraft(rawDraft);
        setPendingAttachment(att);
        setFeedback(res.error ?? "Failed to send message.");
      }
    });
  }

  return (
    <div className="w-full max-w-full overflow-hidden rounded-2xl border border-emerald-900/60 bg-[#061810] text-emerald-50 shadow-2xl">
      <div className="grid h-[calc(100dvh-9.5rem)] min-h-[520px] w-full md:h-[calc(100vh-8.5rem)] md:min-h-[640px] md:grid-cols-[350px_minmax(0,1fr)] lg:grid-cols-[380px_minmax(0,1fr)]">
        {/* Left Sidebar: Recommended & Joined Batch Groups */}
        <aside
          className={`min-h-0 min-w-0 flex-col border-b border-emerald-900/60 bg-[#0B2318] md:border-b-0 md:border-r ${
            mobilePane === "chat" ? "hidden md:flex" : "flex"
          }`}
        >
          <div className="border-b border-emerald-900/60 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <h2 className="animate-messenger-title whitespace-nowrap text-xl font-extrabold tracking-tight">
                  Messenger
                </h2>
                <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-950/90 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200 tabular-nums">
                  {groups.length}
                </span>
              </div>
              {isAdmin ? (
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-300">
                  <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
                  Admin Mode · Full Access
                </span>
              ) : userBatch ? (
                <span className="shrink-0 rounded-full bg-emerald-950/90 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  Batch {userBatch}
                </span>
              ) : null}
            </div>

            {groups.length > 3 && (
              <>
                <div className="relative mt-4">
                  <Icon
                    name="search"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-300/60"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by batch (e.g. 65, 55)..."
                    className="w-full rounded-full border border-emerald-800/70 bg-[#061810] py-2 pl-10 pr-4 text-xs text-white placeholder:text-emerald-200/50 focus:border-accent focus:outline-none"
                  />
                </div>

                <div className="mt-3.5 flex flex-wrap gap-2">
                  {(
                    [
                      { id: "all", label: `All (${groups.length})` },
                      { id: "male", label: "Male" },
                      { id: "female", label: "Female" },
                      { id: "student", label: "Student" },
                      { id: "alumni", label: "Alumni" },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setBatchFilterPill(pill.id)}
                      className={`cursor-pointer rounded-full px-3 py-1.5 text-[11px] font-semibold transition-all duration-150 ${
                        batchFilterPill === pill.id
                          ? "bg-accent text-on-brand shadow-sm"
                          : "bg-emerald-950/80 text-emerald-200/75 hover:text-white"
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                <div className="mt-3.5 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-semibold text-emerald-200/55">Jump:</span>
                  {(["all", "60-65", "55-59", "40-54"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setBatchRange(r)}
                      className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors ${
                        batchRange === r
                          ? "bg-emerald-500/25 text-emerald-200"
                          : "bg-emerald-950/60 text-emerald-200/65 hover:text-white"
                      }`}
                    >
                      {r === "all" ? "All" : r}
                    </button>
                  ))}
                </div>
              </>
            )}

            <p className="mt-4 border-t border-emerald-900/40 pt-3 text-[10px] font-bold tracking-wider text-emerald-200/55 uppercase">
              {isAdmin ? "ALL BATCHES (40–65)" : "YOUR RECOMMENDED GROUP"}
            </p>
          </div>

          <div className="flex-1 divide-y divide-emerald-900/40 overflow-y-auto">
            {filteredGroups.length === 0 ? (
              <div className="p-6 text-center text-sm text-emerald-200/70">
                No batch groups matched your profile yet. Make sure your batch
                number (40–65) is set on your profile.
              </div>
            ) : (
              filteredGroups.map((group) => {
                const isSelected = activeGroup?.id === group.id;
                const status = isAdmin ? "approved" : group.membershipStatus;
                return (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => handleSelectGroup(group.id)}
                    className={`flex w-full cursor-pointer items-center gap-3 px-4 py-3.5 text-left transition-colors ${
                      isSelected
                        ? "bg-accent/20"
                        : "hover:bg-emerald-900/30"
                    }`}
                  >
                    <div
                      className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        group.gender === "male"
                          ? "bg-accent/20 text-accent"
                          : "bg-teal-500/20 text-teal-300"
                      }`}
                    >
                      B{group.batch}
                      <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#0B2318] bg-emerald-400" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-white">
                          {group.title}
                        </p>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-emerald-950/90 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-emerald-200/80">
                          {group.kind === "alumni" ? "Alumni" : "Student"}
                        </span>
                        <span className="rounded-md bg-emerald-950/90 px-1.5 py-0.5 text-[10px] font-medium capitalize text-emerald-200/80">
                          {group.gender}
                        </span>
                        {status === "approved" ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                            <Icon name="check" className="h-2.5 w-2.5" />
                            Joined
                          </span>
                        ) : status === "pending" ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                            <Icon name="clock" className="h-2.5 w-2.5" />
                            Pending
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-950/80 px-1.5 py-0.5 text-[10px] font-medium text-emerald-200/60">
                            <Icon name="shield-check" className="h-2.5 w-2.5" />
                            Approval needed
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Pane: Messenger Chat */}
        <section
          className={`min-h-0 min-w-0 flex-col bg-[#061810] ${
            mobilePane === "list" ? "hidden md:flex" : "flex"
          }`}
        >
          {!activeGroup ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <Icon name="users" className="h-10 w-10 text-emerald-400/50" />
              <h3 className="mt-3 text-base font-semibold text-white">
                No batch group selected
              </h3>
              <p className="mt-1 max-w-sm text-sm text-emerald-200/70">
                Your recommended batch group (40–54 Alumni or 55–65 Student)
                will appear here once your batch is set on your profile.
              </p>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <header className="flex shrink-0 flex-col gap-2.5 border-b border-emerald-900/60 bg-[#0B2318] px-3 py-3 sm:px-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setMobilePane("list")}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-800 text-emerald-200 hover:bg-emerald-900/50 hover:text-white md:hidden"
                      aria-label="Back to groups"
                    >
                      <Icon name="arrow-right" className="h-4 w-4 rotate-180" />
                    </button>
                    <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/20 text-xs font-bold text-accent sm:h-10 sm:w-10">
                      B{activeGroup.batch}
                      <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#0B2318] bg-emerald-400" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-bold text-white sm:text-base">
                        {activeGroup.title}
                      </h3>
                      <p className="truncate text-[11px] text-emerald-200/70 sm:text-xs">
                        {activeGroup.kind === "alumni"
                          ? "Alumni Group"
                          : "Student Group"}{" "}
                        · {activeGroup.memberCount}{" "}
                        {activeGroup.memberCount === 1 ? "member" : "members"}
                        {isAdmin ? " · Admin Access" : ""}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMembers((v) => !v);
                      setShowAdminControls(false);
                    }}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all duration-200 ${
                      showMembers
                        ? "border-accent bg-accent/20 text-accent"
                        : "border-emerald-800 bg-[#061810] text-emerald-100 hover:border-accent/60"
                    }`}
                  >
                    <Icon name="users" className="h-3.5 w-3.5" />
                    <span>Members ({activeMembers.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowPinnedOnly((v) => !v)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all duration-200 ${
                      showPinnedOnly
                        ? "border-amber-400/60 bg-amber-500/20 text-amber-200"
                        : "border-emerald-800 bg-[#061810] text-emerald-100 hover:border-accent/60"
                    }`}
                  >
                    <span>📌 Pinned</span>
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowAdminControls((v) => !v);
                        setShowMembers(false);
                      }}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all duration-200 ${
                        showAdminControls
                          ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                          : "border-emerald-600/60 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                      }`}
                    >
                      <Icon name="shield-check" className="h-3.5 w-3.5" />
                      <span>Admin Controls</span>
                    </button>
                  )}
                </div>
              </header>

              {isAdmin && showAdminControls ? (
                <div className="shrink-0 animate-[fadeIn_200ms_ease-out] border-b border-emerald-900/60 bg-[#0B2318]/95 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                        Admin Group Controls · {activeGroup.title}
                      </p>
                      <p className="mt-0.5 text-xs text-emerald-200/70">
                        {pausedGroups[activeGroup.id]
                          ? "Posting is currently paused for regular members."
                          : "Group is active. Verified batch members can chat after approval."}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setPausedGroups((prev) => ({
                            ...prev,
                            [activeGroup.id]: !prev[activeGroup.id],
                          }))
                        }
                        className="cursor-pointer rounded-full border border-emerald-700 bg-[#061810] px-3 py-1.5 text-xs font-semibold text-white hover:border-accent"
                      >
                        {pausedGroups[activeGroup.id]
                          ? "Resume Posting"
                          : "Pause Group Posting"}
                      </button>
                      <Link
                        href="/admin/verifications"
                        className="rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-on-brand no-underline hover:opacity-90"
                      >
                        Open Approval Queue
                      </Link>
                    </div>
                  </div>
                </div>
              ) : null}

              {showMembers ? (
                <div className="shrink-0 border-b border-emerald-900/60 bg-[#0B2318]/95 p-4">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-accent">
                      Group Members ({activeMembers.length})
                    </h4>
                    <button
                      type="button"
                      onClick={() => setShowMembers(false)}
                      className="cursor-pointer text-xs text-emerald-200/70 hover:text-white"
                    >
                      Close
                    </button>
                  </div>
                  {activeMembers.length === 0 ? (
                    <p className="text-xs text-emerald-200/70">
                      No approved members in this group yet.
                    </p>
                  ) : (
                    <div className="flex max-h-52 flex-col gap-2 overflow-y-auto pr-1">
                      {activeMembers.map((gm) => {
                        const isMuted = gm.status === "muted";
                        const isRestricted = restrictedMap[gm.userId] ?? false;
                        return (
                          <div
                            key={gm.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-900/60 bg-[#061810] px-3 py-2"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <Link
                                  href={`/members/${gm.userId}`}
                                  className="truncate text-xs font-bold text-white no-underline hover:underline"
                                >
                                  {gm.userName}
                                </Link>
                                {isMuted ? (
                                  <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                                    Muted
                                  </span>
                                ) : null}
                              </div>
                              <p className="text-[11px] text-emerald-200/60">
                                {[gm.userAffiliation, gm.userBatch ? `Batch ${gm.userBatch}` : null]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            </div>
                            {isAdmin && gm.userId !== currentUserId ? (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() =>
                                    handleModerateMember(gm.id, isMuted ? "unmute" : "mute")
                                  }
                                  className="cursor-pointer rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25"
                                >
                                  {isMuted ? "Unmute" : "Mute"}
                                </button>
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() => handleRestrictUser(gm.userId)}
                                  className="cursor-pointer rounded-full border border-emerald-700 bg-emerald-950 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 hover:bg-emerald-900"
                                >
                                  {isRestricted ? "Unrestrict" : "Restrict"}
                                </button>
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() => handleModerateMember(gm.id, "remove")}
                                  className="cursor-pointer rounded-full border border-red-500/40 bg-red-500/15 px-2.5 py-1 text-[11px] font-semibold text-red-300 hover:bg-red-500/25"
                                >
                                  Remove
                                </button>
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : null}

              {feedback && (
                <div className="shrink-0 border-b border-emerald-900/60 bg-[#0B2318] px-4 py-2 text-xs text-emerald-100">
                  {feedback}
                </div>
              )}

              {/* Chat Body or Approval Gate */}
              {!canChat ? (
                <div className="flex flex-1 flex-col items-center justify-center p-5 text-center sm:p-10">
                  <div className="max-w-md rounded-2xl border border-emerald-900/60 bg-[#0B2318] p-6">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent/15 text-accent">
                      {activeGroup.membershipStatus === "pending" ? (
                        <Icon name="clock" className="h-6 w-6 text-amber-400" />
                      ) : (
                        <Icon name="shield-check" className="h-6 w-6" />
                      )}
                    </div>
                    <h4 className="mt-4 text-base font-semibold text-white">
                      {activeGroup.membershipStatus === "pending"
                        ? "Waiting for Admin Approval"
                        : `Join ${activeGroup.title}`}
                    </h4>
                    <p className="mt-2 text-sm text-emerald-200/70">
                      {activeGroup.membershipStatus === "pending"
                        ? "Your join request has been sent to the Admin Dashboard. Once approved, you can read and send messages here."
                        : activeGroup.membershipStatus === "rejected"
                          ? "Your previous request was declined or muted by an admin. You can submit a new request if needed."
                          : "Only verified members of this exact batch and group can join after Admin approval."}
                    </p>

                    {!isVerifiedUser && !isAdmin ? (
                      <p className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                        Complete account verification first to request group
                        membership.
                      </p>
                    ) : activeGroup.membershipStatus !== "pending" ? (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleJoinRequest(activeGroup)}
                        className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-accent px-6 py-2.5 text-sm font-semibold text-on-brand transition-opacity hover:opacity-90 disabled:opacity-50"
                      >
                        {isPending ? "Sending Request..." : "Request to Join"}
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : (
                <>
                  {/* Messages Feed */}
                  <div className="dot-grid flex-1 space-y-3 overflow-y-auto bg-[#061810] p-3.5 sm:p-5">
                    {activeMessages.length === 0 ? (
                      <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0B2318] text-accent">
                          <Icon name="message" className="h-6 w-6" />
                        </span>
                        <p className="mt-3 text-sm font-semibold text-white">
                          No messages yet in {activeGroup.title}
                        </p>
                        <p className="mt-1 text-xs text-emerald-200/70">
                          Say hello to start the batch conversation.
                        </p>
                      </div>
                    ) : (
                      activeMessages.map((msg) => {
                        const mine = msg.senderId === currentUserId;
                        const canModify = mine || isAdmin;
                        const isEditing = editingMsgId === msg.id;
                        const isAnn = msg.body.startsWith("[Announcement]");
                        const displayBody = isAnn
                          ? msg.body.replace(/^\[Announcement\]\s*/, "")
                          : msg.body;
                        const isPinned = Boolean(pinnedIds[msg.id]);
                        return (
                          <div
                            key={msg.id}
                            className={`group flex animate-[fadeIn_200ms_ease-out] items-end gap-2 ${
                              mine ? "justify-end" : "justify-start"
                            }`}
                          >
                            {!mine && (
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#122D20] text-[11px] font-bold text-emerald-200">
                                {getInitials(msg.senderName)}
                              </div>
                            )}
                            <div
                              className={`max-w-[78%] sm:max-w-[68%] ${
                                mine ? "items-end text-right" : "items-start"
                              }`}
                            >
                              {(!mine || isAnn || isPinned) && (
                                <div
                                  className={`mb-1 flex flex-wrap items-center gap-1.5 px-1 text-[11px] font-medium text-emerald-200/70 ${
                                    mine ? "justify-end" : "justify-start"
                                  }`}
                                >
                                  {!mine ? (
                                    <span>
                                      {msg.senderName}
                                      {msg.senderMeta ? ` · ${msg.senderMeta}` : ""}
                                    </span>
                                  ) : null}
                                  {isAnn ? (
                                    <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                      Announcement
                                    </span>
                                  ) : null}
                                  {isPinned ? (
                                    <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                                      📌 Pinned
                                    </span>
                                  ) : null}
                                </div>
                              )}
                              {isEditing ? (
                                <div className="flex flex-col gap-1.5 rounded-2xl border border-accent/50 bg-[#0B2318] p-2.5">
                                  <input
                                    type="text"
                                    value={editingDraft}
                                    onChange={(e) => setEditingDraft(e.target.value)}
                                    maxLength={2000}
                                    className="rounded-lg border border-emerald-800 bg-[#061810] px-3 py-1.5 text-sm text-white focus:border-accent focus:outline-none"
                                  />
                                  <div className="flex justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setEditingMsgId(null)}
                                      className="cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] text-emerald-200/70 hover:text-white"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleSaveEdit(msg.id)}
                                      className="cursor-pointer rounded-full bg-accent px-3 py-0.5 text-[11px] font-semibold text-on-brand"
                                    >
                                      Save
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div
                                  className={`rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                                    isAnn
                                      ? "border border-emerald-500/50 bg-emerald-950/90 text-emerald-50 shadow-[0_0_20px_rgba(16,185,129,0.12)]"
                                      : mine
                                        ? "rounded-br-sm bg-accent text-on-brand"
                                        : "rounded-bl-sm border border-emerald-900/50 bg-[#122D20] text-emerald-50"
                                  }`}
                                >
                                  {msg.attachmentUrl ? (
                                    msg.attachmentType?.startsWith("image/") ? (
                                      <a
                                        href={msg.attachmentUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="mb-1.5 block overflow-hidden rounded-xl"
                                      >
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                          src={msg.attachmentUrl}
                                          alt={msg.attachmentName ?? "Image attachment"}
                                          className="max-h-60 w-full rounded-xl object-cover"
                                        />
                                      </a>
                                    ) : (
                                      <a
                                        href={msg.attachmentUrl}
                                        download={msg.attachmentName ?? "file"}
                                        className={`mb-1.5 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold no-underline ${
                                          mine && !isAnn
                                            ? "border-black/15 bg-black/15 text-on-brand"
                                            : "border-emerald-800 bg-[#061810] text-emerald-100"
                                        }`}
                                      >
                                        <Icon name="link" className="h-3.5 w-3.5 shrink-0" />
                                        <span className="truncate">
                                          {msg.attachmentName ?? "Download file"}
                                        </span>
                                      </a>
                                    )
                                  ) : null}
                                  {displayBody ? (
                                    <p className="whitespace-pre-wrap break-words">
                                      {displayBody}
                                    </p>
                                  ) : null}
                                </div>
                              )}
                              <div
                                className={`mt-1 flex items-center gap-2 px-1 text-[10px] text-emerald-200/50 ${
                                  mine ? "justify-end" : "justify-start"
                                }`}
                              >
                                <span>{formatTime(msg.createdAt)}</span>
                                {canModify && !isEditing && !msg.id.startsWith("temp-") ? (
                                  <span className="inline-flex items-center gap-2 opacity-80 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPinnedIds((prev) => ({
                                          ...prev,
                                          [msg.id]: !prev[msg.id],
                                        }))
                                      }
                                      className="cursor-pointer text-amber-300 hover:underline"
                                    >
                                      {isPinned ? "Unpin" : "Pin"}
                                    </button>
                                    {mine ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingMsgId(msg.id);
                                          setEditingDraft(displayBody);
                                        }}
                                        className="cursor-pointer text-emerald-300 hover:underline"
                                      >
                                        Edit
                                      </button>
                                    ) : null}
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteMessage(msg.id)}
                                      className="cursor-pointer text-red-300 hover:underline"
                                    >
                                      Delete
                                    </button>
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={bottomRef} />
                  </div>

                  {/* Emoji Picker Tray */}
                  {showEmoji ? (
                    <div className="flex shrink-0 flex-wrap gap-1.5 border-t border-emerald-900/60 bg-[#0B2318] px-3 py-2">
                      {EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => {
                            setDraft((prev) => `${prev}${emoji}`);
                            setShowEmoji(false);
                          }}
                          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-lg transition-transform hover:scale-110 hover:bg-emerald-900/50"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  {/* Pending Attachment Preview */}
                  {pendingAttachment ? (
                    <div className="flex shrink-0 items-center justify-between gap-3 border-t border-emerald-900/60 bg-[#0B2318] px-4 py-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        {pendingAttachment.type.startsWith("image/") ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={pendingAttachment.url}
                            alt={pendingAttachment.name}
                            className="h-10 w-10 rounded-lg object-cover"
                          />
                        ) : (
                          <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#061810] text-accent">
                            <Icon name="link" className="h-4 w-4" />
                          </span>
                        )}
                        <span className="truncate text-xs font-semibold text-white">
                          {pendingAttachment.name}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingAttachment(null);
                          if (fileInputRef.current) fileInputRef.current.value = "";
                        }}
                        className="cursor-pointer rounded-full px-2.5 py-1 text-xs text-red-300 hover:bg-red-500/15"
                      >
                        Remove
                      </button>
                    </div>
                  ) : null}

                  {/* Messenger Composer */}
                  <form
                    onSubmit={handleSend}
                    className="flex shrink-0 items-center gap-2 border-t border-emerald-900/60 bg-[#0B2318] p-2.5 sm:px-4 sm:py-3"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,.pdf,.doc,.docx,.txt,.zip"
                      onChange={handleFileSelect}
                      className="hidden"
                      id="messenger-file-upload"
                    />
                    <label
                      htmlFor="messenger-file-upload"
                      className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-emerald-800/80 bg-[#061810] text-emerald-200 transition-colors hover:border-accent hover:text-white sm:h-10 sm:w-10"
                      title="Attach picture or file"
                      aria-label="Attach picture or file"
                    >
                      <Icon name="plus" className="h-4 w-4" />
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowEmoji((v) => !v)}
                      className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-emerald-800/80 bg-[#061810] text-lg transition-colors hover:border-accent sm:h-10 sm:w-10"
                      aria-label="Add emoji"
                      title="Emoji"
                    >
                      😊
                    </button>
                    {isAdmin ? (
                      <button
                        type="button"
                        onClick={() => setIsAnnouncement((v) => !v)}
                        className={`hidden shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold transition-all sm:inline-flex ${
                          isAnnouncement
                            ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                            : "border-emerald-800/80 bg-[#061810] text-emerald-200/80 hover:border-accent"
                        }`}
                      >
                        <span>📢 Admin Announcement</span>
                      </button>
                    ) : null}
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder={
                        isAdmin
                          ? `Message ${activeGroup.title} as Admin...`
                          : `Message ${activeGroup.title}...`
                      }
                      maxLength={2000}
                      className="min-h-11 min-w-0 flex-1 rounded-full border border-emerald-800/80 bg-[#061810] px-4 py-2 text-base text-white placeholder:text-emerald-200/50 focus:border-accent focus:outline-none sm:min-h-10 sm:text-sm"
                    />
                    <button
                      type="submit"
                      disabled={isPending || (!draft.trim() && !pendingAttachment)}
                      className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent text-on-brand transition-opacity hover:opacity-90 disabled:opacity-40 sm:h-10 sm:w-10"
                      aria-label="Send message"
                    >
                      <Icon name="arrow-right" className="h-4 w-4" />
                    </button>
                  </form>
                </>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
