import Feather from "@expo/vector-icons/Feather";
import type { ComponentProps } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import { fonts, radius, useTheme, type ThemeColors } from "@/theme";

export type IconName = ComponentProps<typeof Feather>["name"];

type ButtonProps = Omit<PressableProps, "children" | "style"> & {
  label: string;
  /** Defaults to the current theme. The sign-in screen passes the dark colors, since it is always dark. */
  colors?: ThemeColors;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "md" | "sm";
  icon?: IconName;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, colors: colorsProp, variant = "primary", size = "md", icon, loading = false, disabled, style, ...props }: ButtonProps) {
  const theme = useTheme();
  const colors = colorsProp ?? theme.colors;
  const isDisabled = disabled || loading;

  const surface: ViewStyle =
    variant === "primary" ? { backgroundColor: colors.brand }
      : variant === "secondary" ? { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }
        : variant === "danger" ? { backgroundColor: colors.dangerSoft, borderColor: colors.dangerBorder, borderWidth: 1 }
          : { backgroundColor: "transparent" };
  const textColor =
    variant === "primary" ? colors.brandForeground
      : variant === "danger" ? colors.danger
        : variant === "ghost" ? colors.subtleForeground
          : colors.foreground;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        size === "sm" && styles.small,
        surface,
        (pressed || isDisabled) && { opacity: isDisabled ? 0.55 : 0.85 },
        style
      ]}
      {...props}
    >
      {loading ? <ActivityIndicator color={textColor} /> : (
        <View style={styles.row}>
          {icon ? <Feather name={icon} size={size === "sm" ? 15 : 17} color={textColor} /> : null}
          <Text style={[styles.label, size === "sm" && styles.smallLabel, { color: textColor }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 48, borderRadius: radius.md, paddingHorizontal: 20, alignItems: "center", justifyContent: "center" },
  small: { minHeight: 40, paddingHorizontal: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  label: { fontFamily: fonts.semibold, fontSize: 16 },
  smallLabel: { fontSize: 14 }
});
