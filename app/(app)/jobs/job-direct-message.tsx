"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import { Icon } from "@/components/ui/icons";
import { createClient } from "@/lib/supabase/client";

import { sendJobDirectMessage } from "./dm-actions";

export type DirectMessageItem = {
  id: string;
  senderId: string;
  senderName: string;
  body: string;
  createdAt: string;
};

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function JobDirectMessage({
  currentUserId,
  currentUserName,
  recipientId,
  recipientName,
  recipientMeta,
  jobId,
  jobTitle,
  initialMessages = [],
}: {
  currentUserId: string;
  currentUserName: string;
  recipientId?: string | null;
  recipientName: string;
  recipientMeta?: string;
  jobId: string;
  jobTitle: string;
  initialMessages?: DirectMessageItem[];
}) {
  const [messages, setMessages] = useState<DirectMessageItem[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`job-dm-${jobId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "direct_messages",
          filter: `job_id=eq.${jobId}`,
        },
        (payload) => {
          const row = payload.new as {
            id?: string;
            sender_id?: string;
            body?: string;
            created_at?: string;
          };
          if (!row.id || !row.sender_id || !row.body) return;
          setMessages((prev) => {
            if (prev.some((m) => m.id === row.id)) return prev;
            const filtered = prev.filter(
              (m) =>
                !(
                  m.id.startsWith("temp-dm-") &&
                  m.senderId === row.sender_id &&
                  m.body === row.body
                ),
            );
            return [
              ...filtered,
              {
                id: row.id!,
                senderId: row.sender_id!,
                senderName:
                  row.sender_id === currentUserId ? currentUserName : recipientName,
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
  }, [jobId, currentUserId, currentUserName, recipientName]);

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setError(null);

    const tempId = `temp-dm-${Date.now()}`;
    const optimistic: DirectMessageItem = {
      id: tempId,
      senderId: currentUserId,
      senderName: currentUserName,
      body: text,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimistic]);
    setDraft("");

    startTransition(async () => {
      const res = await sendJobDirectMessage({
        recipientId,
        recipientName,
        jobId,
        jobTitle,
        body: text,
      });
      if (!res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setDraft(text);
        setError(res.error ?? "Could not send message.");
      } else if (res.id) {
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...m, id: res.id! } : m)),
        );
      }
    });
  }

  return (
    <section
      aria-labelledby="job-dm-heading"
      className="flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-sm"
    >
      <div className="border-b border-border bg-bg/50 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <Icon name="message" className="size-4" />
          </span>
          <div className="min-w-0">
            <h2 id="job-dm-heading" className="truncate text-sm font-extrabold text-ink">
              1:1 Message · {recipientName}
            </h2>
            <p className="truncate text-xs text-muted">
              {recipientMeta
                ? `${recipientMeta} · Ask privately about this job`
                : "Ask this alumni directly about role details before applying"}
            </p>
          </div>
        </div>
      </div>

      <div className="flex max-h-72 min-h-[160px] flex-col gap-2.5 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="my-auto py-4 text-center">
            <p className="text-xs font-semibold text-ink">
              Start a private 1:1 conversation with {recipientName}
            </p>
            <p className="mt-1 text-[11px] text-muted">
              Ask about interview rounds, tech stack, or referral details for {jobTitle}.
            </p>
          </div>
        ) : (
          messages.map((m) => {
            const mine = m.senderId === currentUserId;
            return (
              <div
                key={m.id}
                className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
              >
                {!mine ? (
                  <span className="mb-0.5 px-1 text-[10px] font-semibold text-muted">
                    {m.senderName}
                  </span>
                ) : null}
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                    mine
                      ? "rounded-br-sm bg-accent text-on-brand"
                      : "rounded-bl-sm border border-border bg-bg text-ink"
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{m.body}</p>
                </div>
                <span className="mt-0.5 px-1 text-[10px] text-muted">
                  {formatTime(m.createdAt)}
                </span>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {error ? (
        <p className="px-4 pb-2 text-xs text-danger">{error}</p>
      ) : null}

      <form
        onSubmit={handleSend}
        className="flex items-center gap-2 border-t border-border bg-bg/40 p-3"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={`Message ${recipientName} about this job...`}
          maxLength={2000}
          className="min-h-11 flex-1 rounded-full border border-border bg-surface px-4 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none sm:min-h-10 sm:text-xs"
        />
        <button
          type="submit"
          disabled={isPending || !draft.trim()}
          className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent text-on-brand transition-opacity hover:opacity-90 disabled:opacity-40 sm:h-10 sm:w-10"
          aria-label="Send 1:1 message"
        >
          <Icon name="arrow-right" className="size-4" />
        </button>
      </form>
    </section>
  );
}
