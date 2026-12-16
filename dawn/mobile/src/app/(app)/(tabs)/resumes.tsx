import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { View } from "react-native";
import { AppText, Card, Divider, EmptyState, ErrorState, ListRow, LoadingState, PageHeader, Screen } from "@/components/ui";
import { dawnApi, queryKeys } from "@/lib/dawn-api";
import { formatDate } from "@/lib/format";
import { templateName } from "@/lib/resume-edit";
import type { ResumeSummary } from "@/lib/types";
import { spacing } from "@/theme";

export default function ResumesScreen() {
  const built = useQuery({ queryKey: queryKeys.builderResumes, queryFn: dawnApi.listBuilderResumes });
  const uploads = useQuery({ queryKey: queryKeys.resumes, queryFn: dawnApi.listResumes });

  return (
    <Screen
      tab
      refreshing={built.isRefetching || uploads.isRefetching}
      onRefresh={() => {
        void built.refetch();
        void uploads.refetch();
      }}
    >
      <PageHeader eyebrow="Resumes" title="Your resumes" description="Preview, share, and make quick edits." />

      <View style={{ gap: spacing.md }}>
        <AppText variant="heading" header>Built in dawn</AppText>
        {built.isLoading ? <LoadingState message="Loading your resumes..." /> : built.isLoadingError ? (
          <ErrorState message="Could not load your resumes." onRetry={() => void built.refetch()} retrying={built.isFetching} />
        ) : built.data?.length ? (
          <ResumeList
            resumes={built.data}
            detail={(resume) => `${templateName(resume.templateKey)} template · Edited ${formatDate(resume.updatedAt)}`}
            onOpen={(resume) => router.push({ pathname: "/resumes/[resumeId]", params: { resumeId: resume.id } })}
          />
        ) : (
          <EmptyState icon="file-text" title="No resumes yet" description="Build your first resume on the dawn website. It will appear here to preview, share, and edit." />
        )}
      </View>

      <View style={{ gap: spacing.md }}>
        <AppText variant="heading" header>Uploaded</AppText>
        {uploads.isLoading ? <LoadingState message="Loading your uploads..." /> : uploads.isLoadingError ? (
          <ErrorState message="Could not load your uploads." onRetry={() => void uploads.refetch()} retrying={uploads.isFetching} />
        ) : uploads.data?.length ? (
          <ResumeList
            resumes={uploads.data}
            detail={(resume) => `Uploaded ${formatDate(resume.createdAt)}`}
            onOpen={(resume) => router.push({ pathname: "/uploads/[uploadId]", params: { uploadId: resume.id } })}
          />
        ) : <Card><AppText variant="muted">Resumes you upload for a check appear here.</AppText></Card>}
      </View>
    </Screen>
  );
}

function ResumeList({ resumes, detail, onOpen }: { resumes: ResumeSummary[]; detail: (resume: ResumeSummary) => string; onOpen: (resume: ResumeSummary) => void }) {
  return (
    <Card style={{ gap: 0 }}>
      {resumes.map((resume, index) => (
        <View key={resume.id}>
          {index > 0 ? <Divider /> : null}
          <ListRow icon="file-text" title={resume.name} subtitle={detail(resume)} accessibilityLabel={`${resume.name}, ${detail(resume)}`} onPress={() => onOpen(resume)} />
        </View>
      ))}
    </Card>
  );
}
