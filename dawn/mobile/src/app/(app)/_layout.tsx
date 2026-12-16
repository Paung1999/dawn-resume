import { Stack } from "expo-router";
import { fonts, useTheme } from "@/theme";

// A link that opens a detail screen directly still gets the tabs underneath, so there is a way back.
export const unstable_settings = { anchor: "(tabs)" };

/** Screens for a signed-in user: the tabs, plus detail screens that slide in over them with a back button. */
export default function AppLayout() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.brand,
        headerTitleStyle: { fontFamily: fonts.semibold, color: colors.foreground },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: "minimal",
        // Otherwise the back button is announced with the previous route's name, which for the tabs is "(tabs)".
        headerBackTitle: "Back",
        contentStyle: { backgroundColor: colors.background }
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="resumes/[resumeId]/index" options={{ title: "Resume" }} />
      <Stack.Screen name="resumes/[resumeId]/preview" options={{ title: "Preview" }} />
      <Stack.Screen name="resumes/[resumeId]/edit/[section]" options={{ title: "Edit" }} />
      <Stack.Screen name="uploads/[uploadId]" options={{ title: "Uploaded resume" }} />
      <Stack.Screen name="jobs/new" options={{ title: "Save a job", presentation: "modal" }} />
      <Stack.Screen name="jobs/[jobId]" options={{ title: "Application" }} />
      <Stack.Screen name="ats/new" options={{ title: "ATS check" }} />
      <Stack.Screen name="ats/[analysisId]" options={{ title: "Match report" }} />
      <Stack.Screen name="resume-check/new" options={{ title: "Resume Checker" }} />
      <Stack.Screen name="resume-check/[checkId]" options={{ title: "Resume health" }} />
    </Stack>
  );
}
