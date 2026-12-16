import Feather from "@expo/vector-icons/Feather";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as DocumentPicker from "expo-document-picker";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { ApiError } from "@/lib/api";
import { dawnApi, queryKeys, type PickedFile } from "@/lib/dawn-api";
import { isSupportedResumeFile, UPLOAD_MIME_TYPES } from "@/lib/format";
import { fonts, radius, spacing, useTheme } from "@/theme";
import { SelectField, type SelectOption } from "./select-field";
import { AppText, Notice } from "./ui";

/** Opens the phone's file picker for a PDF, DOCX, or TXT resume. Resolves null when the user cancels. */
async function pickResumeFile(): Promise<PickedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: Object.values(UPLOAD_MIME_TYPES),
    // Android can read the picked file in place, which leaves no copy of the resume behind. (Expo Go also blocks
    // reading the copy.) iOS only allows reading a copy.
    copyToCacheDirectory: Platform.OS !== "android",
    multiple: false
  });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  return { name: asset.name, uri: asset.uri, file: asset.file };
}

/**
 * Step 1 of a check: upload a resume from the phone, or choose a saved one. The ATS check accepts resumes built in
 * dawn too; the Resume Checker only checks uploads.
 */
export function ResumePicker({ value, onChange, includeBuilder }: {
  value: string;
  onChange: (resumeId: string) => void;
  includeBuilder: boolean;
}) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const uploads = useQuery({ queryKey: queryKeys.resumes, queryFn: dawnApi.listResumes });
  const builderResumes = useQuery({ queryKey: queryKeys.builderResumes, queryFn: dawnApi.listBuilderResumes, enabled: includeBuilder });

  const upload = useMutation({
    mutationFn: async () => {
      const picked = await pickResumeFile();
      if (!picked) return null;
      if (!isSupportedResumeFile(picked.name)) {
        throw new ApiError(415, "RESUME_FILE_TYPE_UNSUPPORTED", "Only PDF, DOCX, and TXT resumes are supported.");
      }
      return dawnApi.uploadResume(picked);
    },
    onSuccess: async (result) => {
      if (!result) return;
      await queryClient.invalidateQueries({ queryKey: queryKeys.resumes });
      onChange(result.resume.id);
    }
  });

  const uploaded = (uploads.data ?? []).filter((resume) => resume.sourceType === "IMPORTED");
  const built = includeBuilder ? builderResumes.data ?? [] : [];
  const options: SelectOption[] = [
    ...uploaded.map((resume) => ({ value: resume.id, label: resume.name, group: includeBuilder ? "Uploaded" : undefined })),
    ...built.map((resume) => ({ value: resume.id, label: resume.name, group: "Built in dawn" }))
  ];
  const selected = [...uploaded, ...built].find((resume) => resume.id === value);

  return (
    <View style={{ gap: spacing.md }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Upload a resume from this phone"
        accessibilityHint="PDF, DOCX, or TXT, up to 10 MB"
        accessibilityState={{ busy: upload.isPending, disabled: upload.isPending }}
        disabled={upload.isPending}
        onPress={() => upload.mutate()}
        style={({ pressed }) => [styles.upload, { borderColor: colors.border, backgroundColor: colors.surfaceMuted }, pressed && { opacity: 0.8 }]}
      >
        <View style={[styles.uploadIcon, { backgroundColor: colors.card }]}>
          <Feather name="upload" size={18} color={colors.brand} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.uploadTitle, { color: colors.foreground }]}>{upload.isPending ? "Reading your resume..." : "Upload a resume"}</Text>
          <Text style={[styles.uploadHint, { color: colors.mutedForeground }]}>Maximum 10 MB · PDF, DOCX, TXT</Text>
        </View>
        {upload.isPending ? <ActivityIndicator color={colors.brand} /> : <Feather name="chevron-right" size={18} color={colors.mutedForeground} />}
      </Pressable>

      {upload.error ? (
        <Notice tone="danger" icon="alert-triangle">{upload.error instanceof ApiError ? upload.error.message : "Could not upload this resume."}</Notice>
      ) : null}

      <SelectField
        label={includeBuilder ? "Saved resumes" : "Saved uploads"}
        value={value}
        options={options}
        placeholder={options.length ? "Choose a resume" : "No saved resumes yet"}
        disabled={!options.length}
        onChange={onChange}
      />
      {!includeBuilder && !uploaded.length && !uploads.isLoading ? (
        <AppText variant="small">No uploaded resumes are saved yet. Upload one above to use it here.</AppText>
      ) : null}

      {selected ? (
        <Notice icon="check-circle">
          {`${selected.name} is ready. `}
          {selected.sourceType === "BUILDER" ? "dawn saves a version of this resume as it is checked." : "The original upload stays unchanged."}
        </Notice>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  upload: { flexDirection: "row", alignItems: "center", gap: spacing.md, borderWidth: 2, borderStyle: "dashed", borderRadius: radius.lg, padding: spacing.lg },
  uploadIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  uploadTitle: { fontFamily: fonts.semibold, fontSize: 15 },
  uploadHint: { fontFamily: fonts.regular, fontSize: 12, marginTop: 2 }
});
