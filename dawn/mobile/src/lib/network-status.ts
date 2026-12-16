import { useSyncExternalStore } from "react";

/** Whether the last request reached the API. Screens use it to say that they show saved data. */
let offline = false;
const listeners = new Set<() => void>();

export function setOffline(value: boolean) {
  if (offline === value) return;
  offline = value;
  for (const listener of listeners) listener();
}

/** Runs when the API answers again after being out of reach. */
export function onBackOnline(callback: () => void): () => void {
  return subscribe(() => {
    if (!offline) callback();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useOffline(): boolean {
  return useSyncExternalStore(subscribe, () => offline, () => offline);
}
