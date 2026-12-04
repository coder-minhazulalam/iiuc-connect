import { describe, expect, it, vi } from "vitest";

import {
  CV_BUCKET,
  EVIDENCE_BUCKET,
  purgeCvs,
  purgeEvidence,
  readLimit,
  type PurgeDeps,
} from "@/supabase/functions/purge-files/purge";

function deps(overrides: Partial<PurgeDeps> = {}): PurgeDeps {
  return {
    evidenceDue: vi.fn().mockResolvedValue([]),
    cvsDue: vi.fn().mockResolvedValue([]),
    remove: vi.fn(async (_bucket: string, paths: string[]) => paths.length),
    markPurged: vi.fn(async (ids: string[]) => ids.length),
    ...overrides,
  };
}

const decided = { path: "u1/r1/a.jpg", document_id: "d1" };
const orphan = { path: "gone/r9/c.jpg", document_id: null };

describe("purgeEvidence", () => {
  it("touches nothing when nothing is due", async () => {
    const d = deps();
    expect(await purgeEvidence(d, 100)).toEqual({ due: 0, removed: 0, marked: 0 });
    expect(d.remove).not.toHaveBeenCalled();
    expect(d.markPurged).not.toHaveBeenCalled();
  });

  it("removes the files from the ID bucket, then marks the ones with a record", async () => {
    const d = deps({ evidenceDue: vi.fn().mockResolvedValue([decided, orphan]) });
    expect(await purgeEvidence(d, 20)).toEqual({ due: 2, removed: 2, marked: 1 });
    expect(d.evidenceDue).toHaveBeenCalledWith(20);
    expect(d.remove).toHaveBeenCalledWith(EVIDENCE_BUCKET, [decided.path, orphan.path]);
    expect(d.markPurged).toHaveBeenCalledWith(["d1"]);
  });

  it("still offers a document whose file was already gone, so the database can settle it", async () => {
    const d = deps({ evidenceDue: vi.fn().mockResolvedValue([decided]), remove: vi.fn().mockResolvedValue(0) });
    expect(await purgeEvidence(d, 100)).toEqual({ due: 1, removed: 0, marked: 1 });
  });

  it("marks nothing when storage fails", async () => {
    const d = deps({
      evidenceDue: vi.fn().mockResolvedValue([decided]),
      remove: vi.fn().mockRejectedValue(new Error("storage down")),
    });
    await expect(purgeEvidence(d, 100)).rejects.toThrow("storage down");
    expect(d.markPurged).not.toHaveBeenCalled();
  });
});

describe("purgeCvs", () => {
  it("touches nothing when nothing is due", async () => {
    const d = deps();
    expect(await purgeCvs(d, 100)).toEqual({ due: 0, removed: 0 });
    expect(d.remove).not.toHaveBeenCalled();
  });

  it("removes the files from the CV bucket only", async () => {
    const d = deps({ cvsDue: vi.fn().mockResolvedValue([{ path: "u1/a1.pdf" }]) });
    expect(await purgeCvs(d, 5)).toEqual({ due: 1, removed: 1 });
    expect(d.remove).toHaveBeenCalledExactlyOnceWith(CV_BUCKET, ["u1/a1.pdf"]);
  });
});

describe("readLimit", () => {
  it("takes a whole number from 1 to 100", () => {
    expect(readLimit({ limit: 1 })).toBe(1);
    expect(readLimit({ limit: 100 })).toBe(100);
  });

  it.each([null, {}, "x", { limit: 0 }, { limit: -1 }, { limit: 101 }, { limit: 1.5 }, { limit: "5" }])(
    "uses 100 for %j",
    (body) => {
      expect(readLimit(body)).toBe(100);
    },
  );
});
