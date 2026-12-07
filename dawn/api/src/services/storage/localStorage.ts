import { mkdir, readFile, rm, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { StorageApiError, StorageClient, type StorageError } from "@supabase/storage-js";
import { env } from "../../config/env";

/**
 * Where uploaded files (resume photos, imported resume files) live. STORAGE_DRIVER picks local disk or a
 * private Supabase Storage bucket. Keys look like "<userId>/<uuid>.<ext>" for both, so the database rows
 * don't change between drivers. A missing file throws an error with code ENOENT for both drivers.
 */

const storageRoot = path.resolve(process.cwd(), env.UPLOAD_DIR);

const contentTypes: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
};

function newStorageKey(userId: string, extension: string) {
  return `${userId}/${randomUUID()}${extension}`;
}

function absolutePathForKey(storageKey: string) {
  const resolved = path.resolve(storageRoot, storageKey);
  if (resolved !== storageRoot && !resolved.startsWith(storageRoot + path.sep)) {
    throw new Error("Invalid storage key.");
  }
  return resolved;
}

/** Bucket keys must stay inside the user's folder, the same rule absolutePathForKey applies on disk. */
function checkedBucketKey(storageKey: string) {
  const parts = storageKey.split("/");
  if (storageKey.startsWith("/") || parts.some((part) => part === "" || part === "." || part === "..")) {
    throw new Error("Invalid storage key.");
  }
  return storageKey;
}

let client: StorageClient | undefined;

function bucket() {
  if (!client) {
    const key = env.SUPABASE_SERVICE_ROLE_KEY!;
    client = new StorageClient(`${env.SUPABASE_URL!.replace(/\/$/, "")}/storage/v1`, {
      apikey: key,
      Authorization: `Bearer ${key}`
    });
  }
  return client.from(env.SUPABASE_STORAGE_BUCKET);
}

function isMissingObject(error: StorageError) {
  return error instanceof StorageApiError && (error.code === "NoSuchKey" || error.status === 404);
}

function storageFailure(operation: string, error: StorageError) {
  return new Error(`Supabase Storage ${operation} failed: ${error.message}`, { cause: error });
}

function missingFile(storageKey: string) {
  return Object.assign(new Error(`Upload not found: ${storageKey}`), { code: "ENOENT" });
}

const useBucket = () => env.STORAGE_DRIVER === "supabase";

export async function saveUpload(userId: string, extension: string, buffer: Buffer) {
  const storageKey = newStorageKey(userId, extension);
  if (useBucket()) {
    const { error } = await bucket().upload(checkedBucketKey(storageKey), buffer, {
      contentType: contentTypes[extension.toLowerCase()] ?? "application/octet-stream",
      upsert: false
    });
    if (error) throw storageFailure("upload", error);
    return storageKey;
  }
  const absolutePath = absolutePathForKey(storageKey);
  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, buffer, { flag: "wx" });
  return storageKey;
}

export async function readUpload(storageKey: string) {
  if (useBucket()) {
    const { data, error } = await bucket().download(checkedBucketKey(storageKey));
    if (error) throw isMissingObject(error) ? missingFile(storageKey) : storageFailure("download", error);
    return Buffer.from(await data.arrayBuffer());
  }
  return readFile(absolutePathForKey(storageKey));
}

export async function removeUpload(storageKey: string) {
  if (useBucket()) {
    // Removing a key that doesn't exist succeeds, matching the ENOENT case below.
    const { error } = await bucket().remove([checkedBucketKey(storageKey)]);
    if (error) throw storageFailure("remove", error);
    return;
  }
  try {
    await unlink(absolutePathForKey(storageKey));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

/** Removes a user's whole upload folder, used when their account is deleted. */
export async function removeUserUploads(userId: string) {
  if (useBucket()) {
    const folder = checkedBucketKey(userId);
    // Each pass lists from the start, since the previous pass removed what it listed. The cap stops a
    // bucket that reports success without deleting from looping forever.
    for (let pass = 0; pass < 100; pass += 1) {
      const { data, error } = await bucket().list(folder, { limit: 1000 });
      if (error) throw storageFailure("list", error);
      if (data.length === 0) return;
      const removal = await bucket().remove(data.map((file) => `${folder}/${file.name}`));
      if (removal.error) throw storageFailure("remove", removal.error);
    }
    throw new Error(`Supabase Storage still lists files for user ${userId} after repeated removals.`);
  }
  const folder = absolutePathForKey(userId);
  if (folder === storageRoot) throw new Error("Invalid user upload folder.");
  await rm(folder, { recursive: true, force: true });
}
