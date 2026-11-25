import { useAuth } from "@/lib/auth";
import { usePageTitle } from "@/lib/use-page-title";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function SettingsPage() {
  usePageTitle("Settings");
  const { user, logout } = useAuth();
  return (
    <div className="max-w-3xl space-y-8">
      <div><p className="eyebrow">Workspace</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Settings</h1><p className="mt-2 text-muted-foreground">A quiet place for account details and session controls.</p></div>
      <Card><CardHeader><CardTitle>Profile</CardTitle><CardDescription>Your current account information.</CardDescription></CardHeader><CardContent className="space-y-4 text-sm"><div className="rounded-xl bg-surface-muted p-4"><p className="font-medium">{user?.name}</p><p className="mt-1 text-muted-foreground">{user?.email}</p></div><Button variant="outline" onClick={() => void logout()}>Sign out</Button></CardContent></Card>
    </div>
  );
}

