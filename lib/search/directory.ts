import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database.types";

import { embedQuery } from "./embed";

type Client = SupabaseClient<Database>;
export type DirectoryRow = Database["public"]["Functions"]["search_members"]["Returns"][number];

type Args = {
  q: string;
  who: Database["public"]["Enums"]["affiliation"] | null;
  limit: number;
  offset: number;
  /** From dbFilters(); null or left out means no filters. */
  filters?: Record<string, string> | null;
};

export type DirectoryResult = {
  rows: DirectoryRow[];
  /** The keyword search failed too; the page shows its error. */
  error: boolean;
  /** A query was typed but the meaning search could not run, so only words were matched. */
  degraded: boolean;
};

/**
 * The directory's search. A blank query lists members with the keyword function. Otherwise
 * the query is embedded and the hybrid function adds members who match by meaning. If the
 * embedding or the hybrid call fails, it falls back to the keyword search (D-045).
 */
export async function searchDirectory(supabase: Client, args: Args): Promise<DirectoryResult> {
  const keyword = async (degraded: boolean): Promise<DirectoryResult> => {
    const { data, error } = await supabase.rpc("search_members", {
      p_query: args.q,
      p_who: args.who ?? undefined,
      p_limit: args.limit,
      p_offset: args.offset,
      p_filters: args.filters ?? undefined,
    });
    return error || !data
      ? { rows: [], error: true, degraded: false }
      : { rows: data, error: false, degraded };
  };

  if (!args.q.trim()) return keyword(false);

  const vector = await embedQuery(supabase, args.q);
  if (!vector) return keyword(true);

  const { data, error } = await supabase.rpc("search_members_hybrid", {
    p_query: args.q,
    p_embedding: `[${vector.join(",")}]`,
    p_who: args.who ?? undefined,
    p_limit: args.limit,
    p_offset: args.offset,
    p_filters: args.filters ?? undefined,
  });
  if (error || !data) {
    console.error("hybrid search failed:", error?.code);
    return keyword(true);
  }
  return { rows: data, error: false, degraded: false };
}
