import { prisma } from "../../db";
import { readUpload, removeUpload } from "../../services/storage/localStorage";
import { AppError } from "../../utils/errors";

/**
 * Profile photos are cropped and re-encoded as a square JPEG in the browser before upload (about 512 px, well under
 * 200 KB). The API accepts only that shape of file, so it never has to decode or convert an image itself.
 */
export const MAX_PHOTO_BYTES = 1024 * 1024;
export const MIN_PHOTO_DIMENSION = 64;
export const MAX_PHOTO_DIMENSION = 2048;
export const PHOTO_MIME_TYPE = "image/jpeg";

/** Width and height from a JPEG's frame header, or null if the bytes are not a well-formed JPEG up to that header. */
export function readJpegDimensions(buffer: Buffer): { width: number; height: number } | null {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 4 <= buffer.length) {
    if (buffer[offset] !== 0xff) return null;
    const marker = buffer[offset + 1]!;
    // Fill bytes before a marker.
    if (marker === 0xff) { offset += 1; continue; }
    // Markers without a length field.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) { offset += 2; continue; }
    // End of image or start of scan before any frame header.
    if (marker === 0xd9 || marker === 0xda) return null;
    const length = buffer.readUInt16BE(offset + 2);
    if (length < 2 || offset + 2 + length > buffer.length) return null;
    const isFrameHeader = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isFrameHeader) {
      if (length < 8) return null;
      return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}

export function assertValidPhoto(buffer: Buffer) {
  if (buffer.length > MAX_PHOTO_BYTES) {
    throw new AppError(413, "PHOTO_TOO_LARGE", "The photo cannot be larger than 1 MB.");
  }
  const dimensions = readJpegDimensions(buffer);
  if (!dimensions) {
    throw new AppError(415, "PHOTO_TYPE_UNSUPPORTED", "Upload a JPEG, PNG, or WebP photo.");
  }
  const { width, height } = dimensions;
  if (Math.min(width, height) < MIN_PHOTO_DIMENSION || Math.max(width, height) > MAX_PHOTO_DIMENSION) {
    throw new AppError(422, "PHOTO_DIMENSIONS_INVALID", `The photo must be between ${MIN_PHOTO_DIMENSION} and ${MAX_PHOTO_DIMENSION} pixels on each side.`);
  }
}

/** The photo as a data URL, for the print page that headless Chromium opens without the user's session. */
export async function readResumePhotoDataUrl(resumeId: string) {
  const photo = await prisma.resumePhoto.findUnique({ where: { resumeId } });
  if (!photo) return null;
  try {
    const bytes = await readUpload(photo.storageKey);
    return `data:${photo.mimeType};base64,${bytes.toString("base64")}`;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/** Removes a resume's photo record and file. Missing photos are fine. */
export async function deleteResumePhoto(resumeId: string) {
  const photo = await prisma.resumePhoto.findUnique({ where: { resumeId }, select: { storageKey: true } });
  if (!photo) return false;
  await prisma.resumePhoto.deleteMany({ where: { resumeId } });
  await removeUpload(photo.storageKey);
  return true;
}
