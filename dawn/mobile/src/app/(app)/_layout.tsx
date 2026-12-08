import { Stack } from "expo-router";

/** Screens for a signed-in user. Tabs for Home, Resumes, Jobs, and Settings arrive in Phase 1. */
export default function AppLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
