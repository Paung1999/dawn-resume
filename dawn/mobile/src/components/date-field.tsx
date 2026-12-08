import Feather from "@expo/vector-icons/Feather";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { useEffect, useState } from "react";
import { Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatDateOnly, localDateString, parseDateInput } from "@/lib/applications";
import { fonts, radius, spacing, useTheme } from "@/theme";
import { Button } from "./button";
import { TextField } from "./text-field";

function toDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/**
 * A date-only field ("2026-11-26", or "" for none). Phones use the system date picker; the web preview has no
 * picker, so it takes typed dates.
 */
export function DateField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const [iosOpen, setIosOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [iosDate, setIosDate] = useState(() => (value ? toDate(value) : new Date()));

  // The typed text follows a date set from outside, such as the applied date the API fills in. A half-typed date
  // leaves the value unchanged, so it is never overwritten while the user types.
  useEffect(() => {
    setDraft((current) => (parseDateInput(current) ?? "") === value ? current : value);
  }, [value]);

  if (Platform.OS === "web") {
    const invalid = draft.trim() !== "" && !parseDateInput(draft);
    return (
      <TextField
        label={label}
        value={draft}
        placeholder="YYYY-MM-DD"
        hint={invalid ? "Use the form 2026-12-31." : undefined}
        autoCapitalize="none"
        onChangeText={(text) => {
          setDraft(text);
          if (!text.trim()) onChange("");
          else {
            const parsed = parseDateInput(text);
            if (parsed) onChange(parsed);
          }
        }}
      />
    );
  }

  function open() {
    const current = value ? toDate(value) : new Date();
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: current,
        mode: "date",
        onChange: (event, date) => {
          if (event.type === "set" && date) onChange(localDateString(date));
        }
      });
    } else {
      setIosDate(current);
      setIosOpen(true);
    }
  }

  return (
    <View style={{ gap: 6 }}>
      <Text style={[styles.label, { color: colors.subtleForeground }]}>{label}</Text>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${value ? formatDateOnly(value) : "not set"}`}
          accessibilityHint="Opens a date picker"
          onPress={open}
          style={[styles.field, { backgroundColor: colors.field, borderColor: colors.input }]}
        >
          <Feather name="calendar" size={16} color={colors.mutedForeground} />
          <Text style={[styles.value, { color: value ? colors.foreground : colors.mutedForeground }]}>{value ? formatDateOnly(value) : "Not set"}</Text>
        </Pressable>
        {value ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Clear ${label.toLowerCase()}`} hitSlop={8} onPress={() => onChange("")} style={styles.clear}>
            <Feather name="x" size={18} color={colors.mutedForeground} />
          </Pressable>
        ) : null}
      </View>

      {Platform.OS === "ios" ? (
        <Modal visible={iosOpen} transparent animationType="slide" onRequestClose={() => setIosOpen(false)}>
          <Pressable style={styles.backdrop} accessibilityLabel="Close" onPress={() => setIosOpen(false)} />
          <View style={[styles.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + spacing.lg }]}>
            <DateTimePicker
              value={iosDate}
              mode="date"
              display="inline"
              themeVariant={scheme}
              accentColor={colors.brand}
              onChange={(_event, date) => date && setIosDate(date)}
            />
            <Button
              label="Done"
              onPress={() => {
                onChange(localDateString(iosDate));
                setIosOpen(false);
              }}
            />
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.medium, fontSize: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  field: { flex: 1, minHeight: 48, borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  value: { fontFamily: fonts.regular, fontSize: 16 },
  clear: { padding: spacing.sm },
  backdrop: { flex: 1, backgroundColor: "rgba(2, 6, 23, 0.5)" },
  sheet: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.lg, gap: spacing.md }
});
