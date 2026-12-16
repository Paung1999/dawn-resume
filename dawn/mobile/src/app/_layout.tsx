import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts
} from "@expo-google-fonts/inter";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { defaultShouldDehydrateQuery, focusManager, QueryClient, type Query } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import Constants from "expo-constants";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AppState, Platform, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { AuthProvider, useAuth } from "@/lib/auth";
import { onBackOnline } from "@/lib/network-status";
import { queryStorage } from "@/lib/saved-data";
import { fonts, spacing, ThemeProvider, useTheme } from "@/theme";

void SplashScreen.preventAutoHideAsync();

/** How long saved data stays readable without a connection. */
const SAVED_DATA_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const persistOptions = {
  persister: createAsyncStoragePersister({ storage: queryStorage }),
  maxAge: SAVED_DATA_MAX_AGE_MS,
  // Data saved by another app version may have a different shape.
  buster: Constants.expoConfig?.version ?? "",
  dehydrateOptions: {
    // Keep data whose last refresh failed too, or going offline twice would lose it. Photos are not saved.
    shouldDehydrateQuery: (query: Query) =>
      (defaultShouldDehydrateQuery(query) || query.state.data !== undefined) && query.meta?.saveOnPhone !== false
  }
};

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: { queries: { retry: 1, staleTime: 30_000, gcTime: SAVED_DATA_MAX_AGE_MS } }
  }));
  // Show fresh data when the connection returns, and when the user comes back to the app.
  useEffect(() => onBackOnline(() => void queryClient.invalidateQueries()), [queryClient]);
  useEffect(() => {
    if (Platform.OS === "web") return;
    const subscription = AppState.addEventListener("change", (status) => focusManager.setFocused(status === "active"));
    return () => subscription.remove();
  }, []);
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  const fontsReady = fontsLoaded || Boolean(fontError);

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
          <AuthProvider>
            {fontsReady ? <RootNavigator /> : null}
          </AuthProvider>
        </PersistQueryClientProvider>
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
