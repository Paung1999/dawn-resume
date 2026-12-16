import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/button";
import { FollowUpBadge } from "@/components/follow-up-badge";
import { AppText, Badge, Card, Chips, EmptyState, ErrorState, LoadingState, PageHeader, Screen } from "@/components/ui";
import { applicationSummary, FILTERS, filterApplications, localToday, stageLabel, type ApplicationFilter } from "@/lib/applications";
import { dawnApi, queryKeys } from "@/lib/dawn-api";
import type { JobDescription } from "@/lib/types";
import { fonts, spacing, useTheme } from "@/theme";

function isFilter(value: unknown): value is ApplicationFilter {
  return FILTERS.some((option) => option.value === value);
}

export default function ApplicationsScreen() {
  const params = useLocalSearchParams<{ stage?: string }>();
  const [filter, setFilter] = useState<ApplicationFilter>(isFilter(params.stage) ? params.stage : "all");
  const jobs = useQuery({ queryKey: queryKeys.jobs, queryFn: dawnApi.listJobs });

  // The Home tab's stage counts open this tab on a stage.
  useEffect(() => {
    if (isFilter(params.stage)) setFilter(params.stage);
  }, [params.stage]);

  const all = jobs.data ?? [];
  const today = localToday();
  const visible = filterApplications(all, filter, today);
  const filterLabel = FILTERS.find((option) => option.value === filter)?.label ?? "All";

  return (
    <Screen tab refreshing={jobs.isRefetching} onRefresh={() => void jobs.refetch()}>
      <PageHeader
        eyebrow="Job search"
        title="Applications"
        description="Save the jobs you're interested in, then track each one from first look to offer."
      />
      <Button label="Add job" icon="plus" onPress={() => router.push("/jobs/new")} style={{ alignSelf: "flex-start" }} />

      {jobs.isLoading ? <LoadingState message="Loading applications..." /> : jobs.isLoadingError ? (
        <ErrorState message="Could not load your applications." onRetry={() => void jobs.refetch()} retrying={jobs.isFetching} />
      ) : all.length === 0 ? (
        <EmptyState
          icon="briefcase"
          title="No jobs saved yet"
          description="Save a job to check your resume against it and track your application."
          action={<Button label="Add a job" size="sm" onPress={() => router.push("/jobs/new")} />}
        />
      ) : (
        <>
          <Chips
            label="Filter applications by stage"
            value={filter}
            onChange={setFilter}
            options={FILTERS.map((option) => {
              const count = all.filter((job) => option.matches(job, today)).length;
              return { value: option.value, label: option.label, count, attention: option.value === "followups" && count > 0 };
            })}
          />
          {visible.length ? (
            <View style={{ gap: spacing.md }} accessibilityLabel={`${filterLabel} applications`}>
              {visible.map((job) => <ApplicationCard key={job.id} job={job} />)}
            </View>
          ) : (
            <Card><AppText variant="muted" style={{ textAlign: "center" }}>No applications in this stage.</AppText></Card>
          )}
        </>
      )}
    </Screen>
  );
}

function ApplicationCard({ job }: { job: JobDescription }) {
  const { colors } = useTheme();
  return (
    <Card
      onPress={() => router.push({ pathname: "/jobs/[jobId]", params: { jobId: job.id } })}
      accessibilityLabel={`${job.title}${job.company ? ` at ${job.company}` : ""}, ${stageLabel(job.applicationStatus)}`}
    >
      <View style={styles.top}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="subheading">{job.title}</AppText>
          <AppText variant="small">{job.company || "Company not specified"}</AppText>
        </View>
        {job.bestCheck ? (
          <View style={[styles.match, { backgroundColor: colors.accent, borderColor: colors.ring }]}>
            <Text style={[styles.matchText, { color: colors.accentForeground }]}>Match {job.bestCheck.score}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.badges}>
        <Badge label={stageLabel(job.applicationStatus)} tone={job.applicationStatus === "OFFER" ? "brand" : "neutral"} />
        <FollowUpBadge job={job} />
      </View>
      <AppText variant="small">{applicationSummary(job)}</AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  match: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  matchText: { fontFamily: fonts.medium, fontSize: 12 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }
});
