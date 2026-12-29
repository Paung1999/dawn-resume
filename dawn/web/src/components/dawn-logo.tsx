import logoOnDark from "@/assets/dawn-logo-on-dark.webp";
import logoOnLight from "@/assets/dawn-logo-on-light.webp";
import { cn } from "@/lib/utils";

type DawnLogoProps = {
  className?: string;
  /** For places that follow the theme: navy letters on light, white letters on dark. Otherwise the background must be dark. */
  themed?: boolean;
};

// Small copies of the logos in public/, made by docs/brand/render-web-logos.cjs.
const ON_DARK = { src: logoOnDark, width: 360, height: 90, alt: "dawn" };
const ON_LIGHT = { src: logoOnLight, width: 360, height: 80, alt: "dawn" };

export function DawnLogo({ className, themed = false }: DawnLogoProps) {
  if (!themed) return <img {...ON_DARK} className={className} />;
  return (
    // Lazy, so the browser only downloads the one that is shown.
    <>
      <img {...ON_LIGHT} loading="lazy" className={cn(className, "dark:hidden")} />
      <img {...ON_DARK} loading="lazy" className={cn(className, "hidden dark:block")} />
    </>
  );
}
