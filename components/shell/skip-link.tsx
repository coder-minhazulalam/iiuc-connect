/** The first stop for the keyboard on every page: past the header, to the content with id "main". */
export function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-surface-2 focus:px-5 focus:py-3 focus:font-semibold focus:text-foreground focus:shadow-lift"
    >
      Skip to content
    </a>
  );
}
