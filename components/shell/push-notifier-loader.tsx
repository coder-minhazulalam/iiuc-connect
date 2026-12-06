import { getCurrentUser } from "@/lib/auth/session";

import { PushNotifier } from "./push-notifier";

export async function PushNotifierLoader() {
  const user = await getCurrentUser();
  if (!user) return null;
  return <PushNotifier userId={user.id} />;
}
