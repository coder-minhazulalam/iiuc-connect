"use client";

import { useEffect, useState } from "react";

import { Icon } from "@/components/ui/icons";
import { notificationText } from "@/lib/notifications/text";
import { createClient } from "@/lib/supabase/client";

async function showNativeAlert(title: string, body: string, url = "/notifications") {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(title, {
        body,
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        data: { url },
      });
      return;
    }
  } catch {
    // Fall back to standard Notification API if service worker is not ready.
  }

  new Notification(title, {
    body,
    icon: "/icons/icon-192.png",
  });
}

export function PushNotifier({ userId }: { userId: string }) {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    const supabase = createClient();
    const channel = supabase
      .channel(`user-alerts-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const row = payload.new as { kind?: string; link?: string };
          const body = notificationText(
            (row.kind ?? "") as Parameters<typeof notificationText>[0],
          );
          void showNativeAlert("IIUC Connect Alert", body, row.link || "/notifications");
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  return null;
}

export function PushOptInBanner() {
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }
    return Notification.permission;
  });
  const [tested, setTested] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setPermission(Notification.permission);
    }
  }, []);

  async function handleEnable() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const next = await Notification.requestPermission();
    setPermission(next);
    if (next === "granted") {
      await showNativeAlert(
        "IIUC Connect Alerts Enabled",
        "You will now receive instant verification and mentorship alerts on this device.",
        "/notifications",
      );
      setTested(true);
    }
  }

  async function handleTestAlert() {
    await showNativeAlert(
      "IIUC Connect Test Alert",
      "Mobile & Browser PWA notifications are active on this device.",
      "/notifications",
    );
    setTested(true);
  }

  if (permission === "unsupported") return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-4 sm:px-5">
      <div className="flex items-center gap-3">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
          <Icon name="bell" className="size-5" />
        </span>
        <div>
          <p className="text-sm font-bold text-ink">
            {permission === "granted"
              ? "Browser & Mobile PWA Alerts Active"
              : permission === "denied"
                ? "Browser Alerts Blocked"
                : "Enable Instant Browser & Mobile PWA Alerts"}
          </p>
          <p className="text-xs text-muted">
            {permission === "granted"
              ? "Verification approvals and mentorship updates trigger instant device notifications."
              : permission === "denied"
                ? "Allow notifications in your browser site settings to receive instant device alerts."
                : "Get instant notifications on your phone or desktop when Admin verifies your account or Alumni accepts mentorship."}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {permission === "default" ? (
          <button
            type="button"
            onClick={handleEnable}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-on-brand transition-opacity hover:opacity-90"
          >
            Allow Notifications
          </button>
        ) : permission === "granted" ? (
          <button
            type="button"
            onClick={handleTestAlert}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-accent/40 bg-accent/15 px-4 py-2 text-xs font-semibold text-accent hover:bg-accent/25"
          >
            {tested ? "Test Alert Sent!" : "Send Test Alert"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
