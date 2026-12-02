import { describe, expect, it, vi } from "vitest";

import { cleanQuery, embedQuery } from "./embed";

const vector = (n = 384) => Array.from({ length: n }, (_, i) => i / n);
const client = (invoke: () => Promise<{ data: unknown; error: unknown }>) => ({
  functions: { invoke: vi.fn(invoke) },
});

describe("cleanQuery", () => {
  it("trims, collapses spaces and lowercases", () => {
    expect(cleanQuery("  ML   Engineer ")).toBe("ml engineer");
  });

  it("cuts a long query to 200 characters", () => {
    expect(cleanQuery("a".repeat(300))).toHaveLength(200);
  });
});

describe("embedQuery", () => {
  it("returns the vector from the function", async () => {
    const supabase = client(async () => ({ data: { embedding: vector() }, error: null }));
    expect(await embedQuery(supabase, "lawyer one")).toHaveLength(384);
    expect(supabase.functions.invoke).toHaveBeenCalledWith("embed", {
      body: { mode: "query", text: "lawyer one" },
    });
  });

  it("returns null for a blank query without calling the function", async () => {
    const supabase = client(async () => ({ data: { embedding: vector() }, error: null }));
    expect(await embedQuery(supabase, "   ")).toBeNull();
    expect(supabase.functions.invoke).not.toHaveBeenCalled();
  });

  it("returns null when the function reports an error", async () => {
    const supabase = client(async () => ({ data: null, error: new Error("boom") }));
    expect(await embedQuery(supabase, "lawyer two")).toBeNull();
  });

  it("returns null when the call rejects", async () => {
    const supabase = client(() => Promise.reject(new Error("network")));
    expect(await embedQuery(supabase, "lawyer three")).toBeNull();
  });

  it("returns null when the call takes longer than the timeout", async () => {
    const supabase = client(() => new Promise(() => undefined));
    expect(await embedQuery(supabase, "lawyer four", { timeoutMs: 20 })).toBeNull();
  });

  it("returns null when the vector has the wrong length", async () => {
    const supabase = client(async () => ({ data: { embedding: vector(383) }, error: null }));
    expect(await embedQuery(supabase, "lawyer five")).toBeNull();
  });

  it("answers a repeated query from the cache", async () => {
    const supabase = client(async () => ({ data: { embedding: vector() }, error: null }));
    await embedQuery(supabase, "Doctor Six");
    await embedQuery(supabase, "doctor   six");
    expect(supabase.functions.invoke).toHaveBeenCalledTimes(1);
  });
});
