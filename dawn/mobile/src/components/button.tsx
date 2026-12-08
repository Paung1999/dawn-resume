import { ActivityIndicator, Pressable, StyleSheet, Text, type PressableProps } from "react-native";
import { fonts, radius, type ThemeColors } from "@/theme";

type ButtonProps = Omit<PressableProps, "children" | "style"> & {
  label: string;
  colors: ThemeColors;
  variant?: "primary" | "secondary";
  loading?: boolean;
};

export function Button({ label, colors, variant = "primary", loading = false, disabled, ...props }: ButtonProps) {
  const primary = variant === "primary";
  const isDisabled = disabled || loading;
  const textColor = primary ? colors.brandForeground : colors.foreground;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        primary
          ? { backgroundColor: colors.brand }
          : { backgroundColor: colors.card, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth * 2 },
        (pressed || isDisabled) && { opacity: isDisabled ? 0.6 : 0.85 }
      ]}
      {...props}
    >
      {loading
        ? <ActivityIndicator color={textColor} />
        : <Text style={[styles.label, { color: textColor }]}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: radius.md,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center"
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 16
  }
});
