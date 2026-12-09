"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";

import { Icon } from "@/components/ui/icons";
import { notificationText } from "@/lib/notifications/text";
import { createClient } from "@/lib/supabase/client";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const PAUSE_KEY = "iiuc_mobile_alerts_paused";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function syncPushSubscription(enabled: boolean): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return false;

  try {
    const reg = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;

    if (!enabled) {
      const existing = await reg.pushManager.getSubscription();
      const endpoint = existing?.endpoint;
      if (existing) await existing.unsubscribe().catch(() => undefined);
      await fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      }).catch(() => undefined);
      return true;
    }

    if (!VAPID_PUBLIC_KEY) return false;

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
    }

    const res = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(sub.toJSON()),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function showNativeAlert(
  title: string,
  body: string,
  url = "/notifications",
  tag = "iiuc-connect-alert",
) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  if (window.localStorage.getItem(PAUSE_KEY) === "1") return;

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(title, {
        body,
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        tag,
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
    tag,
  });
}

export function PushNotifier({ userId }: { userId: string }) {
  const router = useRouter();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isPaused = window.localStorage.getItem(PAUSE_KEY) === "1";

    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
      if ("Notification" in window && Notification.permission === "granted" && !isPaused) {
        void syncPushSubscription(true);
      }
    }

    const supabase = createClient();

    // Only listen for real-time NEW notifications (no refresh-time unread spam).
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
          const row = payload.new as { id?: string; kind?: string; link?: string };
          const body = notificationText(
            (row.kind ?? "") as Parameters<typeof notificationText>[0],
          );
          void showNativeAlert(
            "IIUC Connect",
            body,
            row.link || "/notifications",
            row.id ? `iiuc-notif-${row.id}` : `iiuc-notif-${Date.now()}`,
          );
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
  const initialPaused = useSyncExternalStore(
    emptySubscribe,
    () => typeof window !== "undefined" && window.localStorage.getItem(PAUSE_KEY) === "1",
    () => false,
  );

  const [overridePermission, setOverridePermission] =
    useState<NotificationPermission | null>(null);
  const [pausedOverride, setPausedOverride] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [tested, setTested] = useState(false);

  const permission = overridePermission ?? detectedPermission;
  const paused = pausedOverride ?? initialPaused;

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  async function handleEnable() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    setBusy(true);
    try {
      const next = await Notification.requestPermission();
      setOverridePermission(next);
      if (next === "granted") {
        window.localStorage.removeItem(PAUSE_KEY);
        setPausedOverride(false);
        await syncPushSubscription(true);
        await showNativeAlert(
          "IIUC Connect",
          "Official mobile & browser alerts are now active. You will receive instant updates when Admin approves your requests.",
          "/notifications",
          "iiuc-alerts-enabled",
        );
        setTested(true);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive() {
    if (typeof window === "undefined") return;
    setBusy(true);
    try {
      const nextPaused = !paused;
      if (nextPaused) {
        window.localStorage.setItem(PAUSE_KEY, "1");
        setPausedOverride(true);
        await syncPushSubscription(false);
      } else {
        window.localStorage.removeItem(PAUSE_KEY);
        setPausedOverride(false);
        await syncPushSubscription(true);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleTestAlert() {
    await showNativeAlert(
      "IIUC Connect",
      "Direct mobile & browser notifications are active on this device.",
      "/notifications",
      "iiuc-test-alert",
    );
    setTested(true);
  }

  if (permission === "loading" || permission === "unsupported") return null;

  const isActive = permission === "granted" && !paused;

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-4 sm:px-5">
      <div className="flex items-center gap-3">
        <span
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            isActive ? "bg-accent/15 text-accent" : "bg-surface-2 text-muted"
          }`}
        >
          <Icon name="bell" className="size-5" />
        </span>
        <div>
          <p className="text-sm font-bold text-ink">
            {isActive
              ? "Mobile & Device Alerts: On"
              : permission === "granted" && paused
                ? "Mobile & Device Alerts: Paused"
                : permission === "denied"
                  ? "Mobile & Browser Alerts Blocked"
                  : "Enable Official Mobile Alerts"}
          </p>
          <p className="text-xs text-muted">
            {isActive
              ? "You receive instant official alerts directly on your device when Admin approves verification, groups, or events."
              : permission === "granted" && paused
                ? "Alerts are paused on this device. Turn them back on to get instant Admin approval notifications."
                : permission === "denied"
                  ? "Allow notifications in your browser site settings to receive instant device alerts."
                  : "Turn on instant mobile notifications so Admin approvals and mentorship updates reach you automatically without refreshing."}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {permission === "default" ? (
          <button
            type="button"
            disabled={busy}
            onClick={handleEnable}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-on-brand transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {busy ? "Enabling…" : "Turn On Mobile Alerts"}
          </button>
        ) : permission === "granted" ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={handleToggleActive}
              className={`inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-60 ${
                isActive
                  ? "border-accent/40 bg-accent/15 text-accent hover:bg-accent/25"
                  : "border-white/20 bg-surface-2 text-ink hover:border-accent/50"
              }`}
            >
              {isActive ? "Turn Off Alerts" : "Turn On Alerts"}
            </button>
            {isActive ? (
              <button
                type="button"
                onClick={handleTestAlert}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-background px-4 py-2 text-xs font-semibold text-muted hover:text-ink"
              >
                {tested ? "Test Sent!" : "Test Alert"}
              </button>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
