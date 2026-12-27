import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { buttonVariants } from "@/components/ui/button";
import { DawnLogo } from "@/components/dawn-logo";
import { cn } from "@/lib/utils";

const checkLinks = [
  { to: "/app/check", label: "Against a job" },
  { to: "/app/checker", label: "Resume only" },
  { to: "/app/analyses", label: "History" }
];

const within = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

const mainLinks = [
  { to: "/app", label: "Overview", isActive: (pathname: string) => pathname === "/app" },
  { to: "/app/jobs", label: "Applications", isActive: (pathname: string) => within(pathname, "/app/jobs") },
  { to: "/app/check", label: "Checks", isActive: (pathname: string) => checkLinks.some((link) => within(pathname, link.to)) }
];

const TAB = "flex h-11 items-center border-y-[3px] border-transparent";
const ACTIVE_TAB = "border-b-brand font-semibold text-foreground";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The signed-in person's name, opening Settings and Sign out. */
function AccountMenu({ onSignOut }: { onSignOut: () => void }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const name = user?.name || "Account";
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const closeOutside = (event: Event) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [open]);

  const item = cn("flex min-h-11 w-full items-center rounded-control px-3 text-left transition-colors hover:bg-accent hover:text-accent-foreground", FOCUS);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls="account-menu"
        onClick={() => setOpen((shown) => !shown)}
        className={cn("flex h-11 items-center gap-1.5 rounded-control px-2 transition-colors hover:bg-accent hover:text-accent-foreground", FOCUS)}
      >
        {/* Phones and tablets have no room for the name, so they show its first letter. */}
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground lg:hidden" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
        <span className="sr-only lg:not-sr-only lg:max-w-[11rem] lg:truncate">{name}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open && (
        <div id="account-menu" className="absolute right-0 top-full mt-2 w-64 max-w-[calc(100vw-2.5rem)] rounded-control border bg-card p-2">
          <p className="truncate border-b px-3 pb-2.5 pt-1.5 text-sm text-muted-foreground">{user?.email}</p>
          <Link to="/app/settings" aria-current={pathname === "/app/settings" ? "page" : undefined} onClick={() => setOpen(false)} className={cn(item, "mt-2")}>
            Settings
          </Link>
          <button type="button" onClick={onSignOut} className={item}>
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export function AppShell() {
  const { logout } = useAuth();
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const mainRef = useRef<HTMLElement>(null);
  const previousPath = useRef(pathname);
  // The builder's steps have a top bar of their own.
  const isBuilderRoute = /^\/app\/resumes\/[^/]+\/build\//.test(pathname);
  const showCheckLinks = checkLinks.some((link) => link.to === pathname);

  // Move focus to the new page so screen reader and keyboard users start at its content, not wherever the old page left them.
  // Pages that focus a specific field after navigating (the builder's issue links) do it a frame later, so they still win.
  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  async function handleLogout() {
    queryClient.clear();
    await logout();
    navigate("/login");
  }

  return (
    <div className="app-shell min-h-screen bg-background">
      <a href="#main-content" className="sr-only z-50 rounded-lg bg-primary text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:px-4 focus:py-2 focus:outline-none focus:ring-2 focus:ring-ring">
        Skip to main content
      </a>

      {/* It scrolls away on phones, where it takes two rows. */}
      {!isBuilderRoute && (
        <header className="relative z-30 border-b bg-card dark:bg-sidebar md:sticky md:top-0">
          <div className="mx-auto flex max-w-[77.5rem] flex-wrap items-center gap-x-5 gap-y-1 px-5 py-3 sm:px-8 lg:gap-x-9">
            <Link to="/app" aria-label="dawn overview" className={cn("flex h-11 items-center rounded-control", FOCUS)}>
              <DawnLogo themed className="block w-24 lg:w-[7.25rem]" />
            </Link>
            <nav aria-label="Main" className="order-3 flex basis-full gap-7 md:order-none md:mr-auto md:basis-auto md:gap-5 lg:gap-7">
              {mainLinks.map((link) => {
                const active = link.isActive(pathname);
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      TAB,
                      FOCUS,
                      active
                        ? ACTIVE_TAB
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
            <div className="ml-auto flex items-center gap-1 sm:gap-3">
              <Link to="/app/resumes/new" className={cn(buttonVariants({ variant: "outline" }), "whitespace-nowrap text-base")}>
                New resume
              </Link>
              <AccountMenu onSignOut={handleLogout} />
            </div>
          </div>
        </header>
      )}

      <main id="main-content" ref={mainRef} tabIndex={-1} className={cn("focus:outline-none", !isBuilderRoute && "mx-auto max-w-[77.5rem] px-5 pb-16 pt-8 sm:px-8 sm:pt-10")}>
        {showCheckLinks && (
          <nav aria-label="Checks" className="mb-8 flex flex-wrap gap-x-7 border-b">
            {checkLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                aria-current={link.to === pathname ? "page" : undefined}
                className={cn(TAB, FOCUS, link.to === pathname ? ACTIVE_TAB : "text-muted-foreground hover:text-foreground")}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        )}
        <Outlet />
      </main>
    </div>
  );
}
