import Feather from "@expo/vector-icons/Feather";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/button";
import { AppText, Badge, Card, Divider, ErrorState, ListRow, LoadingState, PageHeader, Screen } from "@/components/ui";
import { formatDateOnly, localToday, needsFollowUp } from "@/lib/applications";
import { useUser } from "@/lib/auth";
import { dawnApi, queryKeys } from "@/lib/dawn-api";
import { formatDate } from "@/lib/format";
import { firstName, greetingFor } from "@/lib/greeting";
import { scoreLabel } from "@/lib/scoring";
import type { ApplicationStatus } from "@/lib/types";
import { fonts, radius, spacing, useTheme } from "@/theme";

const SUMMARY_STAGES: Array<{ value: ApplicationStatus; label: string }> = [
  { value: "SAVED", label: "Saved" },
  { value: "APPLIED", label: "Applied" },
  { value: "INTERVIEW", label: "Interview" },
  { value: "OFFER", label: "Offer" }
];

export default function HomeScreen() {
  const user = useUser();
  const { colors } = useTheme();
  const analyses = useQuery({ queryKey: queryKeys.analyses, queryFn: dawnApi.listAnalyses });
  const jobs = useQuery({ queryKey: queryKeys.jobs, queryFn: dawnApi.listJobs });

  const latest = analyses.data?.find((analysis) => analysis.status === "COMPLETED");
  const completed = analyses.data?.filter((analysis) => analysis.status === "COMPLETED").length ?? 0;
  const today = localToday();
  const allJobs = jobs.data ?? [];
  const due = allJobs
    .filter((job) => needsFollowUp(job, today))
    .sort((left, right) => (left.followUpAt ?? "").localeCompare(right.followUpAt ?? ""));

  return (
    <Screen
      tab
      refreshing={analyses.isRefetching || jobs.isRefetching}
      onRefresh={() => {
        void analyses.refetch();
        void jobs.refetch();
      }}
    >
      <PageHeader
        eyebrow="Your workspace"
        title={`${greetingFor(new Date())}${user ? `, ${firstName(user.name)}` : ""}.`}
        description="A clearer resume is a small daily advantage. Let’s make the next version count."
      />

      <View style={styles.actions}>
        <Button label="Run a check" icon="crosshair" onPress={() => router.push("/ats/new")} style={{ flex: 1 }} />
        <Button label="Add a job" icon="plus" variant="secondary" onPress={() => router.push("/jobs/new")} style={{ flex: 1 }} />
      </View>

      <View style={styles.stats}>
        <Stat label="Checks run" value={analyses.isLoadingError ? "—" : String(analyses.data?.length ?? "—")} />
        <Stat label="Completed" value={analyses.isLoading || analyses.isLoadingError ? "—" : String(completed)} />
        <Stat label="Latest score" value={latest?.overallScore != null ? String(latest.overallScore) : "—"} caption={latest ? scoreLabel(latest.overallScore) : undefined} highlight />
      </View>

      <Card>
        <View style={styles.cardHeader}>
          <AppText variant="heading" header>Applications</AppText>
          <Pressable accessibilityRole="link" onPress={() => router.navigate("/applications")} hitSlop={8}>
            <Text style={[styles.link, { color: colors.brand }]}>View all</Text>
          </Pressable>
        </View>
        {jobs.isLoading ? <LoadingState message="Loading applications..." /> : jobs.isLoadingError ? (
          <ErrorState message="Could not load your applications." onRetry={() => void jobs.refetch()} retrying={jobs.isFetching} />
        ) : allJobs.length === 0 ? (
          <AppText variant="muted">Save a job to start tracking your applications.</AppText>
        ) : (
          <>
            <View style={styles.stageGrid}>
              {SUMMARY_STAGES.map((stage) => (
                <Pressable
                  key={stage.value}
                  accessibilityRole="button"
                  accessibilityLabel={`${stage.label}: ${allJobs.filter((job) => job.applicationStatus === stage.value).length}`}
                  onPress={() => router.navigate({ pathname: "/applications", params: { stage: stage.value } })}
                  style={[styles.stageCell, { backgroundColor: colors.surfaceMuted }]}
                >
                  <AppText variant="small">{stage.label}</AppText>
                  <Text style={[styles.stageCount, { color: colors.foreground }]}>
                    {allJobs.filter((job) => job.applicationStatus === stage.value).length}
                  </Text>
                </Pressable>
              ))}
            </View>
            {due.length > 0 ? (
              <View style={{ gap: spacing.sm }}>
                <View style={styles.dueHeader}>
                  <Feather name="bell" size={15} color={colors.warning} />
                  <AppText variant="label">Follow-ups due</AppText>
                </View>
                {due.slice(0, 3).map((job) => (
                  <ListRow
                    key={job.id}
                    title={`${job.title}${job.company ? ` at ${job.company}` : ""}`}
                    subtitle={job.followUpAt && job.followUpAt.slice(0, 10) < today ? `Overdue · ${formatDateOnly(job.followUpAt)}` : "Today"}
                    onPress={() => router.push({ pathname: "/jobs/[jobId]", params: { jobId: job.id } })}
                  />
                ))}
              </View>
            ) : null}
          </>
        )}
      </Card>

      <Card>
        <View style={styles.cardHeader}>
          <AppText variant="heading" header>Recent checks</AppText>
          <Pressable accessibilityRole="link" onPress={() => router.navigate("/checks")} hitSlop={8}>
            <Text style={[styles.link, { color: colors.brand }]}>View all</Text>
          </Pressable>
        </View>
        {analyses.isLoading ? <LoadingState message="Loading your checks..." /> : analyses.isLoadingError ? (
          <ErrorState message="Could not load recent checks." onRetry={() => void analyses.refetch()} retrying={analyses.isFetching} />
        ) : analyses.data?.length ? (
          analyses.data.slice(0, 4).map((analysis, index) => (
            <View key={analysis.id}>
              {index > 0 ? <Divider /> : null}
              <ListRow
                icon="crosshair"
                title={analysis.jobDescription?.title ?? "Job match"}
                subtitle={`${analysis.resume?.name ?? "Resume"} · ${formatDate(analysis.createdAt)}`}
                right={analysis.status === "COMPLETED"
                  ? <Text style={[styles.score, { color: colors.foreground }]}>{analysis.overallScore ?? "—"}</Text>
                  : <Badge label={analysis.status.toLowerCase()} />}
                onPress={() => router.push({ pathname: "/ats/[analysisId]", params: { analysisId: analysis.id } })}
              />
            </View>
          ))
        ) : (
          <View style={{ gap: spacing.md }}>
            <AppText variant="muted">Your first insight is waiting. Compare a resume with a job description to see your match score.</AppText>
            <Button label="Start a check" size="sm" onPress={() => router.push("/ats/new")} style={{ alignSelf: "flex-start" }} />
          </View>
        )}
      </Card>
    </Screen>
  );
}

function Stat({ label, value, caption, highlight = false }: { label: string; value: string; caption?: string; highlight?: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}${caption ? `, ${caption}` : ""}`}
      style={[styles.stat, { backgroundColor: highlight ? colors.accent : colors.card, borderColor: highlight ? colors.ring : colors.border }]}
    >
      <Text style={[styles.statLabel, { color: highlight ? colors.accentForeground : colors.mutedForeground }]}>{label}</Text>
      <Text style={[styles.statValue, { color: highlight ? colors.accentForeground : colors.foreground }]}>{value}</Text>
      {caption ? <Text style={[styles.statCaption, { color: colors.accentForeground }]} numberOfLines={1}>{caption}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", gap: spacing.md },
  stats: { flexDirection: "row", gap: spacing.sm },
  stat: { flex: 1, borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, gap: 2 },
  statLabel: { fontFamily: fonts.medium, fontSize: 12 },
  statValue: { fontFamily: fonts.bold, fontSize: 26 },
  statCaption: { fontFamily: fonts.medium, fontSize: 11 },
  cardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  link: { fontFamily: fonts.semibold, fontSize: 14 },
  stageGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  stageCell: { flexBasis: "47%", flexGrow: 1, borderRadius: radius.md, padding: spacing.md },
  stageCount: { fontFamily: fonts.bold, fontSize: 24, marginTop: 2 },
  dueHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  score: { fontFamily: fonts.bold, fontSize: 18 }
});
