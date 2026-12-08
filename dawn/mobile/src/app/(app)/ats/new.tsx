import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Button } from "@/components/button";
import { ResumePicker } from "@/components/resume-picker";
import { SelectField } from "@/components/select-field";
import { TextField } from "@/components/text-field";
import { AppText, Card, Notice, Screen, Segmented } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { MIN_JOB_DESCRIPTION_LENGTH } from "@/lib/applications";
import { dawnApi, queryKeys } from "@/lib/dawn-api";
import { spacing } from "@/theme";

/** Start an ATS check: choose a resume, choose or paste a job, then run it. Like the web ATS Checker page. */
export default function NewAtsCheckScreen() {
  const params = useLocalSearchParams<{ resumeId?: string; jobId?: string }>();
  const queryClient = useQueryClient();
  const [resumeId, setResumeId] = useState(params.resumeId ?? "");
  const [jobId, setJobId] = useState(params.jobId ?? "");
  const [jobMode, setJobMode] = useState<"saved" | "new">("saved");
  const [jobTitle, setJobTitle] = useState("");
  const [jobCompany, setJobCompany] = useState("");
  const [jobText, setJobText] = useState("");
  const jobs = useQuery({ queryKey: queryKeys.jobs, queryFn: dawnApi.listJobs });

  const createJob = useMutation({
    mutationFn: () => dawnApi.createJob({ title: jobTitle.trim(), company: jobCompany.trim() || undefined, sourceText: jobText }),
    onSuccess: async (job) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.jobs });
      setJobId(job.id);
      setJobMode("saved");
      setJobTitle("");
      setJobCompany("");
      setJobText("");
    }
  });

  const start = useMutation({
    mutationFn: () => dawnApi.createAnalysis(resumeId, jobId),
    onSuccess: (analysis) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.analyses });
      router.replace({ pathname: "/ats/[analysisId]", params: { analysisId: analysis.id } });
    }
  });

  const selectedJob = jobs.data?.find((job) => job.id === jobId);

  return (
    <Screen>
      <AppText variant="muted">Review what dawn can read, then compare it with a real job description. Your original file stays unchanged.</AppText>

      <Card>
        <AppText variant="heading" header>1. Choose a resume</AppText>
        <ResumePicker includeBuilder value={resumeId} onChange={(id) => { setResumeId(id); start.reset(); }} />
      </Card>

      <Card>
        <AppText variant="heading" header>2. Add the target role</AppText>
        <Segmented
          label="Where the job comes from"
          value={jobMode}
          onChange={setJobMode}
          options={[{ value: "saved", label: "Saved jobs" }, { value: "new", label: "Paste a job" }]}
        />
        {jobMode === "saved" ? (
          <View style={{ gap: spacing.xs }}>
            <SelectField
              label="Job description"
              value={jobId}
              placeholder={jobs.data?.length ? "Choose a saved job" : "No saved jobs yet"}
              disabled={!jobs.data?.length}
              options={(jobs.data ?? []).map((job) => ({ value: job.id, label: job.title, description: job.company ?? undefined }))}
              onChange={(id) => { setJobId(id); start.reset(); }}
            />
            {selectedJob ? <AppText variant="small">{selectedJob.sourceText.length.toLocaleString()} characters saved for comparison.</AppText> : null}
          </View>
        ) : (
          <View style={{ gap: spacing.lg }}>
            <TextField label="Role title" value={jobTitle} onChangeText={setJobTitle} placeholder="Senior product engineer" />
            <TextField label="Company (optional)" value={jobCompany} onChangeText={setJobCompany} placeholder="Bright Pixel" />
            <TextField
              label="Job description"
              value={jobText}
              onChangeText={(text) => { setJobText(text); createJob.reset(); }}
              placeholder="Paste the responsibilities, qualifications, and skills..."
              multiline
              hint="A complete description produces a more useful comparison."
            />
            {createJob.error ? <Notice tone="danger">{createJob.error instanceof ApiError ? createJob.error.message : "Could not save this job description."}</Notice> : null}
            <Button
              label="Save job description"
              variant="secondary"
              loading={createJob.isPending}
              disabled={!jobTitle.trim() || jobText.trim().length < MIN_JOB_DESCRIPTION_LENGTH}
              onPress={() => createJob.mutate()}
            />
          </View>
        )}
      </Card>

      <Card tone="dark">
        <AppText variant="subheading" style={{ color: "#5EEAD4" }}>3. Run the ATS check</AppText>
        <AppText variant="small" style={{ color: "#CBD5E1" }}>
          The result includes score evidence, gaps, and prioritized next actions.
        </AppText>
        {start.error ? <Notice tone="danger">{start.error instanceof ApiError ? start.error.message : "Could not start the analysis."}</Notice> : null}
        <Button
          label="Check my resume"
          icon="arrow-right"
          loading={start.isPending}
          disabled={!resumeId || !jobId}
          onPress={() => start.mutate()}
        />
      </Card>
    </Screen>
  );
}
