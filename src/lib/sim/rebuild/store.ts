import { useEffect, useSyncExternalStore } from "react";
import { generatePlatformDataset } from "./dataset";
import type { PlatformState } from "./model";
const KEY = "griv:operations-foundation:v1";
let current: PlatformState | undefined;
let server: PlatformState | undefined;
let hydrated = false;
const listeners = new Set<() => void>();
function snapshot() {
  current ??= generatePlatformDataset();
  return current;
}
function serverSnapshot() {
  server ??= generatePlatformDataset();
  return server;
}
export function updatePlatform(transform: (state: PlatformState) => PlatformState) {
  current = transform(snapshot());
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    current = {
      ...current,
      notices: [
        "Browser storage unavailable. Changes last for this session only.",
        ...current.notices,
      ],
    };
  }
  listeners.forEach((listener) => listener());
}
function hydrate() {
  if (hydrated) return;
  hydrated = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PlatformState;
      if (
        parsed.version === 1 &&
        Array.isArray(parsed.businesses) &&
        Array.isArray(parsed.operations) &&
        parsed.draft &&
        Array.isArray(parsed.assignments)
      )
        current = parsed;
    }
  } catch {
    /* retain safe synthetic seed */
  }
  listeners.forEach((listener) => listener());
}
export function usePlatform() {
  const state = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    snapshot,
    serverSnapshot,
  );
  useEffect(hydrate, []);
  return [state, updatePlatform] as const;
}
