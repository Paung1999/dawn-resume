import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Check, Eye, EyeOff } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { forgetAllDrafts } from "@/lib/drafts";
import { describeField, FormError } from "@/components/form-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SELECT } from "@/components/builder-stage-layout";
import { PAGE_TITLE } from "@/components/page-layout";
import { SignOutDialog } from "@/components/sign-out-dialog";
import { themeOptions, useTheme } from "@/lib/theme";
import { usePageTitle } from "@/lib/use-page-title";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const EXPERIENCE_LEVELS = ["Student", "Entry level", "Mid level", "Senior", "Lead or manager", "Executive"];
const DANGER = "border-danger-border text-danger hover:bg-danger-soft hover:text-danger";

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

/** One setting: what it is on the left, and its control on the right. */
function Row({ title, description, control, children }: { title: string; description: ReactNode; control?: ReactNode; children?: ReactNode }) {
  return (
    <section aria-label={title} className="border-b py-5 last:border-b-0">
      <div className="flex flex-col items-start gap-x-8 gap-y-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 max-w-[60ch]">
          <h2 className="text-lg font-semibold leading-snug">{title}</h2>
          <div className="mt-0.5 break-words text-muted-foreground">{description}</div>
        </div>
        {control && <div className="shrink-0">{control}</div>}
      </div>
      {children}
    </section>
  );
}

/** A setting with a form that opens under it. The form starts fresh each time, and closes once it is saved. */
function FormRow({ title, description, action, danger = false, form }: {
  title: string;
  description: ReactNode;
  action: string;
  danger?: boolean;
  /** Call `done` with what to say when it is saved. */
  form: (done: (message: string) => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState("");
  const buttonRef = useRef<HTMLButtonElement>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (open) formRef.current?.querySelector<HTMLElement>("input, select")?.focus();
    else if (wasOpen.current) buttonRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  return (
    <Row
      title={title}
      description={description}
      control={<Button ref={buttonRef} type="button" variant="outline" className={cn("text-base", danger && !open && DANGER)} aria-expanded={open} onClick={() => { setSaved(""); setOpen(!open); }}>{open ? "Cancel" : action}</Button>}
    >
      <p role="status" className={saved ? "mt-2 flex items-center gap-2 text-brand" : "sr-only"}>{saved && <><Check className="h-4 w-4" aria-hidden="true" />{saved}</>}</p>
      {open && <div ref={formRef} className="mt-5 max-w-[40rem]">{form((message) => { setSaved(message); setOpen(false); })}</div>}
    </Row>
  );
}

/** Whether the server turned something down for this reason. */
const failedWith = (error: unknown, code: string) => error instanceof ApiError && error.code === code;

const submit = (action: () => void) => (event: FormEvent) => { event.preventDefault(); action(); };

function PasswordInput({ id, label, value, onChange, autoComplete, hint, error }: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  hint?: string;
  /** The id of the form's error, while it is about this field. */
  error?: string | false;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input id={id} type={shown ? "text" : "password"} value={value} onChange={(event) => onChange(event.target.value)} autoComplete={autoComplete} className="pr-12" maxLength={128} required {...describeField({ error, hint: hint && `${id}-hint` })} />
        <button
          type="button"
          onClick={() => setShown((current) => !current)}
          aria-label={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={shown}
          aria-controls={id}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-control text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {shown ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
      {hint && <p id={`${id}-hint`} className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}

function NameForm({ onDone }: { onDone: (message: string) => void }) {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const save = useMutation({ mutationFn: () => api.updateAccount({ name: name.trim() }), onSuccess: (account) => { updateUser(account); onDone("Name saved."); } });
  const unchanged = name.trim() === (user?.name ?? "") || !name.trim();
  return (
    <form className="space-y-4" onSubmit={submit(() => save.mutate())}>
      <div className="space-y-2">
        <Label htmlFor="settings-name">Name</Label>
        <Input id="settings-name" value={name} maxLength={120} onChange={(event) => { setName(event.target.value); save.reset(); }} autoComplete="name" required {...describeField({ error: failedWith(save.error, "VALIDATION_ERROR") && "settings-name-error" })} />
      </div>
      <FormError id="settings-name-error">{save.error && (failedWith(save.error, "VALIDATION_ERROR") ? "Enter a name of 120 characters or fewer." : errorMessage(save.error, "Could not save your name."))}</FormError>
      <Button type="submit" className="text-base" disabled={unchanged || save.isPending}>{save.isPending ? "Saving..." : "Save name"}</Button>
    </form>
  );
}

function PreferencesForm({ onDone }: { onDone: (message: string) => void }) {
  const { user, updateUser } = useAuth();
  const saved = user?.preferences;
  const [targetRole, setTargetRole] = useState(saved?.targetRole ?? "");
  const [experienceLevel, setExperienceLevel] = useState(saved?.experienceLevel ?? "");
  const [industry, setIndustry] = useState(saved?.industry ?? "");
  const save = useMutation({
    mutationFn: () => api.updateAccount({ preferences: { targetRole: targetRole.trim(), experienceLevel, industry: industry.trim() } }),
    onSuccess: (account) => { updateUser(account); onDone("Preferences saved."); }
  });
  const unchanged = targetRole.trim() === (saved?.targetRole ?? "") && experienceLevel === (saved?.experienceLevel ?? "") && industry.trim() === (saved?.industry ?? "");
  const edit = (setter: (value: string) => void) => (value: string) => { setter(value); save.reset(); };
  // Keep a saved level that is not in the list (for example from an older version) selectable.
  const levels = experienceLevel && !EXPERIENCE_LEVELS.includes(experienceLevel) ? [...EXPERIENCE_LEVELS, experienceLevel] : EXPERIENCE_LEVELS;

  return (
    <form className="space-y-4" onSubmit={submit(() => save.mutate())}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="settings-target-role">Target role</Label>
          <Input id="settings-target-role" value={targetRole} maxLength={180} placeholder="Senior Accountant" onChange={(event) => edit(setTargetRole)(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="settings-experience">Experience level</Label>
          <select id="settings-experience" className={SELECT} value={experienceLevel} onChange={(event) => edit(setExperienceLevel)(event.target.value)}>
            <option value="">Not set</option>
            {levels.map((level) => <option key={level} value={level}>{level}</option>)}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="settings-industry">Industry</Label>
          <Input id="settings-industry" value={industry} maxLength={160} placeholder="Banking" onChange={(event) => edit(setIndustry)(event.target.value)} />
        </div>
      </div>
      <FormError>{save.error && errorMessage(save.error, "Could not save your preferences.")}</FormError>
      <Button type="submit" className="text-base" disabled={unchanged || save.isPending}>{save.isPending ? "Saving..." : "Save preferences"}</Button>
    </form>
  );
}

function PasswordForm({ onDone }: { onDone: (message: string) => void }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [mismatch, setMismatch] = useState(false);
  const change = useMutation({
    mutationFn: () => api.changePassword({ currentPassword, newPassword }),
    onSuccess: () => onDone("Password changed. Your other devices have been signed out.")
  });
  const edit = (setter: (value: string) => void) => (value: string) => { setter(value); setMismatch(false); change.reset(); };
  const errorId = "settings-password-error";

  return (
    <form className="space-y-4" onSubmit={submit(() => { if (newPassword !== confirmPassword) setMismatch(true); else change.mutate(); })}>
      <PasswordInput id="settings-current-password" label="Current password" value={currentPassword} onChange={edit(setCurrentPassword)} autoComplete="current-password" error={failedWith(change.error, "CURRENT_PASSWORD_INCORRECT") && errorId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <PasswordInput id="settings-new-password" label="New password" value={newPassword} onChange={edit(setNewPassword)} autoComplete="new-password" hint="At least 8 characters." error={failedWith(change.error, "PASSWORD_UNCHANGED") && errorId} />
        <PasswordInput id="settings-confirm-password" label="Confirm new password" value={confirmPassword} onChange={edit(setConfirmPassword)} autoComplete="new-password" error={mismatch && errorId} />
      </div>
      <FormError id={errorId}>{mismatch ? "The new passwords don't match." : change.error && errorMessage(change.error, "Could not change your password.")}</FormError>
      <Button type="submit" className="text-base" disabled={!currentPassword || newPassword.length < 8 || !confirmPassword || change.isPending}>{change.isPending ? "Saving..." : "Save new password"}</Button>
    </form>
  );
}

function DeleteAccountForm() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const remove = useMutation({
    mutationFn: () => api.deleteAccount({ password, confirmation }),
    // A full page load wipes everything held in memory for the deleted account. Navigating inside the
    // app would race the signed-in route guard, which sends a signed-out user to the sign-in page.
    onSuccess: () => {
      forgetAllDrafts();
      window.location.replace("/?account-deleted");
    }
  });

  return (
    <form className="space-y-4" onSubmit={submit(() => remove.mutate())}>
      <p>Enter your password and type DELETE to confirm.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <PasswordInput id="settings-delete-password" label="Password" value={password} onChange={(value) => { setPassword(value); remove.reset(); }} autoComplete="current-password" error={failedWith(remove.error, "PASSWORD_INCORRECT") && "settings-delete-error"} />
        <div className="space-y-2">
          <Label htmlFor="settings-delete-confirm">Type DELETE</Label>
          <Input id="settings-delete-confirm" value={confirmation} onChange={(event) => { setConfirmation(event.target.value); remove.reset(); }} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
        </div>
      </div>
      <FormError id="settings-delete-error">{remove.error && errorMessage(remove.error, "Could not delete your account.")}</FormError>
      <Button type="submit" variant="destructive" className="text-base" disabled={!password || confirmation !== "DELETE" || remove.isPending}>{remove.isPending ? "Deleting..." : "Permanently delete my account"}</Button>
    </form>
  );
}

function ThemeRow() {
  const { preference, resolved, setPreference } = useTheme();
  return (
    <Row
      title="Theme"
      description={<>How dawn looks. Resumes always stay on white paper.{preference === "system" && <span className="block" aria-live="polite">Your device is using {resolved} mode.</span>}</>}
      control={
        <fieldset className="flex overflow-hidden rounded-control border border-foreground">
          <legend className="sr-only">Theme</legend>
          {themeOptions.map(({ value, label, icon: Icon }) => (
            <label key={value} className={cn("flex min-h-11 cursor-pointer items-center gap-2 px-3.5 font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-ring", preference === value ? "bg-foreground text-background" : "bg-field hover:bg-accent")}>
              <input type="radio" name="theme" value={value} checked={preference === value} onChange={() => setPreference(value)} className="sr-only" />
              <Icon className="h-4 w-4" aria-hidden="true" />{label}
            </label>
          ))}
        </fieldset>
      }
    />
  );
}

export function SettingsPage() {
  usePageTitle("Settings");
  const { user } = useAuth();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const preferences = [user?.preferences?.targetRole, user?.preferences?.experienceLevel, user?.preferences?.industry].filter(Boolean).join(" · ");

  return (
    <div>
      <h1 className={PAGE_TITLE}>Settings</h1>
      <p className="mt-2 text-lg text-muted-foreground">Change your details, password and theme, or delete your account.</p>
      <div className="mt-8 rounded-panel border bg-card px-5 sm:px-8">
        <FormRow title="Name" description={<><strong className="font-semibold text-foreground">{user?.name || "Not set"}</strong>. It appears in the app. Your resumes keep their own contact details.</>} action="Change name" form={(done) => <NameForm onDone={done} />} />
        <Row title="Email" description={<><strong className="font-semibold text-foreground">{user?.email}</strong>. It can't be changed yet.</>} />
        <ThemeRow />
        <FormRow title="Career preferences" description={<>{preferences && <strong className="block font-semibold text-foreground">{preferences}</strong>}AI suggestions use these when your resume doesn't say. They are never added to it on their own.</>} action="Edit preferences" form={(done) => <PreferencesForm onDone={done} />} />
        <FormRow title="Password" description="Changing it signs you out on your other devices. You stay signed in here." action="Change password" form={(done) => <PasswordForm onDone={done} />} />
        <Row title="Sign out" description="Sign out of dawn on this device." control={<Button type="button" variant="outline" className="text-base" onClick={() => setConfirmingSignOut(true)}>Sign out</Button>} />
        <FormRow danger title="Delete account" description="Permanently deletes your account, resumes, uploaded files, saved jobs and reports. This can't be undone." action="Delete account" form={() => <DeleteAccountForm />} />
      </div>
      <SignOutDialog open={confirmingSignOut} onCancel={() => setConfirmingSignOut(false)} />
    </div>
  );
}
