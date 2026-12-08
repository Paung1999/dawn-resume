import Feather from "@expo/vector-icons/Feather";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/button";
import { AppText, Badge, Card, ErrorState, LoadingState, Notice, ScoreBar, Screen } from "@/components/ui";
import { dawnApi, queryKeys } from "@/lib/dawn-api";
import { formatDate } from "@/lib/format";
import { BREAKDOWN_LABELS, isRunning, orderMissingKeywords, POLL_INTERVAL_MS, scoreLabel, scoringSourceOf } from "@/lib/scoring";
import type { Analysis, Recommendation } from "@/lib/types";
import { fonts, radius, spacing, useTheme } from "@/theme";

export default function AnalysisReportScreen() {
  const { analysisId } = useLocalSearchParams<{ analysisId: string }>();
  const { colors } = useTheme();
  const analysis = useQuery({
    queryKey: queryKeys.analysis(analysisId),
    queryFn: () => dawnApi.getAnalysis(analysisId),
    refetchInterval: (query) => query.state.data && isRunning(query.state.data.status) ? POLL_INTERVAL_MS : false
  });

  if (analysis.isLoading) return <Screen><LoadingState message="Loading your analysis..." /></Screen>;
  if (analysis.isError || !analysis.data) {
    return <Screen><ErrorState message="This analysis could not be loaded." onRetry={() => void analysis.refetch()} retrying={analysis.isFetching} /></Screen>;
  }

  const data = analysis.data;
  const running = isRunning(data.status);

  return (
    <Screen refreshing={analysis.isRefetching && !running} onRefresh={() => void analysis.refetch()}>
      <View style={{ gap: spacing.sm }}>
        <AppText variant="eyebrow">Your match report</AppText>
        <AppText variant="title" header>
          {running ? "Your analysis is running" : data.status === "FAILED" ? "Analysis needs attention" : data.status === "CANCELLED" ? "This check was cancelled" : "Resume analysis complete"}
        </AppText>
        <AppText variant="muted">
          {data.resume?.name ?? "Resume"}{data.resumeVersion ? ` · v${data.resumeVersion.versionNumber}` : ""} against {data.jobDescription?.title ?? "the job"}
          {data.jobDescription?.company ? ` at ${data.jobDescription.company}` : ""} · {formatDate(data.createdAt)}
        </AppText>
      </View>

      {running ? <RunningCard /> : data.status === "FAILED" ? (
        <Card tone="danger" style={{ alignItems: "center" }}>
          <Feather name="alert-triangle" size={28} color={colors.danger} />
          <AppText variant="subheading" style={{ textAlign: "center" }}>The analysis did not finish</AppText>
          <AppText variant="small" style={{ textAlign: "center" }}>Error code: {data.errorCode || "ANALYSIS_FAILED"}. Try the check again in a moment.</AppText>
        </Card>
      ) : data.status === "COMPLETED" ? <CompletedReport data={data} /> : null}

      {!running ? (
        <Button
          label="Run another check"
          icon="crosshair"
          variant={data.status === "COMPLETED" ? "secondary" : "primary"}
          onPress={() => router.push({ pathname: "/ats/new", params: { resumeId: data.resumeId, jobId: data.jobDescriptionId } })}
        />
      ) : null}
    </Screen>
  );
}

function RunningCard() {
  const { colors } = useTheme();
  return (
    <Card tone="accent" style={{ alignItems: "center", paddingVertical: spacing.xxl }}>
      <ActivityIndicator size="large" color={colors.brand} />
      <AppText variant="heading" style={{ textAlign: "center" }}>Reading the details</AppText>
      <AppText variant="muted" style={{ textAlign: "center" }}>
        dawn is checking structure, keywords, evidence, and role alignment. The report updates automatically.
      </AppText>
    </Card>
  );
}

function CompletedReport({ data }: { data: Analysis }) {
  const { colors } = useTheme();
  const breakdown = data.scoreBreakdownJson;
  const missing = orderMissingKeywords(data);
  const source = scoringSourceOf(data.aiMetadataJson);

  return (
    <>
      {source === "deterministic-fallback" ? (
        <Notice tone="warning" icon="info">
          The AI review wasn't available for this check, so the score and recommendations come from dawn's rule-based ATS signals only. Run the check again later for an AI review.
        </Notice>
      ) : null}

      <Card tone="dark">
        <Text style={styles.heroLabel}>Overall match score</Text>
        <View style={styles.heroScoreRow} accessible accessibilityLabel={`Overall match score ${data.overallScore ?? "not available"} out of 100, ${scoreLabel(data.overallScore)}`}>
          <Text style={styles.heroScore}>{data.overallScore ?? "—"}</Text>
          <Text style={styles.heroOutOf}>/ 100</Text>
        </View>
        <Text style={styles.heroCaption}>{scoreLabel(data.overallScore)}</Text>
        <View style={styles.heroFoot}>
          <Feather name="zap" size={14} color="#5EEAD4" />
          <Text style={styles.heroFootText}>{source === "provider" ? "AI + deterministic ATS signals" : "dawn's rule-based ATS signals"}</Text>
        </View>
      </Card>

      <Card>
        <AppText variant="heading" header>Score breakdown</AppText>
        <AppText variant="small">Five signals that shape the overall score.</AppText>
        {breakdown ? BREAKDOWN_LABELS.map(([key, label]) => <ScoreBar key={key} label={label} score={breakdown[key] || 0} />) : (
          <AppText variant="muted">No breakdown available.</AppText>
        )}
      </Card>

      <Card>
        <AppText variant="heading" header>Matched keywords</AppText>
        <AppText variant="small">Terms your resume already supports.</AppText>
        <View style={styles.wrap}>
          {data.matchedKeywordsJson?.length
            ? data.matchedKeywordsJson.map((keyword) => <Badge key={keyword} tone="brand" icon="check" label={keyword} />)
            : <AppText variant="muted">No matched keywords were found.</AppText>}
        </View>
      </Card>

      <Card>
        <AppText variant="heading" header>Missing or unclear keywords</AppText>
        <AppText variant="small">{missing.required.length ? "Terms the job lists as required come first. " : ""}Only add these when they are true for you.</AppText>
        {missing.required.length || missing.other.length ? (
          <>
            {missing.required.length ? (
              <View style={{ gap: spacing.sm }}>
                <AppText variant="eyebrow" style={{ color: colors.danger }}>Required by the job</AppText>
                <View style={styles.wrap}>{missing.required.map((keyword) => <Badge key={keyword} tone="danger" icon="alert-triangle" label={keyword} />)}</View>
              </View>
            ) : null}
            {missing.other.length ? (
              <View style={{ gap: spacing.sm }}>
                {missing.required.length ? <AppText variant="eyebrow" style={{ color: colors.mutedForeground }}>Other gaps</AppText> : null}
                <View style={styles.wrap}>{missing.other.map((keyword) => <Badge key={keyword} tone="warning" label={keyword} />)}</View>
              </View>
            ) : null}
          </>
        ) : <AppText variant="muted">No obvious gaps found.</AppText>}
      </Card>

      <Card>
        <AppText variant="heading" header>Recommendations</AppText>
        <AppText variant="small">Prioritized actions for your next revision.</AppText>
        {data.recommendationsJson?.length
          ? data.recommendationsJson.map((recommendation) => <RecommendationItem key={recommendation.id} recommendation={recommendation} />)
          : <Notice icon="zap">No recommendations were returned for this analysis.</Notice>}
      </Card>
    </>
  );
}

function RecommendationItem({ recommendation }: { recommendation: Recommendation }) {
  const { colors } = useTheme();
  const tone = recommendation.severity === "high" ? "danger" : recommendation.severity === "medium" ? "warning" : "neutral";
  return (
    <View style={[styles.recommendation, { borderColor: colors.border }]}>
      <View style={styles.wrap}>
        <Badge label={recommendation.severity} tone={tone} />
        <AppText variant="small">{recommendation.section}</AppText>
      </View>
      <AppText variant="subheading">{recommendation.title}</AppText>
      <AppText variant="muted">{recommendation.explanation}</AppText>
      <View style={[styles.tryBox, { backgroundColor: colors.surfaceMuted }]}>
        <Text style={[styles.tryText, { color: colors.subtleForeground }]}>
          <Text style={{ fontFamily: fonts.semibold, color: colors.foreground }}>Try: </Text>{recommendation.suggestedAction}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heroLabel: { fontFamily: fonts.regular, fontSize: 14, color: "#94A3B8" },
  heroScoreRow: { flexDirection: "row", alignItems: "flex-end", gap: spacing.sm },
  heroScore: { fontFamily: fonts.semibold, fontSize: 64, lineHeight: 70, color: "#FFFFFF" },
  heroOutOf: { fontFamily: fonts.regular, fontSize: 16, color: "#94A3B8", paddingBottom: 12 },
  heroCaption: { fontFamily: fonts.medium, fontSize: 16, color: "#5EEAD4" },
  heroFoot: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.md },
  heroFootText: { fontFamily: fonts.regular, fontSize: 13, color: "#CBD5E1" },
  wrap: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm },
  recommendation: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  tryBox: { borderRadius: radius.md, padding: spacing.md },
  tryText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 }
});
