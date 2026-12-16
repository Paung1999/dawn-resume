import Feather from "@expo/vector-icons/Feather";
import { useRef, useState, type ComponentRef, type ReactNode } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { fonts, radius, spacing, useTheme, type ThemeColors } from "@/theme";
import { useOffline } from "@/lib/network-status";
import { scoreBarColor } from "@/lib/scoring";
import { Button, type IconName } from "./button";

/**
 * A scrolling screen. Tab screens have no header, so they pad for the status bar themselves. While the keyboard is
 * open the screen shrinks (Android) or insets (iOS), so every field and button can still be scrolled into view.
 */
export function Screen({ children, tab = false, refreshing, onRefresh, contentStyle }: {
  children: ReactNode;
  tab?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const frameRef = useRef<ComponentRef<typeof View>>(null);
  // How far the screen starts below the top of the window (the header), which the keyboard math needs.
  const [windowTop, setWindowTop] = useState(0);
  const offline = useOffline();
  return (
    <SafeAreaView edges={tab ? ["top", "left", "right"] : ["left", "right"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <View ref={frameRef} style={{ flex: 1 }} onLayout={() => frameRef.current?.measureInWindow((_x, y) => setWindowTop(y))}>
        <KeyboardAvoidingView style={{ flex: 1 }} enabled={Platform.OS === "android"} behavior="padding" keyboardVerticalOffset={windowTop}>
          <ScrollView
            automaticallyAdjustKeyboardInsets
            contentContainerStyle={[styles.screenContent, contentStyle]}
            keyboardShouldPersistTaps="handled"
            refreshControl={onRefresh ? <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={colors.brand} /> : undefined}
          >
            {offline ? <Notice tone="warning" icon="wifi-off">You're offline. This is the last data saved on this phone, and changes can't be saved.</Notice> : null}
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}

type TextVariant = "title" | "heading" | "subheading" | "body" | "muted" | "small" | "eyebrow" | "label";

export function AppText({ variant = "body", style, children, numberOfLines, header = false }: {
  variant?: TextVariant;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  numberOfLines?: number;
  header?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Text
      accessibilityRole={header ? "header" : undefined}
      numberOfLines={numberOfLines}
      style={[textStyles[variant], { color: textColor(variant, colors) }, style]}
    >
      {children}
    </Text>
  );
}

function textColor(variant: TextVariant, colors: ThemeColors) {
  if (variant === "eyebrow") return colors.brand;
  if (variant === "muted" || variant === "small") return colors.mutedForeground;
  if (variant === "label") return colors.subtleForeground;
  return colors.foreground;
}

const textStyles = StyleSheet.create({
  title: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 34 },
  heading: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 26 },
  subheading: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  muted: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  eyebrow: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1.6, textTransform: "uppercase" },
  label: { fontFamily: fonts.medium, fontSize: 14 }
});

/** The eyebrow, title, and description at the top of a screen, like the web page headers. */
export function PageHeader({ eyebrow, title, description }: { eyebrow?: string; title: string; description?: string }) {
  return (
    <View style={{ gap: spacing.sm }}>
      {eyebrow ? <AppText variant="eyebrow">{eyebrow}</AppText> : null}
      <AppText variant="title" header>{title}</AppText>
      {description ? <AppText variant="muted">{description}</AppText> : null}
    </View>
  );
}

export function Card({ children, style, tone = "default", onPress, accessibilityLabel }: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: "default" | "accent" | "dark" | "danger" | "warning";
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const { colors, scheme } = useTheme();
  const toneStyle: ViewStyle =
    tone === "accent" ? { backgroundColor: colors.accent, borderColor: colors.ring }
      : tone === "dark" ? { backgroundColor: scheme === "dark" ? colors.card : "#020617", borderColor: scheme === "dark" ? colors.ring : "#020617" }
        : tone === "danger" ? { backgroundColor: colors.dangerSoft, borderColor: colors.dangerBorder }
          : tone === "warning" ? { backgroundColor: colors.warningSoft, borderColor: colors.warningBorder }
            : { backgroundColor: colors.card, borderColor: colors.border };
  const content = <View style={[styles.card, toneStyle, style]}>{children}</View>;
  if (!onPress) return content;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.85 }}>
      {content}
    </Pressable>
  );
}

export type Tone = "brand" | "warning" | "danger" | "neutral";

export function toneColors(tone: Tone, colors: ThemeColors) {
  if (tone === "brand") return { background: colors.accent, border: colors.ring, text: colors.accentForeground };
  if (tone === "warning") return { background: colors.warningSoft, border: colors.warningBorder, text: colors.warning };
  if (tone === "danger") return { background: colors.dangerSoft, border: colors.dangerBorder, text: colors.danger };
  return { background: colors.surfaceMuted, border: colors.border, text: colors.mutedForeground };
}

export function Badge({ label, tone = "neutral", icon }: { label: string; tone?: Tone; icon?: IconName }) {
  const { colors } = useTheme();
  const tint = toneColors(tone, colors);
  return (
    <View style={[styles.badge, { backgroundColor: tint.background, borderColor: tint.border }]}>
      {icon ? <Feather name={icon} size={12} color={tint.text} /> : null}
      <Text style={[styles.badgeText, { color: tint.text }]}>{label}</Text>
    </View>
  );
}

/** A message box: success and notes are polite, errors are alerts for screen readers. */
export function Notice({ tone = "brand", icon, children }: { tone?: Tone; icon?: IconName; children: ReactNode }) {
  const { colors } = useTheme();
  const tint = toneColors(tone, colors);
  return (
    <View
      accessibilityRole={tone === "danger" ? "alert" : "text"}
      accessibilityLiveRegion={tone === "danger" ? "assertive" : "polite"}
      style={[styles.notice, { backgroundColor: tint.background, borderColor: tint.border }]}
    >
      {icon ? <Feather name={icon} size={16} color={tint.text} style={{ marginTop: 2 }} /> : null}
      <Text style={[styles.noticeText, { color: tint.text }]}>{children}</Text>
    </View>
  );
}

export function ScoreBar({ label, score, labelColor }: { label: string; score: number; labelColor?: string }) {
  const { colors } = useTheme();
  const value = Math.max(0, Math.min(100, score));
  return (
    <View accessible accessibilityLabel={`${label}: ${score} out of 100`} style={{ gap: 6 }}>
      <View style={styles.scoreRow}>
        <Text style={[styles.scoreLabel, { color: labelColor ?? colors.subtleForeground }]}>{label}</Text>
        <Text style={[styles.scoreValue, { color: colors.foreground }]}>{score}</Text>
      </View>
      <View style={[styles.track, { backgroundColor: colors.muted }]}>
        <View style={[styles.fill, { width: `${value}%`, backgroundColor: scoreBarColor(value) }]} />
      </View>
    </View>
  );
}

export function LoadingState({ message }: { message: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.state} accessibilityLiveRegion="polite">
      <ActivityIndicator color={colors.brand} />
      <AppText variant="muted">{message}</AppText>
    </View>
  );
}

export function ErrorState({ message, onRetry, retrying }: { message: string; onRetry?: () => void; retrying?: boolean }) {
  return (
    <Card tone="danger" style={{ alignItems: "center", gap: spacing.md }}>
      <Notice tone="danger" icon="alert-triangle">{message}</Notice>
      {onRetry ? <Button label="Try again" size="sm" variant="secondary" loading={retrying} onPress={onRetry} /> : null}
    </Card>
  );
}

export function EmptyState({ icon, title, description, action }: { icon: IconName; title: string; description: string; action?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <Card style={{ alignItems: "center", paddingVertical: spacing.xxl, gap: spacing.sm }}>
      <Feather name={icon} size={28} color={colors.mutedForeground} />
      <AppText variant="subheading" style={{ marginTop: spacing.sm, textAlign: "center" }}>{title}</AppText>
      <AppText variant="muted" style={{ textAlign: "center" }}>{description}</AppText>
      {action ? <View style={{ marginTop: spacing.md }}>{action}</View> : null}
    </Card>
  );
}

/** A tappable row inside a card or list: icon, title, subtitle, and something on the right. */
export function ListRow({ icon, title, subtitle, right, onPress, accessibilityLabel }: {
  icon?: IconName;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const body = (
    <View style={styles.listRow}>
      {icon ? (
        <View style={[styles.listIcon, { backgroundColor: colors.muted }]}>
          <Feather name={icon} size={16} color={colors.mutedForeground} />
        </View>
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText variant="subheading" numberOfLines={1} style={{ fontSize: 15 }}>{title}</AppText>
        {subtitle ? <AppText variant="small" numberOfLines={2}>{subtitle}</AppText> : null}
      </View>
      {right}
      {onPress ? <Feather name="chevron-right" size={18} color={colors.mutedForeground} /> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      onPress={onPress}
      style={({ pressed }) => pressed && { opacity: 0.7 }}
    >
      {body}
    </Pressable>
  );
}

/** A row of choices where one is selected, like the web's segmented toggles. */
export function Segmented<T extends string>({ options, value, onChange, label }: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.segmented, { backgroundColor: colors.muted }]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected, checked: selected }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected && { backgroundColor: colors.card }]}
          >
            <Text style={[styles.segmentText, { color: selected ? colors.foreground : colors.mutedForeground }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Horizontally scrolling filter chips with counts. */
export function Chips<T extends string>({ options, value, onChange, label }: {
  options: Array<{ value: T; label: string; count?: number; attention?: boolean }>;
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={label} contentContainerStyle={{ gap: spacing.sm, paddingRight: spacing.lg }}>
      {options.map((option) => {
        const selected = option.value === value;
        const attention = option.attention && !selected;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${option.label}${option.count !== undefined ? `, ${option.count}` : ""}`}
            onPress={() => onChange(option.value)}
            style={[
              styles.chip,
              selected ? { backgroundColor: colors.accent, borderColor: colors.ring }
                : { backgroundColor: colors.card, borderColor: attention ? colors.warningBorder : colors.border }
            ]}
          >
            <Text style={[styles.chipText, { color: selected ? colors.accentForeground : attention ? colors.warning : colors.mutedForeground }, selected && { fontFamily: fonts.semibold }]}>
              {option.label}{option.count !== undefined ? `  ${option.count}` : ""}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Divider() {
  const { colors } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />;
}

export const styles = StyleSheet.create({
  screenContent: { padding: spacing.lg, paddingBottom: spacing.xxl * 2, gap: spacing.lg },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  badge: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  badgeText: { fontFamily: fonts.medium, fontSize: 12 },
  notice: { flexDirection: "row", gap: spacing.sm, borderWidth: 1, borderRadius: radius.md, padding: spacing.md },
  noticeText: { flex: 1, fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
  scoreRow: { flexDirection: "row", justifyContent: "space-between" },
  scoreLabel: { fontFamily: fonts.medium, fontSize: 14 },
  scoreValue: { fontFamily: fonts.semibold, fontSize: 14 },
  track: { height: 8, borderRadius: radius.pill, overflow: "hidden" },
  fill: { height: 8, borderRadius: radius.pill },
  state: { alignItems: "center", gap: spacing.md, paddingVertical: spacing.xxl },
  listRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm },
  listIcon: { width: 38, height: 38, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  segmented: { flexDirection: "row", borderRadius: radius.md, padding: 4, gap: 4 },
  segment: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: radius.sm },
  segmentText: { fontFamily: fonts.medium, fontSize: 14 },
  chip: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 },
  chipText: { fontFamily: fonts.regular, fontSize: 14 }
});
