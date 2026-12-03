/** Shared by the admin directory forms and the server actions behind them. */
export type DirectoryFormState = {
  status: "idle" | "done" | "error";
  message?: string;
  /** Faults in an uploaded file, each naming its line. */
  faults?: string[];
};
