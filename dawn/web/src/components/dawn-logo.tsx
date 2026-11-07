type DawnLogoProps = {
  className?: string;
};

export function DawnLogo({ className }: DawnLogoProps) {
  return <img src="/dawn-logo-transparent.png" alt="dawn" className={className} />;
}
