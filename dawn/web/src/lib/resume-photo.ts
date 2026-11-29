import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

/** Side of the square JPEG the browser uploads. Large enough for print at the sizes templates use. */
export const PHOTO_OUTPUT_SIZE = 512;
/** Matches MIN_PHOTO_DIMENSION in api/src/modules/resumeBuilder/photo.ts. */
export const PHOTO_MIN_SIZE = 64;
export const PHOTO_MAX_INPUT_BYTES = 15 * 1024 * 1024;
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
const acceptedTypes = new Set(PHOTO_ACCEPT.split(","));

export class PhotoFileError extends Error {}

export const builderPhotoQueryKey = (resumeId: string | undefined) => ["builder-resume-photo", resumeId] as const;

/**
 * Crops a chosen image to a square and re-encodes it as a JPEG of at most 512 px. Re-encoding also drops the file's
 * metadata, such as the GPS position a phone camera records, so none of it is uploaded.
 */
export async function preparePhotoFile(file: File): Promise<Blob> {
  if (!acceptedTypes.has(file.type)) throw new PhotoFileError("Choose a JPEG, PNG, or WebP image.");
  if (file.size > PHOTO_MAX_INPUT_BYTES) throw new PhotoFileError("Choose an image smaller than 15 MB.");

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new PhotoFileError("This image couldn't be read. Try another file.");
  }
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    if (side < PHOTO_MIN_SIZE) throw new PhotoFileError(`Choose an image at least ${PHOTO_MIN_SIZE} pixels wide and tall.`);
    const output = Math.min(PHOTO_OUTPUT_SIZE, side);
    const canvas = document.createElement("canvas");
    canvas.width = output;
    canvas.height = output;
    const context = canvas.getContext("2d");
    if (!context) throw new PhotoFileError("This browser couldn't prepare the photo. Try another browser.");
    // Transparent PNGs would otherwise turn black as JPEGs.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, output, output);
    context.imageSmoothingQuality = "high";
    // Portrait photos usually have the face in the upper part, so crop nearer the top than the middle.
    const sourceX = (bitmap.width - side) / 2;
    const sourceY = (bitmap.height - side) * 0.25;
    context.drawImage(bitmap, sourceX, sourceY, side, side, 0, 0, output, output);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
    if (!blob) throw new PhotoFileError("This browser couldn't prepare the photo. Try another browser.");
    return blob;
  } finally {
    bitmap.close();
  }
}

/** The resume's photo as an object URL for previews, kept in step with uploads and removals. */
export function useBuilderPhoto(resumeId: string | undefined) {
  const query = useQuery({
    queryKey: builderPhotoQueryKey(resumeId),
    queryFn: () => api.getBuilderPhoto(resumeId!),
    enabled: Boolean(resumeId),
    staleTime: Infinity
  });
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!query.data) {
      setUrl(undefined);
      return;
    }
    const next = URL.createObjectURL(query.data);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [query.data]);
  return { url, hasPhoto: Boolean(query.data), isLoading: query.isLoading, isError: query.isError };
}
