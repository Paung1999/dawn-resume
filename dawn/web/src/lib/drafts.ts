/**
 * Writing that isn't saved to the account yet, kept in this browser so leaving a page doesn't lose it.
 * Storage can be full or blocked; then the page works as before, without the safety net.
 */
const PREFIX = "dawn:draft:";
/** The Builder keeps its own recovery copies under this name. */
const BUILDER_PREFIX = "dawn:resume-builder:";

type DraftKind = "cover-letter" | "application";
const keyFor = (kind: DraftKind, id: string) => `${PREFIX}${kind}:${id}`;

function storedKeys(): string[] {
  try {
    return Array.from({ length: window.localStorage.length }, (_, index) => window.localStorage.key(index) ?? "");
  } catch {
    return [];
  }
}

export function readDraft<T>(kind: DraftKind, id: string): T | undefined {
  try {
    const stored = window.localStorage.getItem(keyFor(kind, id));
    const draft: unknown = stored ? JSON.parse(stored) : undefined;
    return draft && typeof draft === "object" ? draft as T : undefined;
  } catch {
    return undefined;
  }
}

/** Every kept draft of one kind, by the id it belongs to. */
export function readDrafts<T>(kind: DraftKind): Record<string, T | undefined> {
  const start = keyFor(kind, "");
  const ids = storedKeys().filter((key) => key.startsWith(start)).map((key) => key.slice(start.length));
  return Object.fromEntries(ids.map((id) => [id, readDraft<T>(kind, id)]));
}

/** Keeps the draft, or forgets it when there is nothing unsaved. */
export function keepDraft(kind: DraftKind, id: string, draft: object | undefined) {
  try {
    if (draft) window.localStorage.setItem(keyFor(kind, id), JSON.stringify(draft));
    else window.localStorage.removeItem(keyFor(kind, id));
  } catch {
    // Best effort.
  }
}

/** Forgets a draft once it is saved, unless it was edited again while saving. */
export function forgetSavedDraft(kind: DraftKind, id: string, saved: object | undefined) {
  try {
    const key = keyFor(kind, id);
    if (window.localStorage.getItem(key) === JSON.stringify(saved)) window.localStorage.removeItem(key);
  } catch {
    // Best effort.
  }
}

/** For a deleted account: nothing it wrote may stay on this device. */
export function forgetAllDrafts() {
  for (const key of storedKeys()) {
    if (key.startsWith(PREFIX) || key.startsWith(BUILDER_PREFIX)) window.localStorage.removeItem(key);
  }
}
