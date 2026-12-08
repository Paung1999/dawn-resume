import { useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { AppText, Notice, Screen } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { MIN_JOB_DESCRIPTION_LENGTH } from "@/lib/applications";
import { dawnApi, queryKeys } from "@/lib/dawn-api";
import { spacing } from "@/theme";

export default function NewJobScreen() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [sourceText, setSourceText] = useState("");

  const create = useMutation({
    mutationFn: () => dawnApi.createJob({ title: title.trim(), company: company.trim() || undefined, sourceText }),
    onSuccess: async (job) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.jobs });
      router.replace({ pathname: "/jobs/[jobId]", params: { jobId: job.id } });
    }
  });

  const canSave = title.trim().length > 0 && sourceText.trim().length >= MIN_JOB_DESCRIPTION_LENGTH && !create.isPending;

  return (
    <Screen>
      <AppText variant="muted">Paste the full job description for the most useful checks.</AppText>
      <View style={{ gap: spacing.lg }}>
        <TextField label="Role title" value={title} onChangeText={(text) => { setTitle(text); create.reset(); }} placeholder="Senior product engineer" returnKeyType="next" />
        <TextField label="Company (optional)" value={company} onChangeText={setCompany} placeholder="Bright Pixel" returnKeyType="next" />
        <TextField
          label="Job description"
          value={sourceText}
          onChangeText={(text) => { setSourceText(text); create.reset(); }}
          placeholder="Paste the responsibilities, qualifications, and skills..."
          multiline
          hint={sourceText.trim().length < MIN_JOB_DESCRIPTION_LENGTH ? `At least ${MIN_JOB_DESCRIPTION_LENGTH} characters.` : `${sourceText.length.toLocaleString()} characters.`}
          style={{ minHeight: 220 }}
        />
      </View>
      {create.error ? <Notice tone="danger" icon="alert-triangle">{create.error instanceof ApiError ? create.error.message : "Could not save the job description."}</Notice> : null}
      <Button label="Save job" loading={create.isPending} disabled={!canSave} onPress={() => create.mutate()} />
    </Screen>
  );
}
