import { mkdir, readFile, rm, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { env } from "../../config/env";

const storageRoot = path.resolve(process.cwd(), env.UPLOAD_DIR);

function absolutePathForKey(storageKey: string) {
  const resolved = path.resolve(storageRoot, storageKey);
  if (resolved !== storageRoot && !resolved.startsWith(storageRoot + path.sep)) {
    throw new Error("Invalid storage key.");
  }
  return resolved;
}

export async function saveUpload(userId: string, extension: string, buffer: Buffer) {
  const storageKey = path.join(userId, `${randomUUID()}${extension}`).replaceAll(path.sep, "/");
  const absolutePath = absolutePathForKey(storageKey);
  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, buffer, { flag: "wx" });
  return storageKey;
}

export function uploadPath(storageKey: string) {
  return absolutePathForKey(storageKey);
}

export async function removeUpload(storageKey: string) {
  try {
    await unlink(absolutePathForKey(storageKey));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

/** Removes a user's whole upload folder, used when their account is deleted. */
export async function removeUserUploads(userId: string) {
  const folder = absolutePathForKey(userId);
  if (folder === storageRoot) throw new Error("Invalid user upload folder.");
  await rm(folder, { recursive: true, force: true });
}

export async function readUpload(storageKey: string) {
  return readFile(absolutePathForKey(storageKey));
}
