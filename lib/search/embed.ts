const DIMENSIONS = 384;
const CACHE_MS = 10 * 60_000;
const CACHE_MAX = 200;
/** A cold function takes about 3 s, a warm one about 1 s (measured 2 Dec). */
const DEFAULT_TIMEOUT_MS = 2500;

const cache = new Map<string, { vector: number[]; at: number }>();

type Functions = {
  functions: {
    invoke: (
      name: string,
      options: { body: Record<string, unknown> },
    ) => Promise<{ data: unknown; error: unknown }>;
  };
};

export function cleanQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toLowerCase().slice(0, 200);
}

/**
 * Turns a search query into a vector with the `embed` Edge Function (gte-small, run inside
 * Supabase, D-045). Returns null on any failure or timeout, so the caller can fall back to
 * the keyword search.
 */
export async function embedQuery(
  supabase: Functions,
  query: string,
  options: { timeoutMs?: number } = {},
): Promise<number[] | null> {
  const text = cleanQuery(query);
  if (!text) return null;
  const hit = cache.get(text);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.vector;

  const call = supabase.functions
    .invoke("embed", { body: { mode: "query", text } })
    .then((reply) => {
      const v = (reply.data as { embedding?: unknown } | null)?.embedding;
      const ok =
        !reply.error &&
        Array.isArray(v) &&
        v.length === DIMENSIONS &&
        v.every((n) => typeof n === "number");
      return ok ? (v as number[]) : null;
    })
    .catch(() => null);

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  });
  const vector = await Promise.race([call, timeout]);
  clearTimeout(timer);
  if (!vector) return null;

  if (cache.size >= CACHE_MAX) cache.clear();
  cache.set(text, { vector, at: Date.now() });
  return vector;
}
