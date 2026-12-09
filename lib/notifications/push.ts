import "server-only";

import { sendNotification, setVapidDetails } from "web-push";

import type { createClient } from "@/lib/supabase/server";

type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
};

function getVapidConfig() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const contact = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "admin@iiuc-connect.app";
  if (!publicKey || !privateKey) return null;
  return {
    publicKey,
    privateKey,
    subject: contact.startsWith("mailto:") ? contact : `mailto:${contact}`,
  };
}

/**
 * Sends a real Web Push notification to all subscribed mobile/desktop devices
 * of the given user IDs. Safe no-op if VAPID keys or migration are not yet present.
 */
export async function sendWebPushToUsers(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userIds: string[],
  payload: PushPayload,
) {
  const uniqueIds = Array.from(new Set(userIds.filter((id) => /^[0-9a-f-]{36}$/i.test(id))));
  if (uniqueIds.length === 0) return;

  const vapid = getVapidConfig();
  if (!vapid) return;

  try {
    setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
  } catch (err) {
    console.error("web-push VAPID config error:", err);
    return;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;
  const { data: subs, error } = await db.rpc("admin_list_user_push_subscriptions", {
    p_user_ids: uniqueIds,
  });

  if (error || !Array.isArray(subs) || subs.length === 0) {
    return;
  }

  const bodyJson = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url ?? "/notifications",
    tag: payload.tag ?? `iiuc-alert-${Date.now()}`,
  });

  await Promise.allSettled(
    subs.map(
      async (sub: { id: string; endpoint: string; p256dh: string; auth: string }) => {
        try {
          await sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            bodyJson,
          );
        } catch (pushErr: unknown) {
          const status = (pushErr as { statusCode?: number })?.statusCode;
          // Clean up expired/unsubscribed endpoints (404/410) silently.
          if (status === 404 || status === 410) {
            await db.from("push_subscriptions").delete().eq("id", sub.id);
          }
        }
      },
    ),
  );
}
