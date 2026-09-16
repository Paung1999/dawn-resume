import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { FileText, Gauge, History, LogOut, Radar, Settings, Sparkles, BriefcaseBusiness, FileSearch } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const links = [
  { to: "/app", label: "Overview", icon: Gauge, end: true },
  { to: "/app/resumes", label: "Resumes", icon: FileText },
  { to: "/app/jobs", label: "Job descriptions", icon: BriefcaseBusiness },
  { to: "/app/check", label: "ATS Checker", icon: Radar },
  { to: "/app/checker", label: "Resume Checker", icon: FileSearch },
  { to: "/app/analyses", label: "Analysis history", icon: History }
];

export function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <div className="app-shell min-h-screen bg-background">
      <div className="mx-auto flex min-h-screen max-w-[1440px]">
        <aside className="hidden w-72 shrink-0 border-r border-border/70 bg-white/70 p-5 backdrop-blur lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:overflow-y-auto">
          <div className="flex items-center gap-3 px-3 py-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-950 text-white shadow-lg shadow-slate-950/15">
              <Sparkles className="h-5 w-5 text-teal-300" />
            </div>
            <div>
              <p className="text-lg font-semibold tracking-tight">dawn</p>
              <p className="text-xs text-muted-foreground">resume intelligence</p>
            </div>
          </div>

          <nav className="mt-8 space-y-1">
            {links.map((link) => {
              const Icon = link.icon;
              return (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) => cn(
                    "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition",
                    isActive
                      ? "bg-slate-950 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {link.label}
                </NavLink>
              );
            })}
          </nav>

          <div className="mt-auto space-y-2">
            <NavLink
              to="/app/settings"
              className={({ isActive }) => cn(
                "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium",
                isActive ? "bg-slate-100 text-slate-950" : "text-slate-600 hover:bg-slate-100"
              )}
            >
              <Settings className="h-4 w-4" />
              Settings
            </NavLink>
            <div className="rounded-2xl bg-slate-100 p-3">
              <p className="truncate text-sm font-medium">{user?.name}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
              <Button className="mt-3 w-full" variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut className="h-4 w-4" />
                Sign out
              </Button>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <header className="flex items-center justify-between border-b border-border/70 bg-white/65 px-5 py-4 backdrop-blur lg:hidden">
            <div className="flex items-center gap-2 font-semibold">
              <Sparkles className="h-5 w-5 text-teal-600" />
              dawn
            </div>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
            </Button>
          </header>
          <div className="p-5 sm:p-8 lg:p-12">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
