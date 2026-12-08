import { useColorScheme } from "react-native";
import { darkColors, lightColors, type ThemeColors } from "./colors";

export { brand, type ThemeColors } from "./colors";

/** Inter, loaded in the root layout. React Native picks a weight by font family, not by fontWeight. */
export const fonts = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold"
} as const;

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export type Theme = { scheme: "light" | "dark"; colors: ThemeColors };

/** The current theme. It follows the phone's light or dark setting. */
export function useTheme(): Theme {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  return { scheme, colors: scheme === "dark" ? darkColors : lightColors };
}
