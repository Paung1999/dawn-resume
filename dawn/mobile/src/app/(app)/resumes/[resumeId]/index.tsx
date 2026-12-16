import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { ResumePhotoCard } from "@/components/resume-photo-card";
import { TextField } from "@/components/text-field";
import { AppText, Card, Divider, ErrorState, ListRow, LoadingState, Notice, Screen } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { confirmAction } from "@/lib/confirm";
import { dawnApi, queryKeys } from "@/lib/dawn-api";
import { formatDate, joinWords } from "@/lib/format";
import { RESUME_SECTIONS, sectionSummary, templateName, webOnlySections } from "@/lib/resume-edit";
import type { ResumeSummary } from "@/lib/types";
import { useSharePdf } from "@/lib/use-share-pdf";
import { spacing } from "@/theme";

/** One resume built in dawn: preview, share, edit its sections, and save versions. */
export default function ResumeScreen() {
  const { resumeId } = useLocalSearchParams<{ resumeId: string }>();
  const queryClient = useQueryClient();
  const resume = useQuery({ queryKey: queryKeys.builderResume(resumeId), queryFn: () => dawnApi.getBuilderResume(resumeId) });
  const pdf = useSharePdf(resumeId);
  const remove = useMutation({
    mutationFn: () => dawnApi.deleteBuilderResume(resumeId),
    onSuccess: async () => {
      queryClient.setQueryData<ResumeSummary[]>(queryKeys.builderResumes, (current) => current?.filter((item) => item.id !== resumeId));
      router.back();
      queryClient.removeQueries({ queryKey: queryKeys.builderResume(resumeId) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.builderResumes });
    }
  });

  if (resume.isLoading) return <Screen><LoadingState message="Loading this resume..." /></Screen>;
  if (!resume.data) {
    return <Screen><ErrorState message="This resume could not be loaded." onRetry={() => void resume.refetch()} retrying={resume.isFetching} /></Screen>;
  }

  const { name, content, layout, updatedAt } = resume.data;
  const webOnly = webOnlySections(content);

  return (
    <Screen refreshing={resume.isRefetching} onRefresh={() => void resume.refetch()}>
      <View style={{ gap: spacing.xs }}>
        <AppText variant="title" header>{name}</AppText>
        <AppText variant="muted">{templateName(layout.templateKey)} template · Edited {formatDate(updatedAt)}</AppText>
      </View>

      <View style={styles.actions}>
        <Button label="Preview" icon="eye" style={{ flex: 1 }} onPress={() => router.push({ pathname: "/resumes/[resumeId]/preview", params: { resumeId } })} />
        <Button label="Share PDF" icon="share-2" variant="secondary" style={{ flex: 1 }} loading={pdf.sharing} onPress={() => pdf.share(name)} />
      </View>
      {pdf.error ? <Notice tone="danger" icon="alert-triangle">{pdf.error}</Notice> : null}

      <Card style={{ gap: 0 }}>
        <AppText variant="heading" header style={{ marginBottom: spacing.sm }}>Edit</AppText>
        {RESUME_SECTIONS.map((section, index) => (
          <View key={section.key}>
            {index > 0 ? <Divider /> : null}
            <ListRow
              title={section.label}
              subtitle={sectionSummary(section.key, content)}
              accessibilityLabel={`Edit ${section.label.toLowerCase()}. ${sectionSummary(section.key, content)}`}
              onPress={() => router.push({ pathname: "/resumes/[resumeId]/edit/[section]", params: { resumeId, section: section.key } })}
            />
          </View>
        ))}
        <AppText variant="small" style={{ marginTop: spacing.md }}>
          {webOnly.length ? `This resume also has ${joinWords(webOnly)}. ` : ""}Edit other sections, the template, and the design on the dawn website.
        </AppText>
      </Card>

      <ResumePhotoCard resumeId={resumeId} templateKey={layout.templateKey} />
      <VersionsCard resumeId={resumeId} />

      <Button label="Check against a job" icon="crosshair" variant="secondary" onPress={() => router.push({ pathname: "/ats/new", params: { resumeId } })} />
      {remove.error ? <Notice tone="danger">{remove.error instanceof ApiError ? remove.error.message : "Could not delete this resume."}</Notice> : null}
      <Button
        label="Delete resume"
        icon="trash-2"
        variant="danger"
        loading={remove.isPending}
        onPress={async () => {
          if (await confirmAction("Delete this resume?", `“${name}” will be deleted. This can't be undone.`, "Delete resume")) remove.mutate();
        }}
      />
    </Screen>
  );
}

const VISIBLE_VERSIONS = 5;

function VersionsCard({ resumeId }: { resumeId: string }) {
  const queryClient = useQueryClient();
  const [label, setLabel] = useState("");
  const [showAll, setShowAll] = useState(false);
  const versions = useQuery({ queryKey: queryKeys.builderVersions(resumeId), queryFn: () => dawnApi.listBuilderVersions(resumeId) });
  const save = useMutation({
    mutationFn: () => dawnApi.createBuilderVersion(resumeId, label.trim() || undefined),
    onSuccess: async () => {
      setLabel("");
      await queryClient.invalidateQueries({ queryKey: queryKeys.builderVersions(resumeId) });
    }
  });
  const all = versions.data ?? [];

  return (
    <Card>
      <AppText variant="heading" header>Versions</AppText>
      <AppText variant="small">Save a copy of the resume as it is now, before a bigger change.</AppText>
      <TextField label="Version name (optional)" value={label} maxLength={120} placeholder="Before tailoring" onChangeText={(text) => { setLabel(text); save.reset(); }} />
      {save.error ? <Notice tone="danger">{save.error instanceof ApiError ? save.error.message : "Could not save this version."}</Notice> : save.isSuccess ? <Notice icon="check">Version saved.</Notice> : null}
      <Button label="Save a version" icon="save" variant="secondary" loading={save.isPending} onPress={() => save.mutate()} />
      {versions.isLoading ? <LoadingState message="Loading versions..." /> : versions.isLoadingError ? (
        <ErrorState message="Could not load the versions." onRetry={() => void versions.refetch()} retrying={versions.isFetching} />
      ) : (
        <View>
          {(showAll ? all : all.slice(0, VISIBLE_VERSIONS)).map((version, index) => (
            <View key={version.id}>
              {index > 0 ? <Divider /> : null}
              <ListRow title={`Version ${version.versionNumber}`} subtitle={[version.label, formatDate(version.createdAt)].filter(Boolean).join(" · ")} />
            </View>
          ))}
          {all.length > VISIBLE_VERSIONS ? <Button label={showAll ? "Show fewer" : `See all ${all.length} versions`} size="sm" variant="ghost" onPress={() => setShowAll((current) => !current)} /> : null}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", gap: spacing.md }
});
