import { describe, expect, it, vi } from "vitest";

import { searchDirectory } from "./directory";

const vector = Array.from({ length: 384 }, (_, i) => i / 384);
const row = { id: "a", full_name: "Rahim", total: 1 };

function stub(opts: {
  embed?: "ok" | "fail";
  hybrid?: { data: unknown; error: unknown };
  keyword?: { data: unknown; error: unknown };
}) {
  const rpc = vi.fn(async (name: string) => {
    if (name === "search_members_hybrid") return opts.hybrid ?? { data: [row], error: null };
    return opts.keyword ?? { data: [row], error: null };
  });
  const invoke = vi.fn(async () =>
    opts.embed === "fail"
      ? { data: null, error: new Error("down") }
      : { data: { embedding: vector }, error: null },
  );
  return { client: { rpc, functions: { invoke } }, rpc, invoke };
}

const args = (q: string) => ({ q, who: null, limit: 20, offset: 0 });

describe("searchDirectory", () => {
  it("lists with the keyword function and never embeds when the query is blank", async () => {
    const s = stub({});
    const out = await searchDirectory(s.client as never, args("  "));
    expect(s.invoke).not.toHaveBeenCalled();
    expect(s.rpc).toHaveBeenCalledWith("search_members", expect.objectContaining({ p_query: "  " }));
    expect(out).toEqual({ rows: [row], error: false, degraded: false });
  });

  it("uses the hybrid search with the query vector", async () => {
    const s = stub({});
    const out = await searchDirectory(s.client as never, args("lawyer a"));
    expect(s.rpc).toHaveBeenCalledWith(
      "search_members_hybrid",
      expect.objectContaining({ p_query: "lawyer a", p_embedding: `[${vector.join(",")}]` }),
    );
    expect(out).toEqual({ rows: [row], error: false, degraded: false });
  });

  it("falls back to the keyword search, marked degraded, when the embedding fails", async () => {
    const s = stub({ embed: "fail" });
    const out = await searchDirectory(s.client as never, args("lawyer b"));
    expect(s.rpc).toHaveBeenCalledTimes(1);
    expect(s.rpc).toHaveBeenCalledWith("search_members", expect.anything());
    expect(out).toEqual({ rows: [row], error: false, degraded: true });
  });

  it("falls back to the keyword search when the hybrid call errors", async () => {
    const s = stub({ hybrid: { data: null, error: { code: "x" } } });
    const out = await searchDirectory(s.client as never, args("lawyer c"));
    expect(s.rpc).toHaveBeenCalledTimes(2);
    expect(out).toEqual({ rows: [row], error: false, degraded: true });
  });

  it("passes the filters to whichever function runs", async () => {
    const filters = { batch: "45" };
    const blank = stub({});
    await searchDirectory(blank.client as never, { ...args(""), filters });
    expect(blank.rpc).toHaveBeenCalledWith("search_members", expect.objectContaining({ p_filters: filters }));
    const typed = stub({});
    await searchDirectory(typed.client as never, { ...args("lawyer d"), filters });
    expect(typed.rpc).toHaveBeenCalledWith("search_members_hybrid", expect.objectContaining({ p_filters: filters }));
    const failed = stub({ embed: "fail" });
    await searchDirectory(failed.client as never, { ...args("lawyer e"), filters });
    expect(failed.rpc).toHaveBeenCalledWith("search_members", expect.objectContaining({ p_filters: filters }));
  });

  it("reports an error when the keyword search itself fails", async () => {
    const s = stub({ keyword: { data: null, error: { code: "x" } } });
    const out = await searchDirectory(s.client as never, args(""));
    expect(out).toEqual({ rows: [], error: true, degraded: false });
  });
});
