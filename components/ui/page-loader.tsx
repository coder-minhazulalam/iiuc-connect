import { BrandLogo } from "@/components/ui/brand-logo";

/** Centered upright IIUC Connect logo with an animated loading ring shown during route transitions. */
export function PageLoader() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/70 backdrop-blur-sm"
    >
      <div className="relative flex size-32 items-center justify-center">
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-spin rounded-full border-2 border-accent/20 border-t-accent [animation-duration:2.4s]"
        />
        <div
          aria-hidden="true"
          className="absolute size-24 animate-pulse rounded-full bg-accent/20 blur-xl [animation-duration:2.6s]"
        />
        <BrandLogo iconOnly className="relative h-16 w-auto animate-pulse [animation-duration:2.6s]" />
      </div>
    </div>
  );
}
