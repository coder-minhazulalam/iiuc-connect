import { NOTIFICATION_TEXT } from "@/supabase/functions/send-emails/text";
import type { Enums } from "@/types/database.types";

type Kind = Enums<"notification_kind">;

// Typed here, so a kind the database has and the list lacks fails the type check.
const TEXT: Record<Kind, string> = NOTIFICATION_TEXT;

/** One plain sentence per kind. A row holds no names or free text by design. */
export function notificationText(kind: Kind): string {
  return TEXT[kind] ?? "Something changed.";
}
