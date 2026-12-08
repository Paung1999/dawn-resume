import Feather from "@expo/vector-icons/Feather";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fonts, radius, spacing, useTheme } from "@/theme";

export type SelectOption = { value: string; label: string; group?: string; description?: string };

/** A field that opens a sheet of choices: the phone version of the web app's select menus. */
export function SelectField({ label, value, options, onChange, placeholder = "Choose…", disabled = false, compact = false }: {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  /** A smaller field without the visible label, for use inside a list row. */
  compact?: boolean;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  const groups = [...new Set(options.map((option) => option.group ?? ""))];

  return (
    <View style={compact ? undefined : { gap: 6 }}>
      {compact ? null : <Text style={[styles.label, { color: colors.subtleForeground }]}>{label}</Text>}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? "not chosen"}`}
        accessibilityHint="Opens a list of choices"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[
          styles.field,
          compact && styles.compactField,
          { backgroundColor: colors.field, borderColor: colors.input, opacity: disabled ? 0.6 : 1 }
        ]}
      >
        <Text numberOfLines={1} style={[styles.value, compact && styles.compactValue, { color: selected ? colors.foreground : colors.mutedForeground }]}>
          {selected?.label ?? placeholder}
        </Text>
        <Feather name="chevron-down" size={18} color={colors.mutedForeground} />
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} accessibilityLabel="Close" onPress={() => setOpen(false)} />
        <View style={[styles.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.sheetHeader}>
            <Text accessibilityRole="header" style={[styles.sheetTitle, { color: colors.foreground }]}>{label}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} onPress={() => setOpen(false)}>
              <Feather name="x" size={22} color={colors.mutedForeground} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: 2 }}>
            {groups.map((group) => (
              <View key={group || "default"}>
                {group ? <Text style={[styles.group, { color: colors.mutedForeground }]}>{group}</Text> : null}
                {options.filter((option) => (option.group ?? "") === group).map((option) => {
                  const isSelected = option.value === value;
                  return (
                    <Pressable
                      key={option.value || "none"}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected, checked: isSelected }}
                      onPress={() => {
                        onChange(option.value);
                        setOpen(false);
                      }}
                      style={({ pressed }) => [styles.option, isSelected && { backgroundColor: colors.accent }, pressed && { opacity: 0.7 }]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.optionText, { color: isSelected ? colors.accentForeground : colors.foreground }]}>{option.label}</Text>
                        {option.description ? <Text style={[styles.optionDescription, { color: colors.mutedForeground }]}>{option.description}</Text> : null}
                      </View>
                      {isSelected ? <Feather name="check" size={18} color={colors.accentForeground} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.medium, fontSize: 14 },
  field: { minHeight: 48, borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  compactField: { minHeight: 38, borderWidth: 1, paddingHorizontal: 12 },
  value: { flex: 1, fontFamily: fonts.regular, fontSize: 16 },
  compactValue: { fontSize: 14 },
  backdrop: { flex: 1, backgroundColor: "rgba(2, 6, 23, 0.5)" },
  sheet: { maxHeight: "70%", borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingTop: spacing.lg },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.xl, paddingBottom: spacing.md },
  sheetTitle: { fontFamily: fonts.bold, fontSize: 18 },
  group: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 1.2, textTransform: "uppercase", paddingHorizontal: spacing.sm, paddingTop: spacing.md, paddingBottom: spacing.xs },
  option: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: 14, borderRadius: radius.md },
  optionText: { fontFamily: fonts.medium, fontSize: 16 },
  optionDescription: { fontFamily: fonts.regular, fontSize: 13, marginTop: 2 }
});
