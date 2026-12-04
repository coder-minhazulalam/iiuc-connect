import { describe, expect, it } from "vitest";

import { deleteMessage } from "@/lib/auth/delete-account";

describe("deleteMessage", () => {
  it("says what the database answered, and that nothing is gone", () => {
    for (const answer of ["wrong_password", "too_many", "last admin"]) {
      expect(deleteMessage(answer).known).toBe(true);
      expect(deleteMessage(answer).text).toContain("Nothing was deleted");
    }
  });

  it("never shows words it does not know", () => {
    for (const answer of ["connection reset", "", null, undefined]) {
      expect(deleteMessage(answer)).toEqual({ known: false, text: expect.stringContaining("Reload the page") });
    }
  });
});
