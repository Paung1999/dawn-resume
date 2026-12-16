import Feather from "@expo/vector-icons/Feather";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { AppText, Badge, Card, Divider, ErrorState, ListRow, LoadingState, PageHeader, Screen, Segmented } from "@/components/ui";
import { dawnApi, queryKeys } from "@/lib/dawn-api";
import { formatDate } from "@/lib/format";
import type { CheckStatus } from "@/lib/types";
import { fonts, radius, spacing, useTheme } from "@/theme";
import type { IconName } from "@/components/button";

export default function ChecksScreen() {
  const [history, setHistory] = useState<"matches" | "health">("matches");
  const analyses = useQuery({ queryKey: queryKeys.analyses, queryFn: dawnApi.listAnalyses });
  const resumeChecks = useQuery({ queryKey: queryKeys.resumeChecks, queryFn: dawnApi.listResumeChecks });
  const active = history === "matches" ? analyses : resumeChecks;

  return (
    <Screen tab refreshing={active.isRefetching} onRefresh={() => void active.refetch()}>
      <PageHeader eyebrow="Checks" title="Check your resume" description="Compare a resume with a job, or check its overall health." />

      <StartCard
        icon="crosshair"
        title="ATS check"
        description="Score a resume against a job description and see the keywords and gaps."
        onPress={() => router.push("/ats/new")}
      />
      <StartCard
        icon="file-text"
        title="Resume Checker"
        description="A health check of an uploaded resume. No job description needed."
        onPress={() => router.push("/resume-check/new")}
      />

      <AppText variant="heading" header style={{ marginTop: spacing.sm }}>History</AppText>
      <Segmented
        label="Which history to show"
        value={history}
        onChange={setHistory}
        options={[{ value: "matches", label: "Job matches" }, { value: "health", label: "Resume health" }]}
      />

      {history === "matches" ? (
        analyses.isLoading ? <LoadingState message="Loading your checks..." /> : analyses.isLoadingError ? (
          <ErrorState message="Could not load your ATS checks." onRetry={() => void analyses.refetch()} retrying={analyses.isFetching} />
        ) : analyses.data?.length ? (
          <Card style={{ gap: 0 }}>
            {analyses.data.map((analysis, index) => (
              <View key={analysis.id}>
                {index > 0 ? <Divider /> : null}
                <ListRow
                  title={analysis.jobDescription?.title ?? "Job match"}
                  subtitle={`${analysis.resume?.name ?? "Resume"}${analysis.resumeVersion ? ` · v${analysis.resumeVersion.versionNumber}` : ""} · ${formatDate(analysis.createdAt)}`}
                  right={<Result status={analysis.status} score={analysis.overallScore} />}
                  onPress={() => router.push({ pathname: "/ats/[analysisId]", params: { analysisId: analysis.id } })}
                />
              </View>
            ))}
          </Card>
        ) : <Card><AppText variant="muted">No ATS checks yet. Start one above to see how a resume matches a job.</AppText></Card>
      ) : (
        resumeChecks.isLoading ? <LoadingState message="Loading your resume checks..." /> : resumeChecks.isLoadingError ? (
          <ErrorState message="Could not load your resume checks." onRetry={() => void resumeChecks.refetch()} retrying={resumeChecks.isFetching} />
        ) : resumeChecks.data?.length ? (
          <Card style={{ gap: 0 }}>
            {resumeChecks.data.map((check, index) => (
              <View key={check.id}>
                {index > 0 ? <Divider /> : null}
                <ListRow
                  title={check.resume?.name ?? "Uploaded resume"}
                  subtitle={`${check.grade ? `Grade ${check.grade} · ` : ""}${formatDate(check.createdAt)}`}
                  right={<Result status={check.status} score={check.overallScore} />}
                  onPress={() => router.push({ pathname: "/resume-check/[checkId]", params: { checkId: check.id } })}
                />
              </View>
            ))}
          </Card>
        ) : <Card><AppText variant="muted">No resume health checks yet. Start one above to see how healthy your resume is.</AppText></Card>
      )}
    </Screen>
  );
}

function StartCard({ icon, title, description, onPress }: { icon: IconName; title: string; description: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Card onPress={onPress} accessibilityLabel={`${title}. ${description}`}>
      <View style={styles.start}>
        <View style={[styles.startIcon, { backgroundColor: colors.primary }]}>
          <Feather name={icon} size={20} color={colors.primaryForeground} />
        </View>
        <View style={{ flex: 1 }}>
          <AppText variant="subheading">{title}</AppText>
          <AppText variant="small">{description}</AppText>
        </View>
        <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
      </View>
    </Card>
  );
}

function Result({ status, score }: { status: CheckStatus; score?: number | null }) {
  const { colors } = useTheme();
  if (status === "COMPLETED") return <Text style={[styles.score, { color: colors.foreground }]}>{score ?? "—"}</Text>;
  return <Badge label={status.toLowerCase()} tone={status === "FAILED" ? "danger" : "neutral"} />;
}

const styles = StyleSheet.create({
  start: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  startIcon: { width: 44, height: 44, borderRadius: radius.lg, alignItems: "center", justifyContent: "center" },
  score: { fontFamily: fonts.bold, fontSize: 18 }
});
