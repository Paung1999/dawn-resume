import type { User } from "./types";

/** The web build is a development preview that signs out on reload, so it saves nothing on the device. */
export const queryStorage = undefined;

export async function readSavedUser(): Promise<User | null> {
  return null;
}

export async function saveUser(_user: User): Promise<void> {}

export function writeExport(fileName: string, bytes: Uint8Array): string {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return url;
}

export async function clearSavedData(): Promise<void> {}
