import { useCallback, useEffect, useSyncExternalStore } from "react";
import { createEmptySharedInventory } from "./ops";
import { browserSharedInventoryRepository, inventoryStorageKey } from "./repository";
import type { SharedInventoryState } from "./types";

const cache = new Map<string, SharedInventoryState>();
const hydrated = new Set<string>();
const listeners = new Map<string, Set<() => void>>();
let storageBound = false;

function notify(locationId: string) {
  listeners.get(locationId)?.forEach((cb) => cb());
}

function bindStorage() {
  if (storageBound || typeof window === "undefined") return;
  storageBound = true;
  window.addEventListener("storage", (e) => {
    if (!e.key || !e.key.startsWith("griv:inventory:")) return;
    const locId = e.key.slice("griv:inventory:".length);
    const loaded = browserSharedInventoryRepository.load(locId);
    if (loaded) {
      cache.set(locId, loaded);
      hydrated.add(locId);
      notify(locId);
    }
  });
}

export function getSharedInventorySnapshot(locationId: string): SharedInventoryState {
  const existing = cache.get(locationId);
  if (existing) return existing;
  const empty = createEmptySharedInventory(locationId);
  cache.set(locationId, empty);
  return empty;
}

export function hydrateSharedInventory(locationId: string): SharedInventoryState {
  if (typeof window === "undefined") return getSharedInventorySnapshot(locationId);
  bindStorage();
  if (hydrated.has(locationId)) return getSharedInventorySnapshot(locationId);
  hydrated.add(locationId);
  const loaded = browserSharedInventoryRepository.load(locationId);
  if (loaded) {
    cache.set(locationId, loaded);
    notify(locationId);
    return loaded;
  }
  return getSharedInventorySnapshot(locationId);
}

export function updateSharedInventory(
  locationId: string,
  updater: (current: SharedInventoryState) => SharedInventoryState,
): SharedInventoryState {
  const cur = hydrateSharedInventory(locationId);
  const next = updater(cur);
  cache.set(locationId, next);
  browserSharedInventoryRepository.save(locationId, next);
  notify(locationId);
  return next;
}

export function resetSharedInventory(locationId: string): SharedInventoryState {
  browserSharedInventoryRepository.reset(locationId);
  const empty = createEmptySharedInventory(locationId);
  cache.set(locationId, empty);
  hydrated.add(locationId);
  browserSharedInventoryRepository.save(locationId, empty);
  notify(locationId);
  return empty;
}

export function subscribeSharedInventory(locationId: string, cb: () => void): () => void {
  let set = listeners.get(locationId);
  if (!set) {
    set = new Set();
    listeners.set(locationId, set);
  }
  set.add(cb);
  return () => {
    set?.delete(cb);
  };
}

export function useSharedInventory(locationId: string) {
  const state = useSyncExternalStore(
    useCallback((cb) => subscribeSharedInventory(locationId, cb), [locationId]),
    () => getSharedInventorySnapshot(locationId),
    () => getSharedInventorySnapshot(locationId),
  );

  useEffect(() => {
    hydrateSharedInventory(locationId);
  }, [locationId]);

  const mutate = useCallback(
    (updater: (cur: SharedInventoryState) => SharedInventoryState) =>
      updateSharedInventory(locationId, updater),
    [locationId],
  );

  return { state, mutate, storageKey: inventoryStorageKey(locationId) };
}