import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Check, Eye, EyeOff, Loader2, LogOut, Monitor, Moon, Sun, Trash2, type LucideIcon } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

const EXPERIENCE_LEVELS = ["Student", "Entry level", "Mid level", "Senior", "Lead or manager", "Executive"];

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

/** A save result: success is announced politely, errors as alerts. */
function FormStatus({ success, error }: { success?: string | null; error?: string | null }) {
  if (error) return <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>;
  if (success) return <p role="status" className="flex items-center gap-2 text-sm text-brand"><Check className="h-4 w-4" aria-hidden="true" />{success}</p>;
  return null;
}

function PasswordInput({ id, label, value, onChange, autoComplete, hint }: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  hint?: string;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input id={id} type={shown ? "text" : "password"} value={value} onChange={(event) => onChange(event.target.value)} autoComplete={autoComplete} className="pr-12" maxLength={128} required aria-describedby={hint ? `${id}-hint` : undefined} />
        <button
          type="button"
          onClick={() => setShown((current) => !current)}
          aria-label={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={shown}
          aria-controls={id}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {shown ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
      {hint && <p id={`${id}-hint`} className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function ProfileCard() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const save = useMutation({ mutationFn: () => api.updateAccount({ name: name.trim() }), onSuccess: updateUser });
  const unchanged = name.trim() === (user?.name ?? "") || !name.trim();
  return (
    <Card>
      <CardHeader><CardTitle>Profile</CardTitle><CardDescription>Your name appears in the app. Your resumes keep their own contact details.</CardDescription></CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="settings-name">Name</Label>
              <Input id="settings-name" value={name} maxLength={120} onChange={(event) => { setName(event.target.value); save.reset(); }} autoComplete="name" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="settings-email">Email</Label>
              <Input id="settings-email" value={user?.email ?? ""} readOnly aria-describedby="settings-email-hint" className="bg-surface-muted text-muted-foreground" />
              <p id="settings-email-hint" className="text-xs text-muted-foreground">Your email can't be changed yet.</p>
            </div>
          </div>
          <FormStatus success={save.isSuccess ? "Name saved." : null} error={save.error ? errorMessage(save.error, "Could not save your name.") : null} />
          <Button type="submit" disabled={unchanged || save.isPending}>{save.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving...</> : "Save name"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

function PreferencesCard() {
  const { user, updateUser } = useAuth();
  const saved = user?.preferences;
  const [targetRole, setTargetRole] = useState(saved?.targetRole ?? "");
  const [experienceLevel, setExperienceLevel] = useState(saved?.experienceLevel ?? "");
  const [industry, setIndustry] = useState(saved?.industry ?? "");
  const save = useMutation({
    mutationFn: () => api.updateAccount({ preferences: { targetRole: targetRole.trim(), experienceLevel, industry: industry.trim() } }),
    onSuccess: updateUser
  });
  const unchanged = targetRole.trim() === (saved?.targetRole ?? "") && experienceLevel === (saved?.experienceLevel ?? "") && industry.trim() === (saved?.industry ?? "");
  const edit = (setter: (value: string) => void) => (value: string) => { setter(value); save.reset(); };
  // Keep a saved level that is not in the list (for example from an older version) selectable.
  const levels = experienceLevel && !EXPERIENCE_LEVELS.includes(experienceLevel) ? [...EXPERIENCE_LEVELS, experienceLevel] : EXPERIENCE_LEVELS;

  return (
    <Card>
      <CardHeader><CardTitle>Career preferences</CardTitle><CardDescription>The Builder's AI skill and summary suggestions use these when your resume doesn't say. They are never added to your resume on their own.</CardDescription></CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="settings-target-role">Target role</Label>
              <Input id="settings-target-role" value={targetRole} maxLength={180} placeholder="Senior Accountant" onChange={(event) => edit(setTargetRole)(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="settings-experience">Experience level</Label>
              <select id="settings-experience" className="flex h-11 w-full rounded-xl border border-input bg-field px-3 text-sm outline-none focus:ring-2 focus:ring-ring" value={experienceLevel} onChange={(event) => edit(setExperienceLevel)(event.target.value)}>
                <option value="">Not set</option>
                {levels.map((level) => <option key={level} value={level}>{level}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="settings-industry">Industry</Label>
              <Input id="settings-industry" value={industry} maxLength={160} placeholder="Banking" onChange={(event) => edit(setIndustry)(event.target.value)} />
            </div>
          </div>
          <FormStatus success={save.isSuccess ? "Preferences saved." : null} error={save.error ? errorMessage(save.error, "Could not save your preferences.") : null} />
          <Button type="submit" disabled={unchanged || save.isPending}>{save.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving...</> : "Save preferences"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

function PasswordCard() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [mismatch, setMismatch] = useState(false);
  const change = useMutation({
    mutationFn: () => api.changePassword({ currentPassword, newPassword }),
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    }
  });
  const edit = (setter: (value: string) => void) => (value: string) => { setter(value); setMismatch(false); change.reset(); };

  return (
    <Card>
      <CardHeader><CardTitle>Password</CardTitle><CardDescription>Changing your password signs you out on your other devices. You stay signed in here.</CardDescription></CardHeader>
      <CardContent>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (newPassword !== confirmPassword) { setMismatch(true); return; }
            change.mutate();
          }}
        >
          <PasswordInput id="settings-current-password" label="Current password" value={currentPassword} onChange={edit(setCurrentPassword)} autoComplete="current-password" />
          <div className="grid gap-4 sm:grid-cols-2">
            <PasswordInput id="settings-new-password" label="New password" value={newPassword} onChange={edit(setNewPassword)} autoComplete="new-password" hint="At least 8 characters." />
            <PasswordInput id="settings-confirm-password" label="Confirm new password" value={confirmPassword} onChange={edit(setConfirmPassword)} autoComplete="new-password" />
          </div>
          <FormStatus
            success={change.isSuccess ? "Password changed. Your other devices have been signed out." : null}
            error={mismatch ? "The new passwords don't match." : change.error ? errorMessage(change.error, "Could not change your password.") : null}
          />
          <Button type="submit" disabled={!currentPassword || newPassword.length < 8 || !confirmPassword || change.isPending}>
            {change.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Changing...</> : "Change password"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function DeleteAccountCard() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const remove = useMutation({
    mutationFn: () => api.deleteAccount({ password, confirmation }),
    // A full page load wipes everything held in memory for the deleted account. Navigating inside the
    // app would race the signed-in route guard, which sends a signed-out user to the sign-in page.
    onSuccess: () => window.location.replace("/?account-deleted")
  });

  return (
    <Card className="border-danger-border">
      <CardHeader>
        <CardTitle className="text-danger">Delete account</CardTitle>
        <CardDescription>Permanently deletes your account, every resume and version, uploaded files, saved jobs, and check reports. This can't be undone.</CardDescription>
      </CardHeader>
      <CardContent>
        {!open ? (
          <Button type="button" variant="outline" className="border-danger-border text-danger hover:bg-danger-soft" onClick={() => setOpen(true)}>
            <Trash2 className="h-4 w-4" /> Delete my account
          </Button>
        ) : (
          <form className="space-y-4 rounded-xl border border-danger-border bg-danger-soft/40 p-4" onSubmit={(event) => { event.preventDefault(); remove.mutate(); }}>
            <p className="flex items-start gap-2 text-sm"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />Enter your password and type DELETE to confirm.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <PasswordInput id="settings-delete-password" label="Password" value={password} onChange={(value) => { setPassword(value); remove.reset(); }} autoComplete="current-password" />
              <div className="space-y-2">
                <Label htmlFor="settings-delete-confirm">Type DELETE</Label>
                <Input id="settings-delete-confirm" value={confirmation} onChange={(event) => { setConfirmation(event.target.value); remove.reset(); }} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
              </div>
            </div>
            <FormStatus error={remove.error ? errorMessage(remove.error, "Could not delete your account.") : null} />
            <div className="flex flex-wrap gap-3">
              <Button type="submit" variant="destructive" disabled={!password || confirmation !== "DELETE" || remove.isPending}>
                {remove.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Deleting...</> : "Permanently delete my account"}
              </Button>
              <Button type="button" variant="ghost" disabled={remove.isPending} onClick={() => { setOpen(false); setPassword(""); setConfirmation(""); remove.reset(); }}>Cancel</Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

export function SettingsPage() {
  usePageTitle("Settings");
  const { logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  async function signOut() {
    queryClient.clear();
    await logout();
    navigate("/login");
  }

  return (
    <div className="max-w-3xl space-y-8">
      <div><p className="eyebrow">Workspace</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Settings</h1><p className="mt-2 text-muted-foreground">Your account, preferences, and session.</p></div>
      <AppearanceCard />
      <ProfileCard />
      <PreferencesCard />
      <PasswordCard />
      <Card>
        <CardHeader><CardTitle>Session</CardTitle><CardDescription>Sign out of dawn on this device.</CardDescription></CardHeader>
        <CardContent><Button variant="outline" onClick={() => void signOut()}><LogOut className="h-4 w-4" /> Sign out</Button></CardContent>
      </Card>
      <DeleteAccountCard />
    </div>
  );
}
