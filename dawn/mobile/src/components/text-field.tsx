import Feather from "@expo/vector-icons/Feather";
import { forwardRef, useState, type ComponentRef } from "react";
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { fonts, radius, useTheme, type ThemeColors } from "@/theme";

export type TextFieldHandle = ComponentRef<typeof TextInput>;

type TextFieldProps = TextInputProps & {
  label: string;
  /** Defaults to the current theme. */
  colors?: ThemeColors;
  hint?: string;
  /** For passwords: adds a button that shows or hides the text. */
  revealable?: boolean;
};

export const TextField = forwardRef<TextFieldHandle, TextFieldProps>(function TextField(
  { label, colors: colorsProp, hint, revealable = false, style, multiline, secureTextEntry, ...props },
  ref
) {
  const theme = useTheme();
  const colors = colorsProp ?? theme.colors;
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.subtleForeground }]}>{label}</Text>
      <View>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={hint}
          placeholderTextColor={colors.mutedForeground}
          multiline={multiline}
          secureTextEntry={secureTextEntry && !shown}
          textAlignVertical={multiline ? "top" : "center"}
          style={[
            styles.input,
            multiline && styles.multiline,
            revealable && styles.withButton,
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
        {revealable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            onPress={() => setShown((current) => !current)}
            style={styles.reveal}
            hitSlop={8}
          >
            <Feather name={shown ? "eye-off" : "eye"} size={18} color={colors.mutedForeground} />
          </Pressable>
        ) : null}
      </View>
      {hint ? <Text style={[styles.hint, { color: colors.mutedForeground }]}>{hint}</Text> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontFamily: fonts.medium, fontSize: 14 },
  input: { minHeight: 48, borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: 14, fontFamily: fonts.regular, fontSize: 16 },
  multiline: { minHeight: 140, paddingTop: 12, paddingBottom: 12 },
  withButton: { paddingRight: 48 },
  reveal: { position: "absolute", right: 0, top: 0, bottom: 0, width: 48, alignItems: "center", justifyContent: "center" },
  hint: { fontFamily: fonts.regular, fontSize: 12 }
});
