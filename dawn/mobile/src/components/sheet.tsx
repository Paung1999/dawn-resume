import type { ReactNode } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { radius, spacing, useTheme } from "@/theme";

/** A panel that slides up from the bottom over a dimmed screen. Tapping outside it, or Android's back, closes it. */
export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    // Without the translucent flags, Android stops the modal at the system bars and the screen shows through there.
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        {/* Fills the whole screen, so it also shows behind the panel's rounded corners. */}
        <Pressable style={styles.backdrop} accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} />
        <View style={[styles.panel, { backgroundColor: colors.card, marginTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.lg }]}>
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(2, 6, 23, 0.5)" },
  panel: { maxHeight: "75%", borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingTop: spacing.lg }
});
