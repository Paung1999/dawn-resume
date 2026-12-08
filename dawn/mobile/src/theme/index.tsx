import * as SecureStore from "expo-secure-store";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Platform, useColorScheme } from "react-native";
import { darkColors, lightColors, type ThemeColors } from "./colors";

export { brand, scoreBarColors, type ThemeColors } from "./colors";

/** Inter, loaded in the root layout. React Native picks a weight by font family, not by fontWeight. */
export const fonts = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold"
} as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 } as const;
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export type ThemePreference = "system" | "light" | "dark";
export type Theme = { scheme: "light" | "dark"; colors: ThemeColors };

const PREFERENCE_KEY = "dawn.themePreference";

/** The theme choice is not secret; secure storage is simply the key-value store the app already has. */
const preferenceStore = {
  async get(): Promise<ThemePreference | null> {
    const value = Platform.OS === "web" ? globalThis.localStorage?.getItem(PREFERENCE_KEY) : await SecureStore.getItemAsync(PREFERENCE_KEY);
    return value === "light" || value === "dark" || value === "system" ? value : null;
  },
  async set(value: ThemePreference) {
    if (Platform.OS === "web") globalThis.localStorage?.setItem(PREFERENCE_KEY, value);
    else await SecureStore.setItemAsync(PREFERENCE_KEY, value);
  }
};

type ThemeContextValue = {
  preference: ThemePreference;
  setPreference(preference: ThemePreference): void;
  systemScheme: "light" | "dark";
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** Keeps the System, Light, or Dark choice from Settings, like the web app's theme setting. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme() === "dark" ? "dark" : "light";
  const [preference, setPreferenceState] = useState<ThemePreference>("system");

  useEffect(() => {
    void preferenceStore.get().then((saved) => {
      if (saved) setPreferenceState(saved);
    });
  }, []);

  const value = useMemo<ThemeContextValue>(() => ({
    preference,
    systemScheme,
    setPreference(next) {
      setPreferenceState(next);
      void preferenceStore.set(next);
    }
  }), [preference, systemScheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemePreference(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useThemePreference must be used inside ThemeProvider.");
  return context;
}

/** The current theme: the Settings choice, or the phone's light or dark setting for System. */
export function useTheme(): Theme {
  const context = useContext(ThemeContext);
  const systemScheme = useColorScheme() === "dark" ? "dark" : "light";
  const preference = context?.preference ?? "system";
  const scheme = preference === "system" ? (context?.systemScheme ?? systemScheme) : preference;
  return { scheme, colors: scheme === "dark" ? darkColors : lightColors };
}
