"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";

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
  const router = useRouter();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    const supabase = createClient();

    // Check unread notifications on load & whenever the user returns to the tab/app.
    const checkUnread = async () => {
      if (typeof window === "undefined" || !("Notification" in window)) return;
      if (Notification.permission !== "granted") return;
      const { data } = await supabase
        .from("notifications")
        .select("id, kind, link")
        .eq("user_id", userId)
        .is("read_at", null)
        .order("created_at", { ascending: false })
        .limit(3);
      if (!data || data.length === 0) return;

      const key = `iiuc_seen_alerts_${userId}`;
      const seenRaw = window.localStorage.getItem(key);
      const seen = new Set<string>(seenRaw ? (JSON.parse(seenRaw) as string[]) : []);
      for (const row of data) {
        if (!seen.has(row.id)) {
          seen.add(row.id);
          const body = notificationText(row.kind);
          void showNativeAlert("IIUC Connect Alert", body, row.link || "/notifications");
        }
      }
      window.localStorage.setItem(key, JSON.stringify(Array.from(seen).slice(-50)));
    };

    void checkUnread();
    const onVisible = () => {
      if (document.visibilityState === "visible") void checkUnread();
    };
    document.addEventListener("visibilitychange", onVisible);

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
          router.refresh();
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        () => {
          router.refresh();
        },
      )
      .subscribe();

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      void supabase.removeChannel(channel);
    };
  }, [userId, router]);

  return null;
}

const emptySubscribe = () => () => {};

export function PushOptInBanner() {
  const detectedPermission = useSyncExternalStore<
    NotificationPermission | "unsupported" | "loading"
  >(
    emptySubscribe,
    () =>
      typeof window !== "undefined" && "Notification" in window
        ? Notification.permission
        : "unsupported",
    () => "loading",
  );
  const [overridePermission, setOverridePermission] =
    useState<NotificationPermission | null>(null);
  const permission = overridePermission ?? detectedPermission;
  const [tested, setTested] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  async function handleEnable() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    const next = await Notification.requestPermission();
    setOverridePermission(next);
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

  if (permission === "loading" || permission === "unsupported") return null;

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
