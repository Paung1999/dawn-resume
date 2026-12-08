import { useMutation } from "@tanstack/react-query";
import Constants from "expo-constants";
import { useState } from "react";
import { View } from "react-native";
import { Button } from "@/components/button";
import { SelectField } from "@/components/select-field";
import { TextField } from "@/components/text-field";
import { AppText, Card, Notice, PageHeader, Screen, Segmented } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useAuth, useUser } from "@/lib/auth";
import { confirmAction } from "@/lib/confirm";
import { dawnApi } from "@/lib/dawn-api";
import { spacing, useThemePreference, type ThemePreference } from "@/theme";

const EXPERIENCE_LEVELS = ["Student", "Entry level", "Mid level", "Senior", "Lead or manager", "Executive"];

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

export default function SettingsScreen() {
  const { signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  return (
    <Screen tab>
      <PageHeader eyebrow="Workspace" title="Settings" description="Your account, preferences, and session." />
      <AppearanceCard />
      <ProfileCard />
      <PreferencesCard />
      <PasswordCard />
      <Card>
        <AppText variant="heading" header>Session</AppText>
        <AppText variant="small">Sign out of dawn on this device.</AppText>
        <Button
          label="Sign out"
          icon="log-out"
          variant="secondary"
          loading={signingOut}
          onPress={async () => {
            setSigningOut(true);
            await signOut();
          }}
        />
      </Card>
      <DeleteAccountCard />
      <AppText variant="small" style={{ textAlign: "center" }}>dawn for {Constants.platform?.ios ? "iOS" : Constants.platform?.android ? "Android" : "web"} · version {Constants.expoConfig?.version ?? "—"}</AppText>
    </Screen>
  );
}

function AppearanceCard() {
  const { preference, setPreference, systemScheme } = useThemePreference();
  return (
    <Card>
      <AppText variant="heading" header>Appearance</AppText>
      <AppText variant="small">Choose how dawn looks. Your resume itself always previews and prints on white paper.</AppText>
      <Segmented<ThemePreference>
        label="Theme"
        value={preference}
        onChange={setPreference}
        options={[{ value: "system", label: "System" }, { value: "light", label: "Light" }, { value: "dark", label: "Dark" }]}
      />
      {preference === "system" ? <AppText variant="small">Your phone is currently using {systemScheme} mode.</AppText> : null}
    </Card>
  );
}

function ProfileCard() {
  const user = useUser();
  const { updateUser } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const save = useMutation({ mutationFn: () => dawnApi.updateAccount({ name: name.trim() }), onSuccess: updateUser });
  const unchanged = name.trim() === (user?.name ?? "") || !name.trim();

  return (
    <Card>
      <AppText variant="heading" header>Profile</AppText>
      <AppText variant="small">Your name appears in the app. Your resumes keep their own contact details.</AppText>
      <TextField label="Name" value={name} maxLength={120} autoComplete="name" onChangeText={(text) => { setName(text); save.reset(); }} />
      <TextField label="Email" value={user?.email ?? ""} editable={false} hint="Your email can't be changed yet." />
      {save.error ? <Notice tone="danger">{errorMessage(save.error, "Could not save your name.")}</Notice> : save.isSuccess ? <Notice icon="check">Name saved.</Notice> : null}
      <Button label="Save name" loading={save.isPending} disabled={unchanged} onPress={() => save.mutate()} />
    </Card>
  );
}

function PreferencesCard() {
  const user = useUser();
  const { updateUser } = useAuth();
  const saved = user?.preferences;
  const [targetRole, setTargetRole] = useState(saved?.targetRole ?? "");
  const [experienceLevel, setExperienceLevel] = useState(saved?.experienceLevel ?? "");
  const [industry, setIndustry] = useState(saved?.industry ?? "");
  const save = useMutation({
    mutationFn: () => dawnApi.updateAccount({ preferences: { targetRole: targetRole.trim(), experienceLevel, industry: industry.trim() } }),
    onSuccess: updateUser
  });
  const unchanged = targetRole.trim() === (saved?.targetRole ?? "") && experienceLevel === (saved?.experienceLevel ?? "") && industry.trim() === (saved?.industry ?? "");
  const edit = (setter: (value: string) => void) => (value: string) => { setter(value); save.reset(); };
  // Keep a saved level that is not in the list (for example from an older version) selectable.
  const levels = experienceLevel && !EXPERIENCE_LEVELS.includes(experienceLevel) ? [...EXPERIENCE_LEVELS, experienceLevel] : EXPERIENCE_LEVELS;

  return (
    <Card>
      <AppText variant="heading" header>Career preferences</AppText>
      <AppText variant="small">The Builder's AI suggestions use these when your resume doesn't say. They are never added to your resume on their own.</AppText>
      <TextField label="Target role" value={targetRole} maxLength={180} placeholder="Senior Accountant" onChangeText={edit(setTargetRole)} />
      <SelectField
        label="Experience level"
        value={experienceLevel}
        options={[{ value: "", label: "Not set" }, ...levels.map((level) => ({ value: level, label: level }))]}
        onChange={edit(setExperienceLevel)}
      />
      <TextField label="Industry" value={industry} maxLength={160} placeholder="Banking" onChangeText={edit(setIndustry)} />
      {save.error ? <Notice tone="danger">{errorMessage(save.error, "Could not save your preferences.")}</Notice> : save.isSuccess ? <Notice icon="check">Preferences saved.</Notice> : null}
      <Button label="Save preferences" loading={save.isPending} disabled={unchanged} onPress={() => save.mutate()} />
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
      <AppText variant="heading" header>Password</AppText>
      <AppText variant="small">Changing your password signs you out on your other devices. You stay signed in here.</AppText>
      <TextField label="Current password" value={currentPassword} onChangeText={edit(setCurrentPassword)} secureTextEntry revealable autoComplete="current-password" textContentType="password" maxLength={128} />
      <TextField label="New password" value={newPassword} onChangeText={edit(setNewPassword)} secureTextEntry revealable autoComplete="new-password" textContentType="newPassword" hint="At least 8 characters." maxLength={128} />
      <TextField label="Confirm new password" value={confirmPassword} onChangeText={edit(setConfirmPassword)} secureTextEntry revealable autoComplete="new-password" textContentType="newPassword" maxLength={128} />
      {mismatch ? <Notice tone="danger">The new passwords don't match.</Notice>
        : change.error ? <Notice tone="danger">{errorMessage(change.error, "Could not change your password.")}</Notice>
          : change.isSuccess ? <Notice icon="check">Password changed. Your other devices have been signed out.</Notice> : null}
      <Button
        label="Change password"
        loading={change.isPending}
        disabled={!currentPassword || newPassword.length < 8 || !confirmPassword}
        onPress={() => {
          if (newPassword !== confirmPassword) {
            setMismatch(true);
            return;
          }
          change.mutate();
        }}
      />
    </Card>
  );
}

function DeleteAccountCard() {
  const { deleteAccount } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const remove = useMutation({ mutationFn: () => deleteAccount({ password, confirmation }) });

  async function submit() {
    const confirmed = await confirmAction(
      "Delete your account?",
      "Your account, every resume and version, uploaded files, saved jobs, and check reports will be deleted. This can't be undone.",
      "Delete account"
    );
    if (confirmed) remove.mutate();
  }

  return (
    <Card tone="danger">
      <AppText variant="heading" header>Delete account</AppText>
      <AppText variant="small">Permanently deletes your account, every resume and version, uploaded files, saved jobs, and check reports. This can't be undone.</AppText>
      {!open ? (
        <Button label="Delete my account" icon="trash-2" variant="danger" onPress={() => setOpen(true)} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <AppText variant="body">Enter your password and type DELETE to confirm.</AppText>
          <TextField label="Password" value={password} onChangeText={(text) => { setPassword(text); remove.reset(); }} secureTextEntry revealable autoComplete="current-password" />
          <TextField label="Type DELETE" value={confirmation} onChangeText={(text) => { setConfirmation(text); remove.reset(); }} autoCapitalize="characters" autoCorrect={false} />
          {remove.error ? <Notice tone="danger">{errorMessage(remove.error, "Could not delete your account.")}</Notice> : null}
          <Button
            label="Permanently delete my account"
            variant="danger"
            loading={remove.isPending}
            disabled={!password || confirmation !== "DELETE"}
            onPress={() => void submit()}
          />
          <Button label="Cancel" variant="ghost" disabled={remove.isPending} onPress={() => { setOpen(false); setPassword(""); setConfirmation(""); remove.reset(); }} />
        </View>
      )}
    </Card>
  );
}
