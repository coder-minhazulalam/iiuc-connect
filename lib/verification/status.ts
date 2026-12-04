import type { Enums } from "@/types/database.types";

export type VerificationStatus = Enums<"verification_status">;

/** The statuses that mean an admin has confirmed the member's affiliation. */
export const VERIFIED_STATUSES = [
  "verified_student",
  "verified_alumni",
  "trusted_member",
] as const satisfies readonly VerificationStatus[];

export const isVerified = (status: VerificationStatus) =>
  (VERIFIED_STATUSES as readonly VerificationStatus[]).includes(status);

/** The path every member walks, in order. */
export const VERIFICATION_STEPS = [
  "Account created",
  "Email confirmed",
  "IIUC affiliation verified",
] as const;

type StatusCopy = {
  /** Shown as the page heading. */
  headline: string;
  /** Shown beside the step the member is on now. */
  detail: string;
  /** How many of VERIFICATION_STEPS are complete. */
  stepsDone: number;
  /** What the member can do next, when there is something to do. */
  action?: { href: string; label: string };
};

/**
 * Wording for each verification status. Typed as a full Record so adding a
 * status to the database enum fails the type check until it has wording here.
 */
export const VERIFICATION_COPY: Record<VerificationStatus, StatusCopy> = {
  unverified: {
    headline: "Confirm your email to continue",
    detail: "Open the link we emailed you when you signed up.",
    stepsDone: 1,
  },
  email_verified: {
    headline: "Your email is confirmed",
    detail:
      "Next we check that you are an IIUC student or graduate. Send your details and a photo or scan of your student ID card, certificate or transcript.",
    stepsDone: 2,
    action: { href: "/verify", label: "Verify my IIUC affiliation" },
  },
  affiliation_pending: {
    headline: "Your affiliation is being reviewed",
    detail: "An admin is checking the details you submitted.",
    stepsDone: 2,
    action: { href: "/verify", label: "View my request" },
  },
  verified_student: {
    headline: "You are a verified IIUC student",
    detail: "",
    stepsDone: 3,
  },
  verified_alumni: {
    headline: "You are a verified IIUC graduate",
    detail: "",
    stepsDone: 3,
  },
  trusted_member: {
    headline: "You are a verified, trusted member",
    detail: "",
    stepsDone: 3,
  },
  // Never drawn: every page sends a suspended member to /verify, which says why.
  suspended: {
    headline: "Your account is suspended",
    detail: "",
    stepsDone: 2,
    action: { href: "/verify", label: "Read why" },
  },
};
