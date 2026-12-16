import * as SecureStore from "expo-secure-store";
import { Directory, File, Paths } from "expo-file-system";
import type { User } from "./types";

/**
 * What the app keeps on the phone so it can be read without a connection: the last data each screen loaded, and who
 * is signed in. It lives in the app's private cache folder, which phones leave out of cloud backups, and is removed at
 * sign-out because it contains resumes.
 */
const USER_KEY = "dawn.savedUser";
const queryFile = () => new File(Paths.cache, "dawn-saved-data.json");
const exportFolder = () => new Directory(Paths.cache, "dawn-exports");

/** Storage for TanStack Query's persister. */
export const queryStorage = {
  async getItem(): Promise<string | null> {
    const file = queryFile();
    return file.exists ? file.text() : null;
  },
  async setItem(_key: string, value: string): Promise<void> {
    const file = queryFile();
    if (!file.exists) file.create();
    file.write(value);
  },
  async removeItem(): Promise<void> {
    const file = queryFile();
    if (file.exists) file.delete();
  }
};

export async function readSavedUser(): Promise<User | null> {
  try {
    const value = await SecureStore.getItemAsync(USER_KEY);
    return value ? JSON.parse(value) as User : null;
  } catch {
    return null;
  }
}

export async function saveUser(user: User): Promise<void> {
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user)).catch(() => undefined);
}

/** Writes an exported PDF to a temporary file to share, replacing any earlier export. */
export function writeExport(fileName: string, bytes: Uint8Array): string {
  const folder = exportFolder();
  if (folder.exists) folder.delete();
  folder.create();
  const file = new File(folder, fileName);
  file.create();
  file.write(bytes);
  return file.uri;
}

/** Removes everything saved on this phone for the signed-in person. */
export async function clearSavedData(): Promise<void> {
  await SecureStore.deleteItemAsync(USER_KEY).catch(() => undefined);
  try {
    await queryStorage.removeItem();
    const folder = exportFolder();
    if (folder.exists) folder.delete();
  } catch {
    // Nothing saved, or the phone already cleaned the cache.
  }
}
