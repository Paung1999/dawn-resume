/** "Dec 8, 2026", like the web app's formatDate. */
export function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const UPLOAD_MIME_TYPES = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain"
} as const;

/**
 * The MIME type to send for an uploaded resume, from its extension. The API rejects a type that doesn't match the
 * extension, and phones sometimes report a vague or wrong one, so it is derived here instead.
 */
export function uploadMimeType(fileName: string): string {
  const extension = fileName.toLowerCase().split(".").pop() ?? "";
  return extension in UPLOAD_MIME_TYPES ? UPLOAD_MIME_TYPES[extension as keyof typeof UPLOAD_MIME_TYPES] : "application/octet-stream";
}

export function isSupportedResumeFile(fileName: string): boolean {
  return uploadMimeType(fileName) !== "application/octet-stream";
}

export function plural(count: number, word: string, pluralWord = `${word}s`): string {
  return `${count} ${count === 1 ? word : pluralWord}`;
}

/** "projects, awards, and languages". */
export function joinWords(words: string[]): string {
  if (words.length < 3) return words.join(" and ");
  return `${words.slice(0, -1).join(", ")}, and ${words[words.length - 1]}`;
}
