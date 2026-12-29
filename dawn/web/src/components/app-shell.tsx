import { Suspense, useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { Check, ChevronDown, ChevronRight, FileText, LogOut, Palette, UserRound } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { themeOptions, useTheme } from "@/lib/theme";
import { buttonVariants } from "@/components/ui/button";
import { DawnLogo } from "@/components/dawn-logo";
import { LoadBoundary } from "@/components/load-boundary";
import { SignOutDialog } from "@/components/sign-out-dialog";
import { preloadSignedInPages } from "@/lib/pages";
import { cn } from "@/lib/utils";

const within = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

const mainLinks = [
  { to: "/app", label: "Overview", isActive: (pathname: string) => pathname === "/app" },
  { to: "/app/jobs", label: "Applications", isActive: (pathname: string) => within(pathname, "/app/jobs") },
  { to: "/app/check", label: "Checks", isActive: (pathname: string) => ["/app/check", "/app/checker", "/app/analyses"].some((base) => within(pathname, base)) }
];

const TAB = "flex h-11 items-center border-y-[3px] border-transparent";
const ACTIVE_TAB = "border-b-brand font-semibold text-foreground";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The first letter of the person's name, opening their account links, the theme and Sign out. */
function AccountMenu() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const name = user?.name || "Account";
  const { preference, setPreference } = useTheme();
  const [open, setOpen] = useState(false);
  const [showThemes, setShowThemes] = useState(false);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) {
      setShowThemes(false);
      return;
    }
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

  function askToSignOut() {
    // The menu closes behind the dialog, so cancelling should return focus to the button that opens it.
    buttonRef.current?.focus();
    setOpen(false);
    setConfirmingSignOut(true);
  }

  const item = cn("flex min-h-11 w-full items-center gap-3 rounded-control px-3 text-left transition-colors hover:bg-accent hover:text-accent-foreground", FOCUS);

  const icon = "h-5 w-5 shrink-0 text-muted-foreground";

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
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand font-semibold text-brand-foreground" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
        <span className="sr-only">Account menu for {name}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open && (
        <div id="account-menu" className="absolute right-0 top-full mt-2 w-64 max-w-[calc(100vw-2.5rem)] rounded-control border bg-card py-2 shadow-lg shadow-slate-900/10">
          <div className="border-b px-5 pb-3 pt-1.5">
            <p className="truncate font-semibold">{name}</p>
            <p className="truncate text-sm text-muted-foreground">{user?.email}</p>
          </div>
          <div className="p-2">
            <Link to="/app/settings" aria-current={pathname === "/app/settings" ? "page" : undefined} onClick={() => setOpen(false)} className={item}>
              <UserRound className={icon} aria-hidden="true" /> Settings
            </Link>
            <Link to="/app/examples" aria-current={pathname === "/app/examples" ? "page" : undefined} onClick={() => setOpen(false)} className={item}>
              <FileText className={icon} aria-hidden="true" /> Resume examples
            </Link>
            {/* The choices open beside the menu: to its right when the window has room there, otherwise to its left. Phones have room for neither, so they open below. */}
            <div className="relative">
              <button type="button" aria-expanded={showThemes} aria-controls="account-themes" onClick={() => setShowThemes((shown) => !shown)} className={cn(item, showThemes && "sm:bg-accent sm:text-accent-foreground")}>
                <Palette className={icon} aria-hidden="true" /> Theme
                <ChevronRight className={cn("ml-auto h-4 w-4 text-muted-foreground transition-transform sm:rotate-180 min-[1600px]:rotate-0", showThemes && "max-sm:rotate-90")} aria-hidden="true" />
              </button>
              {showThemes && (
                <div
                  id="account-themes"
                  role="group"
                  aria-label="Theme"
                  className="sm:absolute sm:right-full sm:top-[-9px] sm:mr-[9px] sm:w-44 sm:rounded-control sm:border sm:bg-card sm:p-2 sm:shadow-lg sm:shadow-slate-900/10 min-[1600px]:left-full min-[1600px]:right-auto min-[1600px]:ml-[9px] min-[1600px]:mr-0"
                >
                  {themeOptions.map(({ value, label, icon: Icon }) => (
                    <button key={value} type="button" aria-pressed={preference === value} onClick={() => setPreference(value)} className={cn(item, "max-sm:pl-11", preference === value && "font-semibold")}>
                      <Icon className={icon} aria-hidden="true" /> {label}
                      {preference === value && <Check className="ml-auto h-4 w-4 text-brand" aria-hidden="true" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="border-t px-2 pt-2">
            <button type="button" onClick={askToSignOut} className={item}>
              <LogOut className={icon} aria-hidden="true" /> Sign out
            </button>
          </div>
        </div>
      )}
      <SignOutDialog open={confirmingSignOut} onCancel={() => setConfirmingSignOut(false)} />
    </div>
  );
}

export function AppShell() {
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const previousPath = useRef(pathname);
  // The builder's steps have a top bar of their own.
  const isBuilderRoute = /^\/app\/resumes\/[^/]+\/build\//.test(pathname);

  useEffect(preloadSignedInPages, []);

  // The builder fills the page edge to edge, so there these messages need space of their own.
  const messageSpace = isBuilderRoute ? "px-5 py-12 sm:px-8" : undefined;

  // Move focus to the new page so screen reader and keyboard users start at its content, not wherever the old page left them.
  // Pages that focus a specific field after navigating (the builder's issue links) do it a frame later, so they still win.
  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className="app-shell min-h-screen bg-background">
      <a href="#main-content" className="sr-only z-50 rounded-control bg-primary text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:px-4 focus:py-2 focus:outline-none focus:ring-2 focus:ring-ring">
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
              <AccountMenu />
            </div>
          </div>
        </header>
      )}

      <main id="main-content" ref={mainRef} tabIndex={-1} className={cn("focus:outline-none", !isBuilderRoute && "mx-auto max-w-[77.5rem] px-5 pb-16 pt-8 sm:px-8 sm:pt-10")}>
        <LoadBoundary resetKey={pathname} className={messageSpace}>
          <Suspense fallback={<p role="status" className={cn("text-muted-foreground", messageSpace)}>Loading...</p>}><Outlet /></Suspense>
        </LoadBoundary>
      </main>
    </div>
  );
}
