"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { Icon } from "@/components/ui/icons";
import { cn } from "@/lib/ui/cn";

const baseClass =
  "relative inline-flex size-11 items-center justify-center rounded-full no-underline transition-colors duration-200";

export function TopRightIcons({ unreadSlot }: { unreadSlot: ReactNode }) {
  const pathname = usePathname();

  const onNotifications = pathname.startsWith("/notifications");
  const onMessages = pathname.startsWith("/messages");
  const onProfile =
    pathname.startsWith("/profile") ||
    pathname.startsWith("/student") ||
    pathname.startsWith("/alumni") ||
    pathname.startsWith("/admin");

  return (
    <div className="ml-auto flex items-center gap-1 md:ml-0">
      <Link
        href="/notifications"
        title="Notifications"
        aria-current={onNotifications ? "page" : undefined}
        className={cn(
          baseClass,
          "bell",
          onNotifications
            ? "bg-accent text-on-brand shadow-sm"
            : "text-foreground hover:bg-white/10",
        )}
      >
        <Icon name="bell" className="size-6" />
        <span className="sr-only">Notifications</span>
        {unreadSlot}
      </Link>
      <Link
        href="/messages"
        title="Messages"
        aria-current={onMessages ? "page" : undefined}
        className={cn(
          baseClass,
          onMessages
            ? "bg-accent text-on-brand shadow-sm"
            : "text-foreground hover:bg-white/10",
        )}
      >
        <Icon name="message" className="size-6" />
        <span className="sr-only">Messages</span>
      </Link>
      <Link
        href="/profile"
        title="My Profile"
        aria-current={onProfile ? "page" : undefined}
        className={cn(
          baseClass,
          onProfile
            ? "bg-accent text-on-brand shadow-sm"
            : "text-foreground hover:bg-white/10",
        )}
      >
        <Icon name="user" className="size-6" />
        <span className="sr-only">My Profile</span>
      </Link>
    </div>
  );
}
