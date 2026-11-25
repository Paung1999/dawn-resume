import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useTheme, type ThemePreference } from "@/lib/theme";
import { usePageTitle } from "@/lib/use-page-title";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const themeOptions: Array<{ value: ThemePreference; label: string; description: string; icon: LucideIcon }> = [
  { value: "system", label: "System", description: "Match your device", icon: Monitor },
  { value: "light", label: "Light", description: "Always light", icon: Sun },
  { value: "dark", label: "Dark", description: "Always dark", icon: Moon }
];

function AppearanceCard() {
  const { preference, resolved, setPreference } = useTheme();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Appearance</CardTitle>
        <CardDescription>Choose how dawn looks. Your resume itself always previews and prints on white paper.</CardDescription>
      </CardHeader>
      <CardContent>
        <fieldset>
          <legend className="sr-only">Theme</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {themeOptions.map((option) => {
              const Icon = option.icon;
              const checked = preference === option.value;
              return (
                <label
                  key={option.value}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                    checked ? "border-ring bg-accent text-accent-foreground" : "border-border bg-field hover:border-muted-foreground"
                  )}
                >
                  <input type="radio" name="theme" value={option.value} checked={checked} onChange={() => setPreference(option.value)} className="sr-only" />
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>
                    <span className="block text-sm font-medium">{option.label}</span>
                    <span className={cn("block text-xs", checked ? "text-accent-foreground/80" : "text-muted-foreground")}>{option.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
        {preference === "system" && <p className="mt-3 text-xs text-muted-foreground" aria-live="polite">Your device is currently using {resolved} mode.</p>}
      </CardContent>
    </Card>
  );
}

export function SettingsPage() {
  usePageTitle("Settings");
  const { user, logout } = useAuth();
  return (
    <div className="max-w-3xl space-y-8">
      <div><p className="eyebrow">Workspace</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Settings</h1><p className="mt-2 text-muted-foreground">A quiet place for account details and session controls.</p></div>
      <AppearanceCard />
      <Card><CardHeader><CardTitle>Profile</CardTitle><CardDescription>Your current account information.</CardDescription></CardHeader><CardContent className="space-y-4 text-sm"><div className="rounded-xl bg-surface-muted p-4"><p className="font-medium">{user?.name}</p><p className="mt-1 text-muted-foreground">{user?.email}</p></div><Button variant="outline" onClick={() => void logout()}>Sign out</Button></CardContent></Card>
    </div>
  );
}
