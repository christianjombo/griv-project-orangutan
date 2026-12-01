import { useCallback, useEffect, useSyncExternalStore } from "react";
import { browserServeRepository, storageKeyForOperation } from "./repository";
import {
  buildEniStoresVipReadyState,
  buildScenarioState,
  createEmptyServeState,
} from "./scenarios";
import type { ScenarioId, ServeContextMeta, ServeState } from "./types";

const cache = new Map<string, ServeState>();
const hydratedOps = new Set<string>();
const listeners = new Map<string, Set<() => void>>();
let storageListenerAttached = false;

function notify(operationId: string) {
  const set = listeners.get(operationId);
  if (!set) return;
  set.forEach((cb) => cb());
}

function ensureStorageListener() {
  if (storageListenerAttached || typeof window === "undefined") return;
  storageListenerAttached = true;
  window.addEventListener("storage", (e) => {
    if (!e.key || !e.key.startsWith("griv:serve:")) return;
    const opId = e.key.slice("griv:serve:".length);
    const loaded = browserServeRepository.load(opId);
    if (loaded) {
      cache.set(opId, loaded);
      hydratedOps.add(opId);
      notify(opId);
    }
  });
}

function getOrCreateServerSnapshot(meta: ServeContextMeta, ownerName: string): ServeState {
  const existing = cache.get(meta.operationId);
  if (existing) return existing;
  const empty = createEmptyServeState(meta, ownerName);
  cache.set(meta.operationId, empty);
  return empty;
}

export function hydrateServeStore(meta: ServeContextMeta, ownerName: string) {
  if (typeof window === "undefined") return;
  ensureStorageListener();
  if (hydratedOps.has(meta.operationId)) return;
  hydratedOps.add(meta.operationId);
  const loaded = browserServeRepository.load(meta.operationId);
  if (loaded) {
    cache.set(meta.operationId, { ...loaded, meta });
    notify(meta.operationId);
  } else if (!cache.has(meta.operationId)) {
    cache.set(meta.operationId, createEmptyServeState(meta, ownerName));
    notify(meta.operationId);
  }
}

export function updateServeState(
  operationId: string,
  updater: (current: ServeState) => ServeState,
): ServeState {
  const cur = cache.get(operationId);
  if (!cur) throw new Error("Serve operation store is not initialized.");
  const next = updater(cur);
  cache.set(operationId, next);
  browserServeRepository.save(operationId, next);
  notify(operationId);
  return next;
}

export function loadScenarioIntoOperation(
  meta: ServeContextMeta,
  scenario: ScenarioId,
  opts?: { withVipJourney?: boolean },
) {
  const next =
    scenario === "eni-stores" && opts?.withVipJourney
      ? buildEniStoresVipReadyState(meta)
      : buildScenarioState(scenario, meta);
  cache.set(meta.operationId, next);
  hydratedOps.add(meta.operationId);
  browserServeRepository.save(meta.operationId, next);
  notify(meta.operationId);
  return next;
}

export function resetServeOperation(meta: ServeContextMeta, ownerName: string) {
  browserServeRepository.reset(meta.operationId);
  const empty = createEmptyServeState(meta, ownerName);
  cache.set(meta.operationId, empty);
  hydratedOps.add(meta.operationId);
  notify(meta.operationId);
  return empty;
}

export function useServeOperation(meta: ServeContextMeta, ownerName: string) {
  const opId = meta.operationId;
  const state = useSyncExternalStore(
    useCallback(
      (cb) => {
        let set = listeners.get(opId);
        if (!set) {
          set = new Set();
          listeners.set(opId, set);
        }
        set.add(cb);
        return () => {
          set?.delete(cb);
        };
      },
      [opId],
    ),
    () => getOrCreateServerSnapshot(meta, ownerName),
    () => getOrCreateServerSnapshot(meta, ownerName),
  );

  useEffect(() => {
    hydrateServeStore(meta, ownerName);
  }, [meta.operationId, meta.operationName, meta.businessName, meta.locationName, ownerName]);

  const mutate = useCallback(
    (updater: (current: ServeState) => ServeState) => updateServeState(opId, updater),
    [opId],
  );

  const setActiveStaffId = useCallback(
    (staffId: string) => {
      updateServeState(opId, (s) => ({ ...s, activeStaffId: staffId }));
    },
    [opId],
  );

  const loadScenario = useCallback(
    (scenario: ScenarioId, opts?: { withVipJourney?: boolean }) =>
      loadScenarioIntoOperation(meta, scenario, opts),
    [meta],
  );

  const reset = useCallback(
    () => resetServeOperation(meta, ownerName),
    [meta, ownerName],
  );

  return {
    state,
    mutate,
    setActiveStaffId,
    loadScenario,
    reset,
    storageKey: storageKeyForOperation(opId),
  };
}