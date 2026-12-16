import Feather from "@expo/vector-icons/Feather";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { confirmAction } from "@/lib/confirm";
import { fonts, radius, spacing, useTheme } from "@/theme";
import type { IconName } from "../button";
import { AppText, Card, Divider, Notice } from "../ui";

export function IconButton({ icon, label, onPress, disabled = false, tone = "default" }: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: "default" | "danger";
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, (pressed || disabled) && { opacity: disabled ? 0.3 : 0.6 }]}
    >
      <Feather name={icon} size={18} color={tone === "danger" ? colors.danger : colors.subtleForeground} />
    </Pressable>
  );
}

export function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.toggle}>
      <Text style={[styles.toggleLabel, { color: colors.foreground }]}>{label}</Text>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: colors.brand, false: colors.input }} thumbColor="#FFFFFF" />
    </View>
  );
}

/** Move up, move down, and delete, for an entry or a bullet. Deleting something with content asks first. */
export function OrderButtons({ name, caption, index, count, hasContent, onMove, onRemove }: {
  name: string;
  /** Says what the buttons act on, where the bullets above have the same buttons. */
  caption?: string;
  index: number;
  count: number;
  hasContent: boolean;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}) {
  async function remove() {
    if (!hasContent || await confirmAction(`Delete ${name}?`, "It is removed from this resume when you save.", "Delete")) onRemove();
  }
  return (
    <View style={styles.order}>
      {caption ? <AppText variant="label" style={{ flex: 1 }}>{caption}</AppText> : null}
      <IconButton icon="arrow-up" label={`Move ${name} up`} disabled={index === 0} onPress={() => onMove(-1)} />
      <IconButton icon="arrow-down" label={`Move ${name} down`} disabled={index === count - 1} onPress={() => onMove(1)} />
      <IconButton icon="trash-2" label={`Delete ${name}`} tone="danger" onPress={() => void remove()} />
    </View>
  );
}

/** One experience or education entry: a title that opens its fields. */
export function EntryCard({ title, subtitle, warning, open, onToggle, buttons, children }: {
  title: string;
  subtitle?: string;
  warning?: string;
  open: boolean;
  onToggle: () => void;
  buttons: ReactNode;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Card>
      <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ expanded: open }} onPress={onToggle} style={styles.entryHeader}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="subheading">{title}</AppText>
          {subtitle ? <AppText variant="small">{subtitle}</AppText> : null}
        </View>
        <Feather name={open ? "chevron-up" : "chevron-down"} size={20} color={colors.mutedForeground} />
      </Pressable>
      {warning ? <Notice tone="warning" icon="alert-circle">{warning}</Notice> : null}
      {open ? children : null}
      {open ? <Divider /> : null}
      {buttons}
    </Card>
  );
}

const styles = StyleSheet.create({
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: radius.md },
  toggle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md, minHeight: 44 },
  toggleLabel: { flex: 1, fontFamily: fonts.medium, fontSize: 15 },
  order: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end" },
  entryHeader: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 44 }
});
