import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { DawnLogo } from "@/components/dawn-logo";
import { cn } from "@/lib/utils";

/** Page width shared by the signed-out pages (landing, sign in, create account). */
export const PUBLIC_CONTAINER = "mx-auto w-full max-w-[77.5rem] px-5 sm:px-8";
export const NIGHT_FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 focus-visible:ring-offset-2 focus-visible:ring-offset-night";

/** Top bar of the signed-out pages. Always Night, because the logo's letters are white. */
export function PublicHeader({ onLanding = false, children }: { onLanding?: boolean; children: ReactNode }) {
  const logoClass = cn("shrink-0 rounded-lg", NIGHT_FOCUS);
  const logo = <DawnLogo className="block w-[7.5rem] max-[400px]:w-24" />;
  return (
    <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-night text-white">
      <div className={cn(PUBLIC_CONTAINER, "flex h-16 items-center gap-6 max-[400px]:gap-3 lg:h-20 lg:gap-10")}>
        {onLanding
          ? <a href="#top" aria-label="dawn home" className={logoClass}>{logo}</a>
          : <Link to="/" aria-label="dawn home" className={logoClass}>{logo}</Link>}
        {children}
      </div>
    </header>
  );
}
