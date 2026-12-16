import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/button";
import { DateField } from "@/components/date-field";
import { FollowUpBadge } from "@/components/follow-up-badge";
import { SelectField, type SelectOption } from "@/components/select-field";
import { TextField } from "@/components/text-field";
import { AppText, Card, ErrorState, LoadingState, Notice, Screen } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { applicationSummary, dateOnly, followUpState, localToday, STAGES, stageLabel } from "@/lib/applications";
import { confirmAction } from "@/lib/confirm";
import { dawnApi, queryKeys } from "@/lib/dawn-api";
import { formatDate } from "@/lib/format";
import type { ApplicationEvent, ApplicationStatus, ApplicationUpdate, JobDescription, ResumeSummary } from "@/lib/types";
import { fonts, spacing, useTheme } from "@/theme";

const DESCRIPTION_PREVIEW_LENGTH = 320;

export default function ApplicationScreen() {
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  const queryClient = useQueryClient();
  const detail = useQuery({ queryKey: queryKeys.job(jobId), queryFn: () => dawnApi.getJob(jobId) });
  const [promptForResume, setPromptForResume] = useState(false);

  /** Shows a saved change here and in the Applications list without waiting for a reload. */
  function replaceJob(updated: JobDescription) {
    queryClient.setQueryData<{ job: JobDescription; events: ApplicationEvent[] }>(queryKeys.job(updated.id), (current) =>
      current ? { ...current, job: updated } : current);
    queryClient.setQueryData<JobDescription[]>(queryKeys.jobs, (current) => current?.map((item) => item.id === updated.id ? updated : item));
    void queryClient.invalidateQueries({ queryKey: queryKeys.job(updated.id) });
  }

  const changeStage = useMutation({
    mutationFn: ({ job, status }: { job: JobDescription; status: ApplicationStatus }) => dawnApi.updateApplication(job.id, {
      status,
      // Record the applied date as today on this device, not the server's date.
      ...(status === "APPLIED" && !job.appliedAt ? { appliedAt: localToday() } : {})
    }),
    onSuccess: (updated, { status }) => {
      replaceJob(updated);
      if (status === "APPLIED" && !updated.sentResumeId) setPromptForResume(true);
    }
  });

  const remove = useMutation({
    mutationFn: () => dawnApi.deleteJob(jobId),
    onSuccess: async () => {
      queryClient.setQueryData<JobDescription[]>(queryKeys.jobs, (current) => current?.filter((job) => job.id !== jobId));
      queryClient.removeQueries({ queryKey: queryKeys.job(jobId) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.jobs });
      router.back();
    }
  });

  if (detail.isLoading) return <Screen><LoadingState message="Loading this application..." /></Screen>;
  if (detail.isError || !detail.data) {
    return <Screen><ErrorState message="This application could not be loaded." onRetry={() => void detail.refetch()} retrying={detail.isFetching} /></Screen>;
  }

  const { job, events } = detail.data;

  async function confirmRemove() {
    const confirmed = await confirmAction(
      "Remove this job?",
      `“${job.title}”, its application details, and checks that used this job will be removed.`,
      "Remove job"
    );
    if (confirmed) remove.mutate();
  }

  return (
    <Screen refreshing={detail.isRefetching} onRefresh={() => void detail.refetch()}>
      <View style={{ gap: spacing.xs }}>
        <AppText variant="title" header>{job.title}</AppText>
        <AppText variant="muted">{job.company || "Company not specified"}</AppText>
      </View>
      {job.bestCheck || followUpState(job) ? <View style={styles.row}>
        <FollowUpBadge job={job} />
        {job.bestCheck ? (
          <Button
            label={`Best match ${job.bestCheck.score}`}
            size="sm"
            variant="secondary"
            icon="crosshair"
            onPress={() => router.push({ pathname: "/ats/[analysisId]", params: { analysisId: job.bestCheck!.analysisId } })}
          />
        ) : null}
      </View> : null}
      <AppText variant="small">{applicationSummary(job)}</AppText>

      <Card>
        <SelectField
          label="Stage"
          value={job.applicationStatus}
          options={STAGES}
          disabled={changeStage.isPending}
          onChange={(status) => changeStage.mutate({ job, status: status as ApplicationStatus })}
        />
        {changeStage.error ? <Notice tone="danger">{changeStage.error instanceof ApiError ? changeStage.error.message : "Could not change the stage."}</Notice> : null}
      </Card>

      <ApplicationForm key={job.id} job={job} promptForResume={promptForResume} onSaved={replaceJob} />

      <Button
        label="Check a resume against this job"
        icon="crosshair"
        variant="secondary"
        onPress={() => router.push({ pathname: "/ats/new", params: { jobId: job.id } })}
      />

      <JobDescriptionCard text={job.sourceText} />

      <Card>
        <AppText variant="heading" header>Timeline</AppText>
        <View style={{ gap: spacing.sm }}>
          {events.map((event) => <TimelineItem key={event.id} label={stageLabel(event.toStatus)} date={event.createdAt} />)}
          <TimelineItem label="Saved" date={job.createdAt} />
        </View>
      </Card>

      {remove.error ? <Notice tone="danger">{remove.error instanceof ApiError ? remove.error.message : "Could not remove this job."}</Notice> : null}
      <Button label="Remove job" icon="trash-2" variant="danger" loading={remove.isPending} onPress={() => void confirmRemove()} />
    </Screen>
  );
}

function ApplicationForm({ job, promptForResume, onSaved }: {
  job: JobDescription;
  promptForResume: boolean;
  onSaved: (job: JobDescription) => void;
}) {
  const [appliedAt, setAppliedAt] = useState(job.appliedAt ? dateOnly(job.appliedAt) : "");
  const [followUpAt, setFollowUpAt] = useState(job.followUpAt ? dateOnly(job.followUpAt) : "");
  const [notes, setNotes] = useState(job.applicationNotes ?? "");
  const [sentResumeId, setSentResumeId] = useState(job.sentResumeId ?? "");
  const [saved, setSaved] = useState(false);
  // Moving the stage to Applied fills in the applied date on the server; show it here so saving keeps it.
  useEffect(() => {
    if (job.appliedAt) setAppliedAt(dateOnly(job.appliedAt));
  }, [job.appliedAt]);
  const uploads = useQuery({ queryKey: queryKeys.resumes, queryFn: dawnApi.listResumes });
  const builderResumes = useQuery({ queryKey: queryKeys.builderResumes, queryFn: dawnApi.listBuilderResumes });

  const save = useMutation({
    mutationFn: () => {
      const input: ApplicationUpdate = {
        appliedAt: appliedAt || null,
        followUpAt: followUpAt || null,
        notes: notes.trim() || null
      };
      // Only send the resume when it changed, so an unchanged choice doesn't save another version.
      if (sentResumeId !== (job.sentResumeId ?? "")) input.sentResumeId = sentResumeId || null;
      return dawnApi.updateApplication(job.id, input);
    },
    onSuccess: (updated) => {
      onSaved(updated);
      setSaved(true);
    }
  });

  function edit<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setSaved(false);
      save.reset();
    };
  }

  const resumeOptions: SelectOption[] = [
    { value: "", label: "Not recorded" },
    ...resumeChoices(builderResumes.data, "Built in dawn"),
    ...resumeChoices(uploads.data?.filter((resume) => resume.sourceType === "IMPORTED"), "Uploaded")
  ];

  return (
    <Card>
      <AppText variant="heading" header>Details</AppText>
      {promptForResume && !job.sentResumeId ? (
        <Notice icon="info">Which resume did you send? Recording it keeps the exact version, even if you edit the resume later.</Notice>
      ) : null}
      <View style={{ gap: spacing.xs }}>
        <SelectField label="Resume sent" value={sentResumeId} options={resumeOptions} onChange={edit(setSentResumeId)} />
        {job.sentResume && job.sentResumeVersion ? <AppText variant="small">Saved as version {job.sentResumeVersion.versionNumber}.</AppText> : null}
      </View>
      <DateField label="Applied on" value={appliedAt} onChange={edit(setAppliedAt)} />
      <DateField label="Follow up on" value={followUpAt} onChange={edit(setFollowUpAt)} />
      <TextField
        label="Notes"
        value={notes}
        onChangeText={edit(setNotes)}
        maxLength={5000}
        placeholder="Contact name, interview times, what was discussed..."
        multiline
        style={{ minHeight: 110 }}
      />
      {save.error ? <Notice tone="danger">{save.error instanceof ApiError ? save.error.message : "Could not save this application."}</Notice> : null}
      {saved ? <Notice icon="check">Saved.</Notice> : null}
      <Button label="Save details" loading={save.isPending} onPress={() => save.mutate()} />
    </Card>
  );
}

function resumeChoices(resumes: ResumeSummary[] | undefined, group: string): SelectOption[] {
  return (resumes ?? []).map((resume) => ({ value: resume.id, label: resume.name, group }));
}

function JobDescriptionCard({ text }: { text: string }) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const long = text.length > DESCRIPTION_PREVIEW_LENGTH;
  return (
    <Card>
      <AppText variant="heading" header>Job description</AppText>
      <AppText variant="body">{expanded || !long ? text : `${text.slice(0, DESCRIPTION_PREVIEW_LENGTH).trimEnd()}…`}</AppText>
      {long ? (
        <Pressable accessibilityRole="button" onPress={() => setExpanded((current) => !current)} hitSlop={8}>
          <Text style={[styles.link, { color: colors.brand }]}>{expanded ? "Show less" : "Show the full description"}</Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

function TimelineItem({ label, date }: { label: string; date: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.timelineItem}>
      <View style={[styles.dot, { backgroundColor: colors.brand }]} />
      <Text style={[styles.timelineLabel, { color: colors.foreground }]}>{label}</Text>
      <Text style={[styles.timelineDate, { color: colors.mutedForeground }]}>{formatDate(date)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm },
  link: { fontFamily: fonts.semibold, fontSize: 14 },
  timelineItem: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  timelineLabel: { fontFamily: fonts.medium, fontSize: 15 },
  timelineDate: { fontFamily: fonts.regular, fontSize: 14 }
});
