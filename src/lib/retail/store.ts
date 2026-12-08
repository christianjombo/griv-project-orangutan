import { useCallback, useEffect, useSyncExternalStore } from "react";
import {
  applyIdempotentMovement,
  hydrateSharedInventory,
  subscribeSharedInventory,
  updateSharedInventory,
  upsertStockItems,
  upsertStockLocations,
  type SharedInventoryState,
} from "@/lib/shared-inventory";
import { browserRetailRepository, retailStorageKey } from "./repository";
import { buildRetailScenarioState, createEmptyRetailState } from "./scenarios";
import type { RetailContextMeta, RetailScenarioId, RetailState } from "./types";

/**
 * Shares locationId "sim_loc_uyo" with SERVE_SIMULATOR_META so Eni Supermarket
 * and Eni Bar & Lounge consume one live shared inventory ledger in the browser.
 */
export const RETAIL_SIMULATOR_META: RetailContextMeta = {
  operationId: "sim_eni_retail",
  operationName: "Eni Supermarket",
  businessId: "sim_eni_stores",
  businessName: "Eni Stores (Fictional)",
  locationId: "sim_loc_uyo",
  locationName: "Uyo Flagship",
  currency: "NGN",
};

const cache = new Map<string, RetailState>();
const hydratedOps = new Set<string>();
const listeners = new Map<string, Set<() => void>>();
let storageBound = false;

function notify(operationId: string) {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("griv:operation-changed"));
  listeners.get(operationId)?.forEach((cb) => cb());
}

function mergeSharedIntoRetail(state: RetailState, shared: SharedInventoryState): RetailState {
  if (shared.items.length === 0 && shared.locations.length === 0) return state;
  const locMap = new Map(state.inventory.locations.map((l) => [l.id, l]));
  for (const l of shared.locations) {
    if (!locMap.has(l.id)) locMap.set(l.id, l);
  }
  const sharedById = new Map(shared.items.map((i) => [i.id, i]));
  const mergedItems = state.inventory.items.map((item) => {
    const s = sharedById.get(item.id);
    if (!s) return item;
    return { ...item, balances: { ...item.balances, ...s.balances } };
  });
  for (const s of shared.items) {
    if (!mergedItems.some((i) => i.id === s.id)) {
      mergedItems.push({ ...s, balances: { ...s.balances } });
    }
  }
  const existingKeys = new Set(state.inventory.movements.map((m) => m.idempotencyKey));
  const extraMovs = shared.movements.filter((m) => !existingKeys.has(m.idempotencyKey));
  const reqMap = new Map(state.inventory.requisitions.map((r) => [r.id, r]));
  for (const r of shared.requisitions) reqMap.set(r.id, r);

  return {
    ...state,
    inventory: {
      ...state.inventory,
      locations: Array.from(locMap.values()),
      items: mergedItems,
      movements: extraMovs.length > 0 ? [...extraMovs, ...state.inventory.movements] : state.inventory.movements,
      requisitions: Array.from(reqMap.values()),
    },
  };
}

function syncRetailToSharedLedger(state: RetailState) {
  const locKey = state.meta.locationId || state.meta.operationId;
  updateSharedInventory(locKey, (cur) => {
    let next = upsertStockLocations(cur, state.inventory.locations);
    next = upsertStockItems(next, state.inventory.items);

    const existingKeys = new Set(next.movements.map((m) => m.idempotencyKey));
    const orderedNew = [...state.inventory.movements]
      .reverse()
      .filter((m) => !existingKeys.has(m.idempotencyKey));
    for (const m of orderedNew) {
      if (!next.items.some((i) => i.id === m.stockItemId)) continue;
      try {
        next = applyIdempotentMovement(next, {
          idempotencyKey: m.idempotencyKey,
          kind: m.kind,
          stockItemId: m.stockItemId,
          stockLocationId: m.stockLocationId,
          counterpartyLocationId: m.counterpartyLocationId,
          quantityDelta: m.quantityDelta,
          unitCost: m.unitCost,
          sourceProduct: m.sourceProduct,
          operationId: m.operationId,
          referenceType: m.referenceType,
          referenceId: m.referenceId,
          reason: m.reason,
          byStaffId: m.byStaffId,
          approvalId: m.approvalId,
          allowNegative: true,
        }).state;
      } catch {
        /* skip */
      }
    }
    const reqMap = new Map(next.requisitions.map((r) => [r.id, r]));
    for (const r of state.inventory.requisitions) reqMap.set(r.id, r);
    return { ...next, requisitions: Array.from(reqMap.values()) };
  });
}

function bindStorage() {
  if (storageBound || typeof window === "undefined") return;
  storageBound = true;
  window.addEventListener("storage", (e) => {
    if (!e.key || !e.key.startsWith("griv:retail:")) return;
    const opId = e.key.slice("griv:retail:".length);
    const loaded = browserRetailRepository.load(opId);
    if (loaded) {
      cache.set(opId, loaded);
      hydratedOps.add(opId);
      notify(opId);
    }
  });
}

function getSnapshot(meta: RetailContextMeta, ownerName: string): RetailState {
  const existing = cache.get(meta.operationId);
  if (existing) return existing;
  const empty = createEmptyRetailState(meta, ownerName);
  cache.set(meta.operationId, empty);
  return empty;
}

export function hydrateRetailStore(
  meta: RetailContextMeta,
  ownerName: string,
  autoSeed?: RetailScenarioId,
) {
  if (typeof window === "undefined") return;
  bindStorage();
  if (hydratedOps.has(meta.operationId)) return;
  hydratedOps.add(meta.operationId);
  const locKey = meta.locationId || meta.operationId;
  const loaded = browserRetailRepository.load(meta.operationId);
  if (loaded) {
    const shared = hydrateSharedInventory(locKey);
    const merged = mergeSharedIntoRetail({ ...loaded, meta }, shared);
    cache.set(meta.operationId, merged);
    syncRetailToSharedLedger(merged);
    notify(meta.operationId);
  } else if (autoSeed) {
    const seeded = buildRetailScenarioState(autoSeed, meta);
    syncRetailToSharedLedger(seeded);
    const shared = hydrateSharedInventory(locKey);
    const merged = mergeSharedIntoRetail(seeded, shared);
    cache.set(meta.operationId, merged);
    browserRetailRepository.save(meta.operationId, merged);
    notify(meta.operationId);
  } else if (!cache.has(meta.operationId)) {
    cache.set(meta.operationId, createEmptyRetailState(meta, ownerName));
    notify(meta.operationId);
  }
}

export function updateRetailState(
  operationId: string,
  updater: (cur: RetailState) => RetailState,
): RetailState {
  const cur = cache.get(operationId);
  if (!cur) throw new Error("Retail operation store is not initialized.");
  const next = updater(cur);
  cache.set(operationId, next);
  browserRetailRepository.save(operationId, next);
  syncRetailToSharedLedger(next);
  notify(operationId);
  return next;
}

export function loadRetailScenario(meta: RetailContextMeta, scenario: RetailScenarioId): RetailState {
  const next = buildRetailScenarioState(scenario, meta);
  cache.set(meta.operationId, next);
  hydratedOps.add(meta.operationId);
  browserRetailRepository.save(meta.operationId, next);
  syncRetailToSharedLedger(next);
  notify(meta.operationId);
  return next;
}

export function resetRetailOperation(meta: RetailContextMeta, ownerName: string): RetailState {
  browserRetailRepository.reset(meta.operationId);
  const empty = createEmptyRetailState(meta, ownerName);
  cache.set(meta.operationId, empty);
  hydratedOps.add(meta.operationId);
  browserRetailRepository.save(meta.operationId, empty);
  notify(meta.operationId);
  return empty;
}

export function useRetailOperation(
  meta: RetailContextMeta,
  ownerName: string,
  autoSeed?: RetailScenarioId,
) {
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
    () => getSnapshot(meta, ownerName),
    () => getSnapshot(meta, ownerName),
  );

  useEffect(() => {
    hydrateRetailStore(meta, ownerName, autoSeed);
    const locKey = meta.locationId || meta.operationId;
    const unsub = subscribeSharedInventory(locKey, () => {
      const cur = cache.get(meta.operationId);
      if (!cur) return;
      const shared = hydrateSharedInventory(locKey);
      const pulled = mergeSharedIntoRetail(cur, shared);
      cache.set(meta.operationId, pulled);
      browserRetailRepository.save(meta.operationId, pulled);
      notify(meta.operationId);
    });
    return unsub;
  }, [
    meta.operationId,
    meta.operationName,
    meta.businessName,
    meta.locationId,
    meta.locationName,
    ownerName,
    autoSeed,
  ]);

  const mutate = useCallback(
    (updater: (cur: RetailState) => RetailState) => updateRetailState(opId, updater),
    [opId],
  );

  const setActiveStaffId = useCallback(
    (staffId: string) => {
      updateRetailState(opId, (s) => ({ ...s, activeStaffId: staffId }));
    },
    [opId],
  );

  const loadScenario = useCallback(
    (scenario: RetailScenarioId) => loadRetailScenario(meta, scenario),
    [meta],
  );

  const reset = useCallback(
    () => resetRetailOperation(meta, ownerName),
    [meta, ownerName],
  );

  return {
    state,
    mutate,
    setActiveStaffId,
    loadScenario,
    reset,
    storageKey: retailStorageKey(opId),
  };
}