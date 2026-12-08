import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { DawnLogo } from "@/components/dawn-logo";
import { TextField, type TextFieldHandle } from "@/components/text-field";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { brand, fonts, radius, spacing } from "@/theme";
import { darkColors } from "@/theme/colors";

/** Sign in or create an account. Like the web sign-in page, it is always dark so the logo can sit on it. */
export default function SignInScreen() {
  const { signIn, register } = useAuth();
  const [mode, setMode] = useState<"signIn" | "register">("signIn");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const emailRef = useRef<TextFieldHandle>(null);
  const passwordRef = useRef<TextFieldHandle>(null);
  const isRegister = mode === "register";
  const colors = darkColors;

  async function submit() {
    setError("");
    setSubmitting(true);
    try {
      if (isRegister) await register(name.trim(), email.trim(), password);
      else await signIn(email.trim(), password);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Something went wrong. Try again.");
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <DawnLogo width={132} style={styles.logo} />
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: "rgba(255,255,255,0.1)" }]}>
            <Text style={styles.eyebrow}>{isRegister ? "Start fresh" : "Welcome back"}</Text>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.foreground }]}>
              {isRegister ? "Create your dawn account" : "Sign in to your workspace"}
            </Text>
            <Text style={[styles.description, { color: colors.mutedForeground }]}>
              {isRegister ? "Build resumes with a little more clarity." : "Your resume versions and analysis history are waiting."}
            </Text>

            <View style={styles.form}>
              {isRegister && (
                <TextField
                  label="Name"
                  colors={colors}
                  value={name}
                  onChangeText={setName}
                  autoComplete="name"
                  textContentType="name"
                  returnKeyType="next"
                  onSubmitEditing={() => emailRef.current?.focus()}
                />
              )}
              <TextField
                ref={emailRef}
                label="Email"
                colors={colors}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
              />
              <TextField
                ref={passwordRef}
                label="Password"
                colors={colors}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete={isRegister ? "new-password" : "current-password"}
                textContentType={isRegister ? "newPassword" : "password"}
                returnKeyType="go"
                onSubmitEditing={() => void submit()}
              />

              {error ? (
                <Text
                  accessibilityRole="alert"
                  style={[styles.error, { color: colors.danger, backgroundColor: colors.dangerSoft, borderColor: colors.dangerBorder }]}
                >
                  {error}
                </Text>
              ) : null}

              <Button
                label={isRegister ? "Create account" : "Sign in"}
                colors={colors}
                loading={submitting}
                onPress={() => void submit()}
              />
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isRegister ? "Already have an account? Sign in" : "New to dawn? Create an account"}
            onPress={() => {
              setMode(isRegister ? "signIn" : "register");
              setError("");
            }}
            style={styles.switchMode}
          >
            <Text style={[styles.switchText, { color: brand.mist }]}>
              {isRegister ? "Already have an account? " : "New to dawn? "}
              <Text style={{ color: brand.teal, fontFamily: fonts.semibold }}>{isRegister ? "Sign in" : "Create an account"}</Text>
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: brand.night },
  content: { flexGrow: 1, justifyContent: "center", padding: spacing.xl, maxWidth: 480, width: "100%", alignSelf: "center" },
  logo: { alignSelf: "center", marginBottom: spacing.xxl },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.xl },
  eyebrow: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1.8, textTransform: "uppercase", color: brand.teal },
  title: { fontFamily: fonts.bold, fontSize: 24, marginTop: spacing.sm },
  description: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, marginTop: spacing.sm },
  form: { gap: spacing.lg, marginTop: spacing.xl },
  error: { fontFamily: fonts.medium, fontSize: 14, borderWidth: 1, borderRadius: radius.sm, padding: spacing.md, overflow: "hidden" },
  switchMode: { alignSelf: "center", marginTop: spacing.xl, padding: spacing.sm },
  switchText: { fontFamily: fonts.regular, fontSize: 15 }
});
