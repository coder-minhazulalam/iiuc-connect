import "server-only";

import {
  type Line,
  type Position,
  STATUS_LOG_FILTER,
  type View,
  decisionLine,
  eventLine,
  olderThan,
  sectionLine,
  statusLine,
  suspensionLine,
  takePage,
} from "@/lib/admin/trail";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;
export type RecordPage = { lines: Line[]; older: string | null };

/**
 * One page of one view of the record, newest first. Every read runs as the admin who is
 * looking, so Row Level Security decides what comes back. Null when it could not be read.
 */
export async function loadRecord(
  supabase: Supabase,
  view: View,
  size: number,
  before: Position | null = null,
): Promise<RecordPage | null> {
  const failed = (code: string) => {
    console.error(`admin record (${view}) failed:`, code);
    return null;
  };
  const page = <T extends { id: string | number }>(rows: T[], time: (row: T) => string, line: (row: T) => Line) => {
    const taken = takePage(rows, size, (row) => ({ at: time(row), id: String(row.id) }));
    return { lines: taken.rows.map(line), older: taken.older };
  };
  const newest = { ascending: false } as const;

  if (view === "decisions") {
    let query = supabase
      .from("verification_requests")
      .select(
        "id, decided_at, status, claimed_affiliation, claimed_batch, claimed_graduation_year, review_notes, user_id, reviewer_id, member:profiles!verification_requests_user_id_fkey(full_name), reviewer:profiles!verification_requests_reviewer_id_fkey(full_name)",
      )
      .in("status", ["approved", "rejected"]);
    if (before) query = query.or(olderThan("decided_at", before));
    const { data, error } = await query.order("decided_at", newest).order("id", newest).limit(size + 1);
    return error ? failed(error.code) : page(data, (r) => r.decided_at ?? "", decisionLine);
  }

  if (view === "status") {
    let query = supabase
      .from("verification_events")
      .select(
        "id, created_at, from_status, to_status, evidence_ref, notes, user_id, actor_id, member:profiles!verification_events_user_id_fkey(full_name), actor:profiles!verification_events_actor_id_fkey(full_name)",
      )
      .neq("to_status", "affiliation_pending")
      .or(STATUS_LOG_FILTER);
    if (before) query = query.or(olderThan("created_at", before));
    const { data, error } = await query.order("created_at", newest).order("id", newest).limit(size + 1);
    return error ? failed(error.code) : page(data, (r) => r.created_at, statusLine);
  }

  if (view === "suspensions") {
    let query = supabase
      .from("suspensions")
      .select(
        "id, created_at, action, reason, user_id, actor_id, member:profiles!suspensions_user_id_fkey(full_name), actor:profiles!suspensions_actor_id_fkey(full_name)",
      );
    if (before) query = query.or(olderThan("created_at", before));
    const { data, error } = await query.order("created_at", newest).order("id", newest).limit(size + 1);
    return error ? failed(error.code) : page(data, (r) => r.created_at, suspensionLine);
  }

  if (view === "sections") {
    let query = supabase
      .from("placement_events")
      .select(
        "id, created_at, cause, old_batch, new_batch, old_section, new_section, reason, user_id, actor_id, member:profiles!placement_events_user_id_fkey(full_name), actor:profiles!placement_events_actor_id_fkey(full_name)",
      );
    if (before) query = query.or(olderThan("created_at", before));
    const { data, error } = await query.order("created_at", newest).order("id", newest).limit(size + 1);
    return error ? failed(error.code) : page(data, (r) => r.created_at, sectionLine);
  }

  // actor_id is not asked for: the database gives it to nobody who is signed in.
  let query = supabase.from("event_decisions").select("id, created_at, action, reason, event_id, event:events(title)");
  if (before) query = query.or(olderThan("created_at", before));
  const { data, error } = await query.order("created_at", newest).order("id", newest).limit(size + 1);
  return error ? failed(error.code) : page(data, (r) => r.created_at, eventLine);
}
