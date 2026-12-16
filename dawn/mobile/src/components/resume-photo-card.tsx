import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Image, StyleSheet, View } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { ApiError } from "@/lib/api";
import { base64ToBytes, bytesToBase64 } from "@/lib/bytes";
import { confirmAction } from "@/lib/confirm";
import { dawnApi, queryKeys } from "@/lib/dawn-api";
import { TEMPLATES, templateName } from "@/lib/resume-edit";
import { radius, spacing, useTheme } from "@/theme";
import { Button } from "./button";
import { AppText, Card, Notice } from "./ui";

/** Same output as the web app: a square JPEG of at most 512 px. The API refuses photos smaller than 64 px. */
const PHOTO_SIZE = 512;
const PHOTO_MIN_SIZE = 64;

/**
 * Lets the user choose and crop a photo, then re-encodes it. Re-encoding drops the file's metadata, such as the place
 * a phone camera records, so none of it is uploaded. Resolves null when the user cancels.
 */
async function choosePhoto(): Promise<Uint8Array | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 1, exif: false });
  if (result.canceled || !result.assets[0]) return null;
  const { uri, width, height } = result.assets[0];
  const side = Math.min(width, height);
  if (side < PHOTO_MIN_SIZE) throw new ApiError(422, "PHOTO_TOO_SMALL", `Choose an image at least ${PHOTO_MIN_SIZE} pixels wide and tall.`);

  const image = ImageManipulator.manipulate(uri);
  // Some phones skip the crop step. Faces are usually in the upper part of a portrait photo, so crop nearer the top.
  if (width !== height) image.crop({ originX: Math.floor((width - side) / 2), originY: Math.floor((height - side) * 0.25), width: side, height: side });
  if (side > PHOTO_SIZE) image.resize({ width: PHOTO_SIZE, height: PHOTO_SIZE });
  const saved = await (await image.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.88, base64: true });
  return base64ToBytes(saved.base64!);
}

export function ResumePhotoCard({ resumeId, templateKey }: { resumeId: string; templateKey: string }) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const key = queryKeys.resumePhoto(resumeId);
  const photo = useQuery({
    queryKey: key,
    queryFn: async () => {
      const bytes = await dawnApi.getResumePhoto(resumeId);
      return bytes?.length ? `data:image/jpeg;base64,${bytesToBase64(bytes)}` : null;
    },
    meta: { saveOnPhone: false }
  });

  const change = useMutation({
    mutationFn: async () => {
      const jpeg = await choosePhoto();
      if (!jpeg) return;
      await dawnApi.uploadResumePhoto(resumeId, jpeg);
      queryClient.setQueryData(key, `data:image/jpeg;base64,${bytesToBase64(jpeg)}`);
    }
  });
  const remove = useMutation({
    mutationFn: async () => {
      if (!(await confirmAction("Remove this photo?", "It will no longer appear on this resume.", "Remove photo"))) return;
      await dawnApi.deleteResumePhoto(resumeId);
      queryClient.setQueryData(key, null);
    }
  });

  const supported = Boolean(TEMPLATES[templateKey]?.supportsPhoto);
  const error = change.error ?? remove.error;

  // Photos aren't saved for offline reading. Without one to show, don't suggest that the resume has none.
  if (photo.data === undefined) {
    return (
      <Card>
        <AppText variant="heading" header>Profile photo</AppText>
        <AppText variant="small">{photo.isLoadingError ? "The photo can't be loaded right now." : "Loading the photo..."}</AppText>
      </Card>
    );
  }

  return (
    <Card>
      <AppText variant="heading" header>Profile photo</AppText>
      <View style={styles.row}>
        {photo.data ? (
          <Image source={{ uri: photo.data }} accessibilityLabel="Your profile photo" style={styles.photo} />
        ) : (
          <View style={[styles.photo, styles.empty, { backgroundColor: colors.muted }]}><Feather name="user" size={28} color={colors.mutedForeground} /></View>
        )}
        <View style={{ flex: 1, gap: spacing.sm }}>
          <Button label={photo.data ? "Change photo" : "Add a photo"} size="sm" variant="secondary" icon="image" loading={change.isPending} onPress={() => { remove.reset(); change.mutate(); }} />
          {photo.data ? <Button label="Remove photo" size="sm" variant="ghost" loading={remove.isPending} onPress={() => { change.reset(); remove.mutate(); }} /> : null}
        </View>
      </View>
      <AppText variant="small">
        {supported ? `The ${templateName(templateKey)} template shows a photo beside your details.` : `The ${templateName(templateKey)} template doesn't show a photo. Choose another template on the web to use one.`}
      </AppText>
      {error ? <Notice tone="danger" icon="alert-triangle">{error instanceof ApiError ? error.message : "The photo could not be updated. Try another image."}</Notice> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  photo: { width: 84, height: 84, borderRadius: radius.lg },
  empty: { alignItems: "center", justifyContent: "center" }
});
