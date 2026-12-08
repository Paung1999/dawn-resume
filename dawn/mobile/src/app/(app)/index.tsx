import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { useAuth } from "@/lib/auth";
import { firstName, greetingFor } from "@/lib/greeting";
import { fonts, radius, spacing, useTheme } from "@/theme";

export default function HomeScreen() {
  const { state, signOut } = useAuth();
  const { colors } = useTheme();
  const [signingOut, setSigningOut] = useState(false);
  const user = state.status === "signedIn" ? state.user : null;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.eyebrow, { color: colors.brand }]}>Dashboard</Text>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.foreground }]}>
          {greetingFor(new Date())}{user ? `, ${firstName(user.name)}` : ""}.
        </Text>
        <Text style={[styles.body, { color: colors.mutedForeground }]}>
          A clearer resume is a small daily advantage. Let’s make the next version count.
        </Text>

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>Signed in as</Text>
          <Text style={[styles.cardValue, { color: colors.cardForeground }]}>{user?.email}</Text>
        </View>

        <Button
          label="Sign out"
          variant="secondary"
          colors={colors}
          loading={signingOut}
          onPress={async () => {
            setSigningOut(true);
            await signOut();
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.xl, gap: spacing.lg },
  eyebrow: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1.8, textTransform: "uppercase" },
  title: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 34 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.xs, marginTop: spacing.sm },
  cardLabel: { fontFamily: fonts.medium, fontSize: 13 },
  cardValue: { fontFamily: fonts.semibold, fontSize: 16 }
});
