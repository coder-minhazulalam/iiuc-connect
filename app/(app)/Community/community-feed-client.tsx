"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";

import { Icon } from "@/components/ui/icons";
import { createClient } from "@/lib/supabase/client";

import {
  addCommunityComment,
  createCommunityPost,
  toggleCommunityLike,
} from "./actions";

export type CommunityComment = {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: "alumni" | "student" | "admin";
  authorBatch: string | null;
  body: string;
  createdAt: string;
};

export type CommunityPost = {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: "alumni" | "student" | "admin";
  authorMeta: string;
  category: string;
  body: string;
  imageUrl: string | null;
  createdAt: string;
  likesCount: number;
  likedByMe: boolean;
  comments: CommunityComment[];
  isSample?: boolean;
};

type Props = {
  currentUserId: string;
  currentUserName: string;
  currentUserRole: "alumni" | "student" | "admin";
  currentUserMeta: string;
  initialPosts: CommunityPost[];
};

const CATEGORIES = [
  "General Discussion",
  "Research & Publications",
  "Jobs & Internships",
  "Scholarships & Higher Studies",
  "Projects & Collaboration",
  "Events & Workshops",
  "Professional Achievements",
  "Career Experience / Advice",
] as const;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Just now";
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

async function compressImageFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.readAsDataURL(file);
  });

  if (file.size <= 350_000) return dataUrl;

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxWidth = 1200;
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export function CommunityFeedClient({
  currentUserId,
  currentUserName,
  currentUserRole,
  currentUserMeta,
  initialPosts,
}: Props) {
  const [posts, setPosts] = useState<CommunityPost[]>(initialPosts);
  const [filter, setFilter] = useState<"all" | "alumni" | "student" | "photos" | "saved">("all");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("General Discussion");
  const [body, setBody] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [reportedIds, setReportedIds] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const router = useRouter();

  useEffect(() => {
    setPosts(initialPosts);
  }, [initialPosts]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("community-feed-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "community_posts" },
        () => router.refresh(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "community_post_comments" },
        () => router.refresh(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [router]);

  const firstName = currentUserName.trim().split(/\s+/)[0] || "there";

  const visiblePosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((post) => {
      if (filter === "alumni" && post.authorRole !== "alumni") return false;
      if (filter === "student" && post.authorRole !== "student") return false;
      if (filter === "photos" && !post.imageUrl) return false;
      if (filter === "saved" && !savedIds[post.id]) return false;
      if (q) {
        return (
          post.body.toLowerCase().includes(q) ||
          post.authorName.toLowerCase().includes(q) ||
          post.category.toLowerCase().includes(q) ||
          post.authorMeta.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [posts, filter, search, savedIds]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setNotice("Please select an image file (PNG, JPG, WebP).");
      return;
    }
    setNotice(null);
    const compressed = await compressImageFile(file);
    setImagePreview(compressed);
  }

  function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = body.trim();
    if (!trimmed) return;
    setNotice(null);

    const optimisticId = `temp-${Date.now()}`;
    const optimisticPost: CommunityPost = {
      id: optimisticId,
      authorId: currentUserId,
      authorName: currentUserName,
      authorRole: currentUserRole,
      authorMeta: currentUserMeta,
      category,
      body: trimmed,
      imageUrl: imagePreview,
      createdAt: new Date().toISOString(),
      likesCount: 0,
      likedByMe: false,
      comments: [],
    };

    setPosts((prev) => [optimisticPost, ...prev]);
    const savedImage = imagePreview;
    setBody("");
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";

    startTransition(async () => {
      const res = await createCommunityPost({
        category,
        body: trimmed,
        imageUrl: savedImage,
      });
      if (!res.ok) {
        setPosts((prev) => prev.filter((p) => p.id !== optimisticId));
        setBody(trimmed);
        setImagePreview(savedImage);
        setNotice(res.error ?? "Could not publish post.");
        return;
      }
      if (res.id) {
        setPosts((prev) =>
          prev.map((p) => (p.id === optimisticId ? { ...p, id: res.id! } : p)),
        );
      }
    });
  }

  function handleToggleLike(postId: string) {
    const target = posts.find((p) => p.id === postId);
    if (!target) return;
    const wasLiked = target.likedByMe;

    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              likedByMe: !wasLiked,
              likesCount: Math.max(0, p.likesCount + (wasLiked ? -1 : 1)),
            }
          : p,
      ),
    );

    startTransition(async () => {
      await toggleCommunityLike(postId, wasLiked);
    });
  }

  function handleAddComment(postId: string, e: React.FormEvent) {
    e.preventDefault();
    const text = (commentDrafts[postId] ?? "").trim();
    if (!text) return;

    const newComment: CommunityComment = {
      id: `temp-c-${Date.now()}`,
      authorId: currentUserId,
      authorName: currentUserName,
      authorRole: currentUserRole,
      authorBatch: null,
      body: text,
      createdAt: new Date().toISOString(),
    };

    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, comments: [...p.comments, newComment] } : p,
      ),
    );
    setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
    setOpenComments((prev) => ({ ...prev, [postId]: true }));

    startTransition(async () => {
      await addCommunityComment(postId, text);
    });
  }

  function handleShare(postId: string) {
    if (typeof window !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(`${window.location.origin}/Community#${postId}`);
    }
    setCopiedId(postId);
    setTimeout(() => setCopiedId((prev) => (prev === postId ? null : prev)), 2000);
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Facebook-style Create Post Composer */}
      <form
        onSubmit={handleCreatePost}
        className="rounded-2xl border border-line bg-surface p-5 shadow-sm"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/15 text-xs font-bold text-accent">
            {getInitials(currentUserName)}
          </div>
          <div className="min-w-0 flex-1">
            <textarea
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={`What's on your mind, ${firstName}? Share career news, projects, or campus moments...`}
              maxLength={4000}
              className="w-full resize-none rounded-2xl border border-line bg-bg/60 px-4 py-3 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none"
            />

            {imagePreview ? (
              <div className="relative mt-3 overflow-hidden rounded-xl border border-line bg-bg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imagePreview}
                  alt="Selected attachment preview"
                  className="max-h-80 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setImagePreview(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black"
                  aria-label="Remove photo"
                >
                  <Icon name="x" className="h-4 w-4" />
                </button>
              </div>
            ) : null}

            {notice ? (
              <p className="mt-2 text-xs text-danger">{notice}</p>
            ) : null}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                  id="community-photo-upload"
                />
                <label
                  htmlFor="community-photo-upload"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-bg px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-accent/50"
                >
                  <Icon name="plus" className="h-3.5 w-3.5 text-accent" />
                  Photo / Picture
                </label>

                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  aria-label="Post category"
                  className="rounded-xl border border-line bg-bg px-3 py-1.5 text-xs font-medium text-ink focus:border-accent focus:outline-none"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={isPending || !body.trim()}
                className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2 text-xs font-semibold text-on-brand transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                {isPending ? "Posting..." : "Post to Community"}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Feed Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: "All Posts" },
              { id: "alumni", label: "Alumni" },
              { id: "student", label: "Students" },
              { id: "photos", label: "Photos" },
              { id: "saved", label: "Saved" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                filter === item.id
                  ? "bg-accent text-on-brand"
                  : "bg-bg text-muted hover:text-ink"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Icon
            name="search"
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search posts, alumni, topics..."
            className="w-full rounded-full border border-line bg-bg py-1.5 pl-8 pr-3 text-xs text-ink placeholder:text-muted focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      {/* Scrollable Facebook-style Posts */}
      <div className="flex flex-col gap-5">
        {visiblePosts.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface p-10 text-center">
            <p className="text-base font-semibold text-ink">No matching posts yet</p>
            <p className="mt-1 text-sm text-muted">
              Be the first to share an update, photo, or story with IIUC CSE.
            </p>
          </div>
        ) : (
          visiblePosts.map((post) => {
            const commentsExpanded = Boolean(openComments[post.id]);
            const draft = commentDrafts[post.id] ?? "";
            return (
              <article
                key={post.id}
                id={post.id}
                className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm"
              >
                {/* Post Header */}
                <div className="flex items-start justify-between gap-3 p-5 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent/15 text-xs font-bold text-accent">
                      {getInitials(post.authorName)}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        {post.isSample ? (
                          <span className="text-sm font-bold text-ink">
                            {post.authorName}
                          </span>
                        ) : (
                          <Link
                            href={`/members/${post.authorId}`}
                            className="text-sm font-bold text-ink no-underline hover:underline"
                          >
                            {post.authorName}
                          </Link>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                            post.authorRole === "alumni"
                              ? "bg-accent/15 text-accent"
                              : post.authorRole === "admin"
                                ? "bg-warn/15 text-warn"
                                : "bg-bg text-muted border border-line"
                          }`}
                        >
                          {post.authorRole}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        {post.authorMeta ? `${post.authorMeta} · ` : ""}
                        {formatRelativeTime(post.createdAt)}
                      </p>
                    </div>
                  </div>

                  <span className="rounded-full border border-line bg-bg px-2.5 py-0.5 text-[11px] font-medium text-muted">
                    {post.category}
                  </span>
                </div>

                {/* Post Text */}
                <div className="px-5 pb-3">
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
                    {post.body}
                  </p>
                </div>

                {/* Post Image */}
                {post.imageUrl ? (
                  <div className="border-y border-line bg-black/20">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={post.imageUrl}
                      alt={`Shared by ${post.authorName}`}
                      className="max-h-[480px] w-full object-cover"
                    />
                  </div>
                ) : null}

                {/* Reactions Summary */}
                <div className="flex items-center justify-between border-b border-line px-5 py-2.5 text-xs text-muted">
                  <span>
                    {post.likesCount} {post.likesCount === 1 ? "Like" : "Likes"}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenComments((prev) => ({
                        ...prev,
                        [post.id]: !prev[post.id],
                      }))
                    }
                    className="hover:text-ink"
                  >
                    {post.comments.length}{" "}
                    {post.comments.length === 1 ? "Comment" : "Comments"}
                  </button>
                </div>

                {/* Post Lifecycle Action Bar: Like · Comment · Share · Save · Report */}
                <div className="grid grid-cols-5 divide-x divide-line">
                  <button
                    type="button"
                    onClick={() => handleToggleLike(post.id)}
                    className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold transition-colors hover:bg-bg/60 ${
                      post.likedByMe ? "text-accent" : "text-muted hover:text-ink"
                    }`}
                  >
                    <Icon name="check" className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{post.likedByMe ? "Liked" : "Like"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenComments((prev) => ({
                        ...prev,
                        [post.id]: !prev[post.id],
                      }))
                    }
                    className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-muted transition-colors hover:bg-bg/60 hover:text-ink"
                  >
                    <Icon name="message" className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Comment</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShare(post.id)}
                    className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-muted transition-colors hover:bg-bg/60 hover:text-ink"
                  >
                    <Icon name="link" className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{copiedId === post.id ? "Copied!" : "Share"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSavedIds((prev) => ({
                        ...prev,
                        [post.id]: !prev[post.id],
                      }))
                    }
                    className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold transition-colors hover:bg-bg/60 ${
                      savedIds[post.id] ? "text-accent" : "text-muted hover:text-ink"
                    }`}
                  >
                    <Icon name="plus" className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{savedIds[post.id] ? "Saved" : "Save"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setReportedIds((prev) => ({
                        ...prev,
                        [post.id]: true,
                      }))
                    }
                    className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold transition-colors hover:bg-bg/60 ${
                      reportedIds[post.id] ? "text-danger" : "text-muted hover:text-danger"
                    }`}
                  >
                    <Icon name="alert" className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{reportedIds[post.id] ? "Reported" : "Report"}</span>
                  </button>
                </div>

                {/* Expandable Comments Drawer */}
                {commentsExpanded ? (
                  <div className="border-t border-line bg-bg/40 p-4 sm:px-5">
                    {post.comments.length > 0 ? (
                      <div className="mb-3 space-y-2.5">
                        {post.comments.map((c) => (
                          <div key={c.id} className="flex items-start gap-2.5">
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface border border-line text-[10px] font-bold text-ink">
                              {getInitials(c.authorName)}
                            </div>
                            <div className="min-w-0 flex-1 rounded-2xl border border-line bg-surface px-3.5 py-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-semibold text-ink">
                                  {c.authorName}
                                </span>
                                <span className="text-[10px] capitalize text-muted">
                                  {c.authorRole}
                                  {c.authorBatch ? ` · Batch ${c.authorBatch}` : ""}
                                </span>
                                <span className="text-[10px] text-muted">
                                  {formatRelativeTime(c.createdAt)}
                                </span>
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-ink">
                                {c.body}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    <form
                      onSubmit={(e) => handleAddComment(post.id, e)}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={draft}
                        onChange={(e) =>
                          setCommentDrafts((prev) => ({
                            ...prev,
                            [post.id]: e.target.value,
                          }))
                        }
                        placeholder="Write a comment..."
                        maxLength={1000}
                        className="flex-1 rounded-full border border-line bg-surface px-4 py-2 text-xs text-ink placeholder:text-muted focus:border-accent focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!draft.trim()}
                        className="rounded-full bg-accent px-4 py-2 text-xs font-semibold text-on-brand transition-opacity hover:opacity-90 disabled:opacity-40"
                      >
                        Reply
                      </button>
                    </form>
                  </div>
                ) : null}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
