import { beforeEach, describe, expect, it, vi } from "vitest";

import { healStaleEmbeddings, resetHealThrottle } from "./heal";

const config = { url: "https://example.supabase.co", key: "sb_publishable_x", token: "jwt-token" };

describe("healStaleEmbeddings", () => {
  beforeEach(() => {
    resetHealThrottle();
    vi.restoreAllMocks();
  });

  it("asks the embed function to embed stale profiles, as the signed-in member", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}"));
    await healStaleEmbeddings(config);
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://example.supabase.co/functions/v1/embed",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ mode: "stale" }),
        headers: expect.objectContaining({ Authorization: "Bearer jwt-token", apikey: "sb_publishable_x" }),
      }),
    );
  });

  it("runs at most once every ten minutes", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}"));
    await healStaleEmbeddings(config);
    await healStaleEmbeddings(config);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("never throws when the call fails", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
    await expect(healStaleEmbeddings(config)).resolves.toBeUndefined();
  });

  it("does nothing without an access token", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}"));
    await healStaleEmbeddings({ ...config, token: null });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
