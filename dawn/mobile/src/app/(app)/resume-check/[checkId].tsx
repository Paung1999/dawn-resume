import Feather from "@expo/vector-icons/Feather";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/button";
import { AppText, Badge, Card, ErrorState, LoadingState, Notice, ScoreBar, Screen, toneColors, type Tone } from "@/components/ui";
import { dawnApi, queryKeys } from "@/lib/dawn-api";
import { formatDate } from "@/lib/format";
import {
  checkItemStatusLabel,
  isRunning,
  POLL_INTERVAL_MS,
  resumeCheckSections,
  scoreInterpretation,
  skillsOf,
  snapshotStats,
  topFindings
} from "@/lib/scoring";
import type { ResumeCheck, ResumeCheckFinding, ResumeCheckItem, ResumeCheckSection } from "@/lib/types";
import { fonts, radius, spacing, useTheme } from "@/theme";

export default function ResumeCheckReportScreen() {
  const { checkId } = useLocalSearchParams<{ checkId: string }>();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const check = useQuery({
    queryKey: queryKeys.resumeCheck(checkId),
    queryFn: () => dawnApi.getResumeCheck(checkId),
    refetchInterval: (query) => query.state.data && isRunning(query.state.data.status) ? POLL_INTERVAL_MS : false
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.resumeCheck(checkId) });
  const retry = useMutation({ mutationFn: () => dawnApi.retryResumeCheck(checkId), onSuccess: refresh });
  const cancel = useMutation({ mutationFn: () => dawnApi.cancelResumeCheck(checkId), onSuccess: refresh });

  if (check.isLoading) return <Screen><LoadingState message="Loading your resume report..." /></Screen>;
  if (check.isError || !check.data) {
    return <Screen><ErrorState message="This resume report could not be loaded." onRetry={() => void check.refetch()} retrying={check.isFetching} /></Screen>;
  }

  const data = check.data;
  const running = isRunning(data.status);

  return (
    <Screen refreshing={check.isRefetching && !running} onRefresh={() => void check.refetch()}>
      <View style={{ gap: spacing.sm }}>
        <AppText variant="eyebrow">Resume health report</AppText>
        <AppText variant="title" header>
          {running ? "Your report is being prepared" : data.status === "FAILED" ? "The check needs attention" : data.status === "CANCELLED" ? "This check was cancelled" : "Your resume report"}
        </AppText>
        <AppText variant="muted">{data.resume?.name || "Uploaded resume"} · Started {formatDate(data.createdAt)}</AppText>
      </View>

      {retry.error || cancel.error ? (
        <Notice tone="danger">{retry.error ? "Could not retry this resume check. Please try again." : "Could not cancel this resume check. Please try again."}</Notice>
      ) : null}

      {running ? (
        <Card tone="accent" style={{ alignItems: "center", paddingVertical: spacing.xxl }}>
          <ActivityIndicator size="large" color={colors.brand} />
          <AppText variant="heading" style={{ textAlign: "center" }}>Reading the details</AppText>
          <AppText variant="muted" style={{ textAlign: "center" }}>
            dawn is checking document structure, data identification, language, achievements, and skills. This screen updates automatically.
          </AppText>
          {data.status === "QUEUED" ? <Button label="Cancel check" size="sm" variant="secondary" loading={cancel.isPending} onPress={() => cancel.mutate()} /> : null}
        </Card>
      ) : data.status === "FAILED" ? (
        <Card tone="danger" style={{ alignItems: "center" }}>
          <Feather name="alert-triangle" size={28} color={colors.danger} />
          <AppText variant="subheading" style={{ textAlign: "center" }}>The analysis did not finish</AppText>
          <AppText variant="small" style={{ textAlign: "center" }}>Error code: {data.errorCode || "RESUME_CHECK_FAILED"}.</AppText>
          <Button label="Retry check" icon="refresh-cw" size="sm" variant="secondary" loading={retry.isPending} onPress={() => retry.mutate()} />
        </Card>
      ) : data.status === "CANCELLED" ? (
        <Button label="Start another check" variant="secondary" onPress={() => router.replace({ pathname: "/resume-check/new", params: { resumeId: data.resumeId } })} />
      ) : <CompletedReport data={data} />}
    </Screen>
  );
}

function CompletedReport({ data }: { data: ResumeCheck }) {
  const { colors } = useTheme();
  const sections = resumeCheckSections(data);
  const findings = data.recommendationsJson ?? [];
  const top = topFindings(findings);
  const others = findings.filter((finding) => !top.some((item) => item.id === finding.id));
  const stats = snapshotStats(data);
  const skills = skillsOf(data.semanticAnalysisJson);
  const primaryRole = typeof data.aiMetadataJson?.primaryRole === "string" && data.aiMetadataJson.primaryRole.trim() ? data.aiMetadataJson.primaryRole.trim() : null;

  return (
    <>
      <Card tone="dark">
        <Text style={styles.heroEyebrow}>Resume health</Text>
        <View style={styles.heroScoreRow} accessible accessibilityLabel={`Resume health ${data.overallScore ?? "not available"} out of 100, grade ${data.grade ?? "not available"}`}>
          <Text style={styles.heroScore}>{data.overallScore ?? "—"}</Text>
          <Text style={styles.heroOutOf}>/ 100</Text>
        </View>
        <Text style={styles.heroGrade}>Grade {data.grade || "—"}</Text>
        <Text style={styles.heroSummary}>{scoreInterpretation(data.overallScore ?? 0, top.length)}</Text>
      </Card>

      <Card>
        <AppText variant="heading" header>Report overview</AppText>
        <AppText variant="small">Four hiring-relevant lenses make up your score.</AppText>
        {sections.map(({ meta, section }) => <ScoreBar key={meta.key} label={meta.title} score={section.score} />)}
      </Card>

      <View style={{ gap: spacing.md }}>
        <AppText variant="eyebrow" style={{ color: colors.subtleForeground }}>Fix these first</AppText>
        <AppText variant="heading" header>The changes most likely to improve your next application</AppText>
        {top.length ? top.map((finding) => <FindingCard key={finding.id} finding={finding} />) : (
          <Notice icon="check-circle">No high-priority changes were returned for this report.</Notice>
        )}
      </View>

      {stats.length ? (
        <Card>
          <AppText variant="heading" header>Resume snapshot</AppText>
          <View style={styles.stats}>
            {stats.map((stat) => (
              <View key={stat.label} style={[styles.stat, { backgroundColor: colors.surfaceMuted }]} accessible accessibilityLabel={`${stat.label}: ${stat.value}`}>
                <Text style={[styles.statValue, { color: colors.foreground }]}>{stat.value}</Text>
                <AppText variant="small" style={{ textAlign: "center" }}>{stat.label}</AppText>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      <Card tone="accent">
        <AppText variant="eyebrow">AI semantic review</AppText>
        <AppText variant="heading" header>What your resume communicates</AppText>
        <Communicates label="Primary role" value={primaryRole ?? "Not identified in this report"} />
        <Communicates label="Tools & skills" value={skills.hard.length ? skills.hard.slice(0, 6).join(" · ") : "No hard-skill evidence detected"} />
        <Communicates label="Core strengths" value={[...skills.hard, ...skills.soft].slice(0, 4).join(" · ") || "No strength evidence returned"} />
        {data.semanticAnalysisJson?.aiSummary ? <Communicates label="Positioning" value={data.semanticAnalysisJson.aiSummary} /> : null}
      </Card>

      <View style={{ gap: spacing.md }}>
        <AppText variant="eyebrow">Detailed analysis</AppText>
        <AppText variant="heading" header>The evidence behind your score</AppText>
        {sections.map(({ meta, section }) => <SectionCard key={meta.key} title={meta.title} description={meta.description} section={section} />)}
      </View>

      {others.length ? (
        <View style={{ gap: spacing.md }}>
          <AppText variant="heading" header>More opportunities</AppText>
          {others.map((finding) => <FindingCard key={finding.id} finding={finding} />)}
        </View>
      ) : null}
    </>
  );
}

function FindingCard({ finding }: { finding: ResumeCheckFinding }) {
  const tone: Tone = finding.severity === "high" ? "danger" : finding.severity === "medium" ? "warning" : "neutral";
  return (
    <Card>
      <View style={styles.wrap}>
        <Badge label={finding.severity.charAt(0).toUpperCase() + finding.severity.slice(1)} tone={tone} />
        <AppText variant="small">{finding.section}</AppText>
      </View>
      <AppText variant="subheading">{finding.title}</AppText>
      <AppText variant="muted">{finding.explanation}</AppText>
      <AppText variant="body"><Text style={{ fontFamily: fonts.semibold }}>Next step: </Text>{finding.suggestedAction}</AppText>
      {finding.evidence.slice(0, 2).map((evidence) => <AppText key={evidence.text} variant="small">“{evidence.text}”</AppText>)}
    </Card>
  );
}

function SectionCard({ title, description, section }: { title: string; description: string; section: ResumeCheckSection }) {
  const { colors } = useTheme();
  const scoreTone: Tone = section.score >= 80 ? "brand" : section.score >= 60 ? "warning" : "danger";
  const tint = toneColors(scoreTone, colors);
  return (
    <Card>
      <View style={styles.sectionHeader}>
        <View style={{ flex: 1 }}>
          <AppText variant="eyebrow">{title}</AppText>
          <AppText variant="subheading" style={{ marginTop: 4 }}>{description}</AppText>
        </View>
        <View style={[styles.sectionScore, { backgroundColor: tint.background, borderColor: tint.border }]}>
          <Text style={[styles.sectionScoreValue, { color: tint.text }]}>{section.score}</Text>
          <Text style={[styles.sectionScoreCaption, { color: colors.mutedForeground }]}>of 100</Text>
        </View>
      </View>
      {section.checks.map((item) => <CheckItem key={item.id} item={item} />)}
      {section.aiSummary ? <Notice icon="zap">{section.aiSummary}</Notice> : null}
    </Card>
  );
}

function CheckItem({ item }: { item: ResumeCheckItem }) {
  const { colors } = useTheme();
  const tone: Tone = item.status === "PASS" ? "brand" : item.status === "FAIL" ? "danger" : item.status === "WARNING" ? "warning" : "neutral";
  const tint = toneColors(tone, colors);
  const icon = item.status === "PASS" ? "check" : item.status === "FAIL" ? "x" : item.status === "WARNING" ? "alert-circle" : "minus";
  return (
    <View style={[styles.checkItem, { backgroundColor: tint.background, borderColor: tint.border }]}>
      <Feather name={icon} size={16} color={tint.text} style={{ marginTop: 2 }} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[styles.checkLabel, { color: colors.foreground }]}>
          {item.label}  <Text style={[styles.checkStatus, { color: colors.mutedForeground }]}>{checkItemStatusLabel(item.status)}</Text>
        </Text>
        <AppText variant="small" style={{ color: colors.subtleForeground }}>{item.message}</AppText>
        {item.evidence.length ? (
          <View style={styles.wrap}>{item.evidence.slice(0, 6).map((evidence) => <Badge key={evidence} label={evidence} />)}</View>
        ) : null}
      </View>
    </View>
  );
}

function Communicates({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.communicates, { backgroundColor: colors.card }]}>
      <AppText variant="eyebrow" style={{ color: colors.mutedForeground }}>{label}</AppText>
      <AppText variant="body">{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  heroEyebrow: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1.6, textTransform: "uppercase", color: "#5EEAD4" },
  heroScoreRow: { flexDirection: "row", alignItems: "flex-end", gap: spacing.sm },
  heroScore: { fontFamily: fonts.semibold, fontSize: 64, lineHeight: 70, color: "#FFFFFF" },
  heroOutOf: { fontFamily: fonts.regular, fontSize: 16, color: "#94A3B8", paddingBottom: 12 },
  heroGrade: { fontFamily: fonts.medium, fontSize: 22, color: "#5EEAD4" },
  heroSummary: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: "#E2E8F0" },
  wrap: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  stat: { flexBasis: "30%", flexGrow: 1, alignItems: "center", borderRadius: radius.md, paddingVertical: spacing.md, paddingHorizontal: spacing.xs },
  statValue: { fontFamily: fonts.bold, fontSize: 22 },
  communicates: { borderRadius: radius.md, padding: spacing.md, gap: 4 },
  sectionHeader: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  sectionScore: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, alignItems: "center" },
  sectionScoreValue: { fontFamily: fonts.bold, fontSize: 22 },
  sectionScoreCaption: { fontFamily: fonts.medium, fontSize: 10, textTransform: "uppercase" },
  checkItem: { flexDirection: "row", gap: spacing.md, borderWidth: 1, borderRadius: radius.md, padding: spacing.md },
  checkLabel: { fontFamily: fonts.semibold, fontSize: 14 },
  checkStatus: { fontFamily: fonts.medium, fontSize: 12 }
});
