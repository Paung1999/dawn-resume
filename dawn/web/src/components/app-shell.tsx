import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, LogOut, Plus, Settings } from "lucide-react";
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

  const item = cn("flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition hover:bg-accent hover:text-accent-foreground", FOCUS);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls="account-menu"
        onClick={() => setOpen((shown) => !shown)}
        className={cn("flex h-11 items-center gap-1.5 rounded-lg px-2 text-[0.9375rem] font-medium transition hover:bg-accent hover:text-accent-foreground", FOCUS)}
      >
        {/* Phones and tablets have no room for the name, so they show its first letter. */}
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground lg:hidden" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
        <span className="sr-only lg:not-sr-only lg:max-w-[11rem] lg:truncate">{name}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open && (
        <div id="account-menu" className="glass-strong absolute right-0 top-full mt-2 w-64 max-w-[calc(100vw-2.5rem)] rounded-2xl border p-2">
          <p className="truncate border-b px-3 pb-2.5 pt-1.5 text-xs text-muted-foreground">{user?.email}</p>
          <Link to="/app/settings" aria-current={pathname === "/app/settings" ? "page" : undefined} onClick={() => setOpen(false)} className={cn(item, "mt-2")}>
            <Settings className="h-4 w-4" aria-hidden="true" /> Settings
          </Link>
          <button type="button" onClick={onSignOut} className={item}>
            <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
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

      {/* Light mode floats the header as a bar of glass; dark mode runs it edge to edge. It scrolls away on phones, where it takes two rows. */}
      {!isBuilderRoute && (
        <div className="relative z-30 mx-auto max-w-[77.5rem] px-5 pt-3 dark:max-w-none dark:px-0 dark:pt-0 sm:px-8 md:sticky md:top-0 dark:sm:px-0">
          <header className="relative">
            {/* The glass is a layer behind the content, not a parent of it: the account menu can only blur the page if no parent blurs too. */}
            <div aria-hidden="true" className="glass absolute inset-0 rounded-2xl border dark:rounded-none dark:border-x-0 dark:border-t-0 dark:bg-sidebar" />
            <div className="relative mx-auto flex max-w-[77.5rem] flex-wrap items-center gap-x-3 px-3 py-2 dark:px-5 sm:px-4 sm:py-2.5 dark:sm:px-8 lg:gap-x-9">
              {/* The logo's letters are white, so it always sits on a dark plate. */}
              <Link to="/app" aria-label="dawn overview" className={cn("rounded-xl bg-slate-950 px-2.5 py-1.5 dark:bg-transparent dark:px-0", FOCUS)}>
                <DawnLogo className="block w-20 sm:w-24 lg:w-28" />
              </Link>
              <nav aria-label="Main" className="order-3 -mx-1 flex basis-full gap-1 md:order-none md:mx-0 md:mr-auto md:basis-auto">
                {mainLinks.map((link) => {
                  const active = link.isActive(pathname);
                  return (
                    <Link
                      key={link.to}
                      to={link.to}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex h-11 items-center rounded-lg px-3 text-[0.9375rem] transition",
                        FOCUS,
                        active
                          ? "font-semibold text-foreground after:absolute after:inset-x-3 after:bottom-1 after:h-[3px] after:rounded-full after:bg-brand"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {link.label}
                    </Link>
                  );
                })}
              </nav>
              <div className="ml-auto flex items-center gap-1 sm:gap-3">
                <Link to="/app/resumes/new" className={cn(buttonVariants({ variant: "outline" }), "h-11 whitespace-nowrap px-3 font-semibold sm:px-4")}>
                  <Plus className="hidden h-4 w-4 sm:block" aria-hidden="true" /> New resume
                </Link>
                <AccountMenu onSignOut={handleLogout} />
              </div>
            </div>
          </header>
        </div>
      )}

      <main id="main-content" ref={mainRef} tabIndex={-1} className={cn("focus:outline-none", !isBuilderRoute && "mx-auto max-w-[77.5rem] px-5 pb-16 pt-8 sm:px-8 sm:pt-10")}>
        {showCheckLinks && (
          <nav aria-label="Checks" className="mb-6 flex flex-wrap gap-2">
            {checkLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                aria-current={link.to === pathname ? "page" : undefined}
                className={cn("flex h-11 items-center rounded-full border px-4 text-sm font-medium transition", FOCUS, link.to === pathname ? "border-brand-border bg-accent text-accent-foreground" : "glass-control text-muted-foreground hover:text-foreground")}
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
