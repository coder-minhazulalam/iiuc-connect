"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";

import { Icon } from "@/components/ui/icons";
import { createClient } from "@/lib/supabase/client";

import { requestJoinBatchGroup, sendGroupMessage } from "./actions";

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
  createdAt: string;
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
};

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
}: Props) {
  const [groups, setGroups] = useState<MessengerGroup[]>(initialGroups);
  const [messages, setMessages] = useState<MessengerMessage[]>(initialMessages);
  const [activeGroupId, setActiveGroupId] = useState<string>(
    initialGroups[0]?.id ?? "",
  );
  const [mobilePane, setMobilePane] = useState<"list" | "chat">("list");
  const [searchQuery, setSearchQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeGroup = useMemo(
    () => groups.find((g) => g.id === activeGroupId) ?? groups[0] ?? null,
    [groups, activeGroupId],
  );

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.batch.toLowerCase().includes(q) ||
        g.kind.toLowerCase().includes(q) ||
        g.gender.toLowerCase().includes(q),
    );
  }, [groups, searchQuery]);

  const activeMessages = useMemo(
    () =>
      activeGroup
        ? messages.filter((m) => m.groupId === activeGroup.id)
        : [],
    [messages, activeGroup],
  );

  const canChat = Boolean(
    activeGroup &&
      !activeGroup.isPreview &&
      (isAdmin || activeGroup.membershipStatus === "approved"),
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeMessages.length, activeGroup?.id]);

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
            created_at?: string;
          };
          if (!row.id || !row.group_id || !row.sender_id || !row.body) return;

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
                body: row.body!,
                createdAt: row.created_at ?? new Date().toISOString(),
              },
            ];
          });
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
    setFeedback(null);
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

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!activeGroup || !canChat) return;
    const text = draft.trim();
    if (!text) return;

    const tempId = `temp-${Date.now()}`;
    const optimistic: MessengerMessage = {
      id: tempId,
      groupId: activeGroup.id,
      senderId: currentUserId,
      senderName: currentUserName,
      senderMeta: currentUserMeta,
      body: text,
      createdAt: new Date().toISOString(),
    };

    setDraft("");
    setFeedback(null);
    setMessages((prev) => [...prev, optimistic]);

    startTransition(async () => {
      const res = await sendGroupMessage(activeGroup.id, text);
      if (!res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setDraft(text);
        setFeedback(res.error ?? "Failed to send message.");
      }
    });
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
      <div className="grid h-[calc(100dvh-12.5rem)] min-h-[420px] md:h-[calc(100vh-13rem)] md:grid-cols-[320px_minmax(0,1fr)]">
        {/* Left Sidebar: Recommended & Joined Batch Groups */}
        <aside
          className={`min-h-0 flex-col border-b border-line bg-bg/40 md:border-b-0 md:border-r ${
            mobilePane === "chat" ? "hidden md:flex" : "flex"
          }`}
        >
          <div className="border-b border-line p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-accent/15 text-accent">
                  <Icon name="message" className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-ink">
                    Batch Messenger
                  </h2>
                  <p className="text-xs text-muted">
                    {isAdmin
                      ? "All batches (40–65)"
                      : userBatch
                        ? `Recommended for Batch ${userBatch}`
                        : "Batch-verified groups"}
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-medium text-muted">
                {groups.length}
              </span>
            </div>

            {groups.length > 3 && (
              <div className="relative mt-3">
                <Icon
                  name="search"
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter batch or Male/Female..."
                  className="w-full rounded-xl border border-line bg-surface py-1.5 pl-8 pr-3 text-xs text-ink placeholder:text-muted focus:border-accent focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="flex-1 divide-y divide-line overflow-y-auto">
            {filteredGroups.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted">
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
                    className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors ${
                      isSelected
                        ? "bg-accent/10"
                        : "hover:bg-surface/80"
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        group.gender === "male"
                          ? "bg-accent/15 text-accent"
                          : "bg-emerald-500/15 text-emerald-300"
                      }`}
                    >
                      B{group.batch}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-ink">
                          {group.title}
                        </p>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md border border-line bg-surface px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted">
                          {group.kind === "alumni" ? "Alumni" : "Student"}
                        </span>
                        <span className="rounded-md border border-line bg-surface px-1.5 py-0.5 text-[10px] font-medium capitalize text-muted">
                          {group.gender}
                        </span>
                        {status === "approved" ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-accent/15 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                            <Icon name="check" className="h-2.5 w-2.5" />
                            Joined
                          </span>
                        ) : status === "pending" ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-warn/15 px-1.5 py-0.5 text-[10px] font-semibold text-warn">
                            <Icon name="clock" className="h-2.5 w-2.5" />
                            Pending
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-surface px-1.5 py-0.5 text-[10px] font-medium text-muted">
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
          className={`min-h-0 flex-col bg-surface ${
            mobilePane === "list" ? "hidden md:flex" : "flex"
          }`}
        >
          {!activeGroup ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <Icon name="users" className="h-10 w-10 text-muted" />
              <h3 className="mt-3 text-base font-semibold text-ink">
                No batch group selected
              </h3>
              <p className="mt-1 max-w-sm text-sm text-muted">
                Your recommended batch group (40–54 Alumni or 55–65 Student)
                will appear here once your batch is set on your profile.
              </p>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMobilePane("list")}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line text-muted hover:text-ink md:hidden"
                    aria-label="Back to groups"
                  >
                    <Icon name="arrow-right" className="h-4 w-4 rotate-180" />
                  </button>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/15 text-xs font-bold text-accent">
                    B{activeGroup.batch}
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-ink sm:text-base">
                      {activeGroup.title}
                    </h3>
                    <p className="truncate text-xs text-muted">
                      {activeGroup.kind === "alumni"
                        ? "Alumni Batch Group (40–54)"
                        : "Student Batch Group (55–65)"}{" "}
                      · {activeGroup.memberCount}{" "}
                      {activeGroup.memberCount === 1 ? "member" : "members"}
                    </p>
                  </div>
                </div>

                {isAdmin && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-accent/30 bg-accent/10 px-2.5 py-1 text-[11px] font-semibold text-accent">
                    <Icon name="shield-check" className="h-3.5 w-3.5" />
                    Admin Access
                  </span>
                )}
              </header>

              {feedback && (
                <div className="border-b border-line bg-bg/60 px-4 py-2 text-xs text-ink">
                  {feedback}
                </div>
              )}

              {/* Chat Body or Approval Gate */}
              {!canChat ? (
                <div className="flex flex-1 flex-col items-center justify-center p-6 text-center sm:p-10">
                  <div className="max-w-md rounded-2xl border border-line bg-bg/50 p-6">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent/15 text-accent">
                      {activeGroup.membershipStatus === "pending" ? (
                        <Icon name="clock" className="h-6 w-6 text-warn" />
                      ) : (
                        <Icon name="shield-check" className="h-6 w-6" />
                      )}
                    </div>
                    <h4 className="mt-4 text-base font-semibold text-ink">
                      {activeGroup.membershipStatus === "pending"
                        ? "Waiting for Admin Approval"
                        : `Join ${activeGroup.title}`}
                    </h4>
                    <p className="mt-2 text-sm text-muted">
                      {activeGroup.membershipStatus === "pending"
                        ? "Your join request has been sent to the Admin Dashboard. Once approved, you can read and send messages here."
                        : activeGroup.membershipStatus === "rejected"
                          ? "Your previous request was declined by an admin. You can submit a new request if needed."
                          : "Only verified members of this exact batch and group can join after Admin approval."}
                    </p>

                    {!isVerifiedUser && !isAdmin ? (
                      <p className="mt-4 rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-xs text-warn">
                        Complete account verification first to request group
                        membership.
                      </p>
                    ) : activeGroup.membershipStatus !== "pending" ? (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleJoinRequest(activeGroup)}
                        className="mt-5 inline-flex items-center justify-center rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-on-brand transition-opacity hover:opacity-90 disabled:opacity-50"
                      >
                        {isPending ? "Sending Request..." : "Request to Join"}
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : (
                <>
                  {/* Messages Feed */}
                  <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
                    {activeMessages.length === 0 ? (
                      <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                        <Icon name="message" className="h-8 w-8 text-muted/60" />
                        <p className="mt-2 text-sm font-medium text-ink">
                          No messages yet in {activeGroup.title}
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          Say hello to start the batch conversation.
                        </p>
                      </div>
                    ) : (
                      activeMessages.map((msg) => {
                        const mine = msg.senderId === currentUserId;
                        return (
                          <div
                            key={msg.id}
                            className={`flex items-end gap-2.5 ${
                              mine ? "justify-end" : "justify-start"
                            }`}
                          >
                            {!mine && (
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-bg text-[11px] font-bold text-ink">
                                {getInitials(msg.senderName)}
                              </div>
                            )}
                            <div
                              className={`max-w-[78%] sm:max-w-[68%] ${
                                mine ? "items-end text-right" : "items-start"
                              }`}
                            >
                              {!mine && (
                                <p className="mb-1 px-1 text-[11px] font-medium text-muted">
                                  {msg.senderName}
                                  {msg.senderMeta ? ` · ${msg.senderMeta}` : ""}
                                </p>
                              )}
                              <div
                                className={`rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                                  mine
                                    ? "rounded-br-sm bg-accent text-on-brand"
                                    : "rounded-bl-sm border border-line bg-bg text-ink"
                                }`}
                              >
                                <p className="whitespace-pre-wrap break-words">
                                  {msg.body}
                                </p>
                              </div>
                              <p className="mt-1 px-1 text-[10px] text-muted">
                                {formatTime(msg.createdAt)}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={bottomRef} />
                  </div>

                  {/* Messenger Composer */}
                  <form
                    onSubmit={handleSend}
                    className="flex shrink-0 items-center gap-2 border-t border-line bg-bg/60 p-2.5 sm:px-4 sm:py-3"
                  >
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder={`Message ${activeGroup.title}...`}
                      maxLength={2000}
                      className="min-h-11 flex-1 rounded-full border border-line bg-surface px-4 py-2 text-base text-ink placeholder:text-muted focus:border-accent focus:outline-none sm:min-h-10 sm:text-sm"
                    />
                    <button
                      type="submit"
                      disabled={isPending || !draft.trim()}
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-on-brand transition-opacity hover:opacity-90 disabled:opacity-40 sm:h-10 sm:w-10"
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
