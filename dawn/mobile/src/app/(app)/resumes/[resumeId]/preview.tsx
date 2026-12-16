import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { ResumeWebView } from "@/components/resume-web-view";
import { ErrorState, LoadingState, Notice, Screen } from "@/components/ui";
import { dawnApi, queryKeys } from "@/lib/dawn-api";
import { useSharePdf } from "@/lib/use-share-pdf";
import { spacing, useTheme } from "@/theme";

export default function ResumePreviewScreen() {
  const { resumeId } = useLocalSearchParams<{ resumeId: string }>();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const resume = useQuery({ queryKey: queryKeys.builderResume(resumeId), queryFn: () => dawnApi.getBuilderResume(resumeId) });
  // The address holds a key that works for two minutes, so each visit gets a new one and it is never saved.
  const page = useQuery({
    queryKey: ["resume-print-url", resumeId],
    queryFn: () => dawnApi.getResumePrintUrl(resumeId),
    gcTime: 0,
    staleTime: Infinity,
    meta: { saveOnPhone: false }
  });
  const pdf = useSharePdf(resumeId);

  if (page.isLoading) return <Screen><LoadingState message="Preparing your preview..." /></Screen>;
  if (!page.data) {
    return <Screen><ErrorState message="The preview needs a connection. Check yours and try again." onRetry={() => void page.refetch()} retrying={page.isFetching} /></Screen>;
  }
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ResumeWebView key={page.data} url={page.data} onRetry={() => void page.refetch()} />
      <View style={{ padding: spacing.lg, paddingBottom: spacing.lg + insets.bottom, gap: spacing.md, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border }}>
        {pdf.error ? <Notice tone="danger" icon="alert-triangle">{pdf.error}</Notice> : null}
        <Button label="Share PDF" icon="share-2" loading={pdf.sharing} onPress={() => pdf.share(resume.data?.name ?? "Resume")} />
      </View>
    </View>
  );
}
