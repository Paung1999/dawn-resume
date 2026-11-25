import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { FilePenLine, Gauge, History, LogOut, Menu, Radar, Settings, BriefcaseBusiness, FileSearch, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { DawnLogo } from "@/components/dawn-logo";
import { cn } from "@/lib/utils";

const links = [
  { to: "/app", label: "Overview", icon: Gauge, end: true },
  { to: "/app/jobs", label: "Job descriptions", icon: BriefcaseBusiness },
  { to: "/app/check", label: "ATS Checker", icon: Radar },
  { to: "/app/checker", label: "Resume Checker", icon: FileSearch },
  { to: "/app/resumes/new", label: "Resume Builder", icon: FilePenLine },
  { to: "/app/analyses", label: "Analysis history", icon: History }
];

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <>
      {links.map((link) => {
        const Icon = link.icon;
        return (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.end}
            onClick={onNavigate}
            className={({ isActive }) => cn(
              "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition",
              isActive
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-sidebar-foreground hover:bg-card hover:text-foreground"
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {link.label}
          </NavLink>
        );
      })}
    </>
  );
}

function SettingsLink({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <NavLink
      to="/app/settings"
      onClick={onNavigate}
      className={({ isActive }) => cn(
        "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium",
        isActive ? "bg-card text-foreground shadow-sm" : "text-sidebar-foreground hover:bg-card hover:text-foreground"
      )}
    >
      <Settings className="h-4 w-4" aria-hidden="true" />
      Settings
    </NavLink>
  );
}

export function AppShell() {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const previousPath = useRef(location.pathname);
  const isBuilderRoute = location.pathname === "/app/resumes/new" || /^\/app\/resumes\/[^/]+\/build\//.test(location.pathname);

  // Move focus to the new page so screen reader and keyboard users start at its content, not wherever the old page left them.
  // Pages that focus a specific field after navigating (the builder's issue links) do it a frame later, so they still win.
  useEffect(() => {
    if (previousPath.current === location.pathname) return;
    previousPath.current = location.pathname;
    setMenuOpen(false);
    mainRef.current?.focus({ preventScroll: true });
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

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
      <div className={cn("flex min-h-screen", isBuilderRoute ? "max-w-none" : "mx-auto max-w-[1440px]")}>
        <aside className={cn("hidden w-72 shrink-0 border-r border-sidebar-border bg-sidebar p-5 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:overflow-y-auto", isBuilderRoute && "lg:hidden")}>
          <div className="flex flex-col items-start gap-2 px-3 py-4">
            <div className="rounded-2xl bg-slate-950 px-3 py-1.5 shadow-lg shadow-slate-950/15">
              <DawnLogo className="block w-40" />
            </div>
            <p className="pl-1 text-xs text-muted-foreground">resume intelligence</p>
          </div>

          <nav aria-label="Main" className="mt-8 space-y-1">
            <NavItems />
          </nav>

          <div className="mt-auto space-y-2">
            <SettingsLink />
            <div className="rounded-2xl border border-sidebar-border bg-card/70 p-3">
              <p className="truncate text-sm font-medium">{user?.name}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
              <Button className="mt-3 w-full" variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </Button>
            </div>
          </div>
        </aside>

        <main id="main-content" ref={mainRef} tabIndex={-1} className="min-w-0 flex-1 focus:outline-none">
          <header className={cn("sticky top-0 z-30 border-b border-sidebar-border bg-sidebar/95 backdrop-blur lg:hidden", isBuilderRoute && "hidden")}>
            <div className="flex items-center justify-between px-5 py-3">
              <div className="rounded-lg bg-slate-950 px-2 py-1">
                <DawnLogo className="block w-20" />
              </div>
              <Button
                ref={menuButtonRef}
                variant="ghost"
                size="icon"
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                aria-expanded={menuOpen}
                aria-controls="mobile-nav"
                onClick={() => setMenuOpen((open) => !open)}
              >
                {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
              </Button>
            </div>
            {menuOpen && (
              <nav id="mobile-nav" aria-label="Main" className="max-h-[calc(100dvh-4rem)] space-y-1 overflow-y-auto border-t border-sidebar-border px-3 pb-4 pt-3">
                <NavItems onNavigate={() => setMenuOpen(false)} />
                <div className="mt-2 space-y-1 border-t border-sidebar-border pt-2">
                  <SettingsLink onNavigate={() => setMenuOpen(false)} />
                  <div className="flex items-center justify-between gap-3 rounded-xl px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{user?.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                    </div>
                    <Button variant="outline" size="sm" className="shrink-0" onClick={handleLogout}>
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      Sign out
                    </Button>
                  </div>
                </div>
              </nav>
            )}
          </header>
          <div className={isBuilderRoute ? "p-0" : "p-5 sm:p-8 lg:p-12"}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
