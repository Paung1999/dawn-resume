import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts
} from "@expo-google-fonts/inter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { AuthProvider, useAuth } from "@/lib/auth";
import { fonts, spacing, ThemeProvider, useTheme } from "@/theme";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: { queries: { retry: 1, staleTime: 30_000 } }
  }));
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  const fontsReady = fontsLoaded || Boolean(fontError);

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            {fontsReady ? <RootNavigator /> : null}
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator() {
  const { state } = useAuth();
  const { scheme } = useTheme();

  // Keep the splash screen up until we know whether a saved session can be restored.
  useEffect(() => {
    if (state.status !== "loading") void SplashScreen.hideAsync();
  }, [state.status]);

  if (state.status === "loading") return null;
  if (state.status === "unreachable") return <UnreachableScreen message={state.message} />;

  const signedIn = state.status === "signedIn";
  return (
    <>
      <StatusBar style={signedIn && scheme === "light" ? "dark" : "light"} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

function UnreachableScreen({ message }: { message: string }) {
  const { retry, signOut } = useAuth();
  const { colors, scheme } = useTheme();

  return (
    <View style={[styles.unreachable, { backgroundColor: colors.background }]}>
      <StatusBar style={scheme === "light" ? "dark" : "light"} />
      <Text accessibilityRole="header" style={[styles.title, { color: colors.foreground }]}>Can't reach dawn</Text>
      <Text style={[styles.message, { color: colors.mutedForeground }]}>{message}</Text>
      <View style={styles.actions}>
        <Button label="Try again" colors={colors} onPress={retry} />
        <Button label="Sign out" variant="secondary" colors={colors} onPress={() => void signOut()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  unreachable: { flex: 1, justifyContent: "center", padding: spacing.xl, gap: spacing.md },
  title: { fontFamily: fonts.bold, fontSize: 24 },
  message: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22 },
  actions: { gap: spacing.md, marginTop: spacing.lg }
});
