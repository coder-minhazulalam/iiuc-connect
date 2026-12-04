export type DeleteFormState = { status: "idle" | "error"; message?: string };

const UNEXPECTED = "We could not confirm this. Reload the page to see whether your account is still there.";

/** Answers and refusals of delete_my_account in the database, as sentences. */
const TEXT = new Map([
  ["wrong_password", "That is not your password. Nothing was deleted."],
  ["too_many", "Too many wrong passwords. Wait an hour, then try again. Nothing was deleted."],
  ["suspended", "Your account is suspended, so only an admin can delete it."],
  ["last admin", "You are the only admin, and the site needs one. Nothing was deleted."],
  ["not for you", "This account no longer exists."],
]);

/** `known` is false for anything unexpected, which the caller logs. */
export function deleteMessage(answer: string | null | undefined) {
  const text = answer ? TEXT.get(answer) : undefined;
  return { known: text !== undefined, text: text ?? UNEXPECTED };
}
