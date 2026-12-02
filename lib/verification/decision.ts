import { z } from "zod";

/** An admin's decision on a request. Approval is the trust gate, so it must be confirmed (D-052). */
export const decisionSchema = z
  .object({
    requestId: z.uuid(),
    decision: z.enum(["approve", "reject"]),
    notes: z.string().trim().max(1000, { error: "Use 1000 characters or fewer." }),
    confirmed: z.string(),
  })
  .refine((d) => d.decision === "approve" || d.notes.length > 0, {
    path: ["notes"],
    error: "Write the reason. The member will see it.",
  })
  .refine((d) => d.decision === "reject" || d.confirmed === "yes", {
    path: ["confirmed"],
    error: "Confirm the approval first.",
  });
