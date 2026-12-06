import Image from "next/image";
import Link from "next/link";

const links = [
  { href: "/about", label: "About" },
  { href: "/help", label: "Help and questions" },
  { href: "/rules", label: "Rules" },
  { href: "/privacy", label: "Privacy" },
  { href: "/sign-in", label: "Sign in" },
] as const;

/** Footer of the public pages. Says only what is true. */
export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div className="flex items-start gap-3">
          <Image src="/brand/iiuc-crest.webp" alt="" width={32} height={34} className="h-8 w-auto" />
          <div>
            <p className="font-extrabold tracking-tight">IIUC Connect</p>
            <p className="mt-1 max-w-md text-sm text-muted">
              A CSE undergraduate thesis project for International Islamic University Chittagong. Free to use.
            </p>
          </div>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6 gap-y-1 sm:justify-end">
            {links.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex min-h-11 min-w-11 items-center text-sm font-semibold text-foreground no-underline hover:underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
