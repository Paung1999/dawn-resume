import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { Button } from "@/components/button";
import { AppText, Card, ErrorState, LoadingState, Screen } from "@/components/ui";
import { dawnApi, queryKeys } from "@/lib/dawn-api";
import { formatBytes, plural } from "@/lib/format";
import { spacing } from "@/theme";

/** An uploaded resume: what dawn read from it, and the checks it can be used for. */
export default function UploadScreen() {
  const { uploadId } = useLocalSearchParams<{ uploadId: string }>();
  const preview = useQuery({ queryKey: queryKeys.resumePreview(uploadId), queryFn: () => dawnApi.getResumePreview(uploadId) });

  if (preview.isLoading) return <Screen><LoadingState message="Loading this resume..." /></Screen>;
  if (!preview.data) {
    return <Screen><ErrorState message="This resume could not be loaded." onRetry={() => void preview.refetch()} retrying={preview.isFetching} /></Screen>;
  }

  const { resume, file, preview: { text } } = preview.data;
  return (
    <Screen refreshing={preview.isRefetching} onRefresh={() => void preview.refetch()}>
      <View style={{ gap: spacing.xs }}>
        <AppText variant="title" header>{resume.name}</AppText>
        {file ? <AppText variant="muted">{file.format} · {formatBytes(file.sizeBytes)}{file.pageCount ? ` · ${plural(file.pageCount, "page")}` : ""}</AppText> : null}
      </View>
      <Button label="Check against a job" icon="crosshair" onPress={() => router.push({ pathname: "/ats/new", params: { resumeId: uploadId } })} />
      <Button label="Check resume health" icon="activity" variant="secondary" onPress={() => router.push({ pathname: "/resume-check/new", params: { resumeId: uploadId } })} />
      <Card>
        <AppText variant="heading" header>What dawn can read</AppText>
        <AppText variant="small">To edit this resume, import it to the Builder on the dawn website.</AppText>
        <AppText variant="body">{text.trim() || "No readable text was found in this file."}</AppText>
      </Card>
    </Screen>
  );
}
