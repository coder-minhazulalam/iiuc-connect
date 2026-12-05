"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function untypedDb(supabase: Awaited<ReturnType<typeof createClient>>): any {
  return supabase;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function createCommunityPost(input: {
  category: string;
  body: string;
  imageUrl?: string | null;
}): Promise<{ ok: boolean; id?: string; persisted?: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in first." };

  const body = input.body.trim();
  if (!body) return { ok: false, error: "Write something before posting." };
  if (body.length > 4000) {
    return { ok: false, error: "Post is too long (max 4000 characters)." };
  }

  const imageUrl = input.imageUrl?.trim() || null;
  if (imageUrl && imageUrl.length > 2_000_000) {
    return { ok: false, error: "Image is too large. Please choose a smaller photo." };
  }

  const supabase = await createClient();
  const db = untypedDb(supabase);

  const { data, error } = await db
    .from("community_posts")
    .insert({
      author_id: user.id,
      category: input.category || "General",
      body,
      image_url: imageUrl,
    })
    .select("id")
    .single();

  if (error) {
    // Graceful fallback if community_posts migration has not been run yet.
    return { ok: true, id: `local-${Date.now()}`, persisted: false };
  }

  revalidatePath("/Community");
  return { ok: true, id: String(data.id), persisted: true };
}

export async function toggleCommunityLike(
  postId: string,
  currentlyLiked: boolean,
): Promise<{ ok: boolean; persisted?: boolean }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  if (!UUID_RE.test(postId)) return { ok: true, persisted: false };

  const supabase = await createClient();
  const db = untypedDb(supabase);

  if (currentlyLiked) {
    const { error } = await db
      .from("community_post_likes")
      .delete()
      .eq("post_id", postId)
      .eq("user_id", user.id);
    if (error) return { ok: true, persisted: false };
  } else {
    const { error } = await db
      .from("community_post_likes")
      .insert({ post_id: postId, user_id: user.id });
    if (error) return { ok: true, persisted: false };
  }

  revalidatePath("/Community");
  return { ok: true, persisted: true };
}

export async function addCommunityComment(
  postId: string,
  body: string,
): Promise<{ ok: boolean; id?: string; persisted?: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in first." };

  const trimmed = body.trim();
  if (!trimmed) return { ok: false, error: "Comment cannot be empty." };
  if (trimmed.length > 1000) {
    return { ok: false, error: "Comment is too long (max 1000 characters)." };
  }
  if (!UUID_RE.test(postId)) {
    return { ok: true, id: `local-c-${Date.now()}`, persisted: false };
  }

  const supabase = await createClient();
  const db = untypedDb(supabase);

  const { data, error } = await db
    .from("community_post_comments")
    .insert({
      post_id: postId,
      author_id: user.id,
      body: trimmed,
    })
    .select("id")
    .single();

  if (error) return { ok: true, id: `local-c-${Date.now()}`, persisted: false };

  revalidatePath("/Community");
  return { ok: true, id: String(data.id), persisted: true };
}
