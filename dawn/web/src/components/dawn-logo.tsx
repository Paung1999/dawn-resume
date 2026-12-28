import { cn } from "@/lib/utils";

type DawnLogoProps = {
  className?: string;
  /** For places that follow the theme: navy letters on light, white letters on dark. Otherwise the background must be dark. */
  themed?: boolean;
};

export function DawnLogo({ className, themed = false }: DawnLogoProps) {
  if (!themed) return <img src="/dawn-logo-transparent.png" alt="dawn" className={className} />;
  return (
    <>
      <img src="/dawn-logo-light.png" alt="dawn" className={cn(className, "dark:hidden")} />
      <img src="/dawn-logo-transparent.png" alt="dawn" className={cn(className, "hidden dark:block")} />
    </>
  );
}
