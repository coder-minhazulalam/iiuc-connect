import type { ReactNode } from "react";

/** The same short entrance for sign-in, sign-up and password pages (D-038). */
export default function AuthTemplate({ children }: { children: ReactNode }) {
  return <div className="page-enter contents">{children}</div>;
}
