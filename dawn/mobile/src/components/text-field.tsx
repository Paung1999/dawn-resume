import { forwardRef, useState, type ComponentRef } from "react";
import { StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { fonts, radius, type ThemeColors } from "@/theme";

export type TextFieldHandle = ComponentRef<typeof TextInput>;

type TextFieldProps = TextInputProps & {
  label: string;
  colors: ThemeColors;
};

export const TextField = forwardRef<TextFieldHandle, TextFieldProps>(function TextField({ label, colors, style, ...props }, ref) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.subtleForeground }]}>{label}</Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor={colors.mutedForeground}
        style={[
          styles.input,
          { backgroundColor: colors.field, color: colors.foreground, borderColor: focused ? colors.ring : colors.input },
          style
        ]}
        {...props}
        onFocus={(event) => {
          setFocused(true);
          props.onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          props.onBlur?.(event);
        }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontFamily: fonts.medium, fontSize: 14 },
  input: {
    minHeight: 48,
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    fontFamily: fonts.regular,
    fontSize: 16
  }
});
