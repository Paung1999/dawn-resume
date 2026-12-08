import { useMutation, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { ResumePicker } from "@/components/resume-picker";
import { AppText, Card, Notice, Screen } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { dawnApi, queryKeys } from "@/lib/dawn-api";
import { RESUME_CHECK_SECTIONS } from "@/lib/scoring";
import { radius, spacing, useTheme } from "@/theme";

/** Start a Resume Checker run on an uploaded resume. Like the web Resume Checker page. */
export default function NewResumeCheckScreen() {
  const params = useLocalSearchParams<{ resumeId?: string }>();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [resumeId, setResumeId] = useState(params.resumeId ?? "");

  const start = useMutation({
    mutationFn: () => dawnApi.createResumeCheck(resumeId),
    onSuccess: (check) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.resumeChecks });
      router.replace({ pathname: "/resume-check/[checkId]", params: { checkId: check.id } });
    }
  });

  return (
    <Screen>
      <AppText variant="muted">
        dawn inspects the document structure, detectable data, language, achievements, and skills. No job description is needed.
      </AppText>

      <Card>
        <AppText variant="heading" header>1. Choose a resume</AppText>
        <ResumePicker includeBuilder={false} value={resumeId} onChange={(id) => { setResumeId(id); start.reset(); }} />
      </Card>

      <Card tone="accent">
        <AppText variant="heading" header>What will be checked?</AppText>
        {RESUME_CHECK_SECTIONS.map((section) => (
          <View key={section.key} style={[styles.section, { backgroundColor: colors.card }]}>
            <AppText variant="subheading" style={{ fontSize: 15 }}>{section.title}</AppText>
            <AppText variant="small">{section.description}</AppText>
          </View>
        ))}
      </Card>

      <Card tone="dark">
        <AppText variant="subheading" style={{ color: "#5EEAD4" }}>2. Run the resume check</AppText>
        <AppText variant="small" style={{ color: "#CBD5E1" }}>You’ll receive one overall grade plus four detailed sections.</AppText>
        {start.error ? <Notice tone="danger">{start.error instanceof ApiError ? start.error.message : "Could not start the resume check."}</Notice> : null}
        <Button label="Analyze my resume" icon="arrow-right" loading={start.isPending} disabled={!resumeId} onPress={() => start.mutate()} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { borderRadius: radius.md, padding: spacing.md, gap: 2 }
});
