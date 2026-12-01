import {
  applyIdempotentMovement,
  createEmptySharedInventory,
  hydrateSharedInventory,
  updateSharedInventory,
  upsertStockItems,
  upsertStockLocations,
  type SharedInventoryState,
  type SharedStockItem,
  type SharedStockLocation,
  type SharedStockMovement,
} from "@/lib/shared-inventory";
import type { ServeState, StockItem, StockLocation, StockMovement } from "./types";

export function serveStateToSharedSlice(state: ServeState): SharedInventoryState {
  return {
    version: 1,
    locationId: state.meta.locationId || state.meta.operationId,
    locations: state.stockLocations.map((l) => ({
      ...l,
      product: l.kind === "central_stockroom" ? "shared" : "serve",
    })),
    items: state.stockItems.map((i) => ({
      ...i,
      balances: { ...i.balances },
    })),
    movements: state.stockMovements.map((m) => ({
      ...m,
      sourceProduct: "serve",
      operationId: state.meta.operationId,
    })),
    requisitions: [],
  };
}

export function applySharedInventoryPatchToServe(
  state: ServeState,
  shared: SharedInventoryState,
): ServeState {
  const locMap = new Map<string, StockLocation>();
  for (const loc of state.stockLocations) locMap.set(loc.id, loc);
  for (const sloc of shared.locations) {
    if (
      sloc.kind === "central_stockroom" ||
      sloc.kind === "bar_store" ||
      sloc.kind === "kitchen_store" ||
      sloc.kind === "vip_store"
    ) {
      if (!locMap.has(sloc.id)) {
        locMap.set(sloc.id, {
          id: sloc.id,
          name: sloc.name,
          kind: sloc.kind,
          ownerEntity: sloc.ownerEntity,
          operationId: sloc.operationId,
        });
      }
    }
  }

  const sharedById = new Map(shared.items.map((i) => [i.id, i]));
  const nextStockItems: StockItem[] = state.stockItems.map((item) => {
    const sharedItem = sharedById.get(item.id);
    if (!sharedItem) return item;
    return {
      ...item,
      balances: { ...item.balances, ...sharedItem.balances },
    };
  });

  const existingMovKeys = new Set(state.stockMovements.map((m) => m.idempotencyKey));
  const extraMovs: StockMovement[] = [];
  for (const sm of shared.movements) {
    if (existingMovKeys.has(sm.idempotencyKey)) continue;
    if (
      sm.kind === "receipt" ||
      sm.kind === "sale_consumption" ||
      sm.kind === "transfer_out" ||
      sm.kind === "transfer_in" ||
      sm.kind === "waste" ||
      sm.kind === "count_adjustment"
    ) {
      const refType =
        sm.referenceType === "order_item" ||
        sm.referenceType === "transfer" ||
        sm.referenceType === "receipt" ||
        sm.referenceType === "waste" ||
        sm.referenceType === "count"
          ? sm.referenceType
          : "transfer";
      if (state.stockItems.some((s) => s.id === sm.stockItemId)) {
        extraMovs.push({
          id: sm.id,
          idempotencyKey: sm.idempotencyKey,
          kind: sm.kind,
          stockItemId: sm.stockItemId,
          stockLocationId: sm.stockLocationId,
          counterpartyLocationId: sm.counterpartyLocationId,
          quantityDelta: sm.quantityDelta,
          unitCost: sm.unitCost,
          totalCost: sm.totalCost,
          referenceType: refType,
          referenceId: sm.referenceId,
          reason: sm.reason,
          byStaffId: sm.byStaffId,
          approvalId: sm.approvalId,
          createdAt: sm.createdAt,
        });
      }
    }
  }

  return {
    ...state,
    stockLocations: Array.from(locMap.values()),
    stockItems: nextStockItems,
    stockMovements: extraMovs.length > 0 ? [...extraMovs, ...state.stockMovements] : state.stockMovements,
  };
}

/**
 * Pushes any new Serve stock locations, items, and idempotent movements into the
 * location's shared inventory ledger (griv:inventory:<locationId>).
 */
export function syncServeToSharedLedger(state: ServeState): SharedInventoryState {
  const locKey = state.meta.locationId || state.meta.operationId;
  return updateSharedInventory(locKey, (cur) => {
    const base = cur.locationId ? cur : createEmptySharedInventory(locKey);
    const locs: SharedStockLocation[] = state.stockLocations.map((l) => ({
      ...l,
      product: l.kind === "central_stockroom" ? "shared" : "serve",
    }));
    const items: SharedStockItem[] = state.stockItems.map((i) => ({
      ...i,
      balances: { ...i.balances },
    }));
    let next = upsertStockLocations(base, locs);
    next = upsertStockItems(next, items);

    const existingKeys = new Set(next.movements.map((m) => m.idempotencyKey));
    const orderedNew = [...state.stockMovements]
      .reverse()
      .filter((m) => !existingKeys.has(m.idempotencyKey));

    for (const m of orderedNew) {
      if (!next.items.some((s) => s.id === m.stockItemId)) continue;
      try {
        const applied = applyIdempotentMovement(next, {
          idempotencyKey: m.idempotencyKey,
          kind: m.kind,
          stockItemId: m.stockItemId,
          stockLocationId: m.stockLocationId,
          counterpartyLocationId: m.counterpartyLocationId,
          quantityDelta: m.quantityDelta,
          unitCost: m.unitCost,
          sourceProduct: "serve",
          operationId: state.meta.operationId,
          referenceType: m.referenceType,
          referenceId: m.referenceId,
          reason: m.reason,
          byStaffId: m.byStaffId,
          approvalId: m.approvalId,
          allowNegative: true,
        });
        next = applied.state;
      } catch {
        /* skip unmapped */
      }
    }
    return next;
  });
}

export function pullSharedLedgerIntoServe(state: ServeState): ServeState {
  const locKey = state.meta.locationId || state.meta.operationId;
  const shared = hydrateSharedInventory(locKey);
  if (shared.items.length === 0) return state;
  return applySharedInventoryPatchToServe(state, shared);
}

export function applyServeMovementViaShared(
  state: ServeState,
  input: Omit<Parameters<typeof applyIdempotentMovement>[1], "sourceProduct" | "operationId">,
): { state: ServeState; movement: StockMovement | null; applied: boolean } {
  const slice = serveStateToSharedSlice(state);
  const res = applyIdempotentMovement(slice, {
    ...input,
    sourceProduct: "serve",
    operationId: state.meta.operationId,
  });
  if (!res.applied || !res.movement) {
    return { state, movement: null, applied: false };
  }
  const m: SharedStockMovement = res.movement;
  const serveMov: StockMovement = {
    id: m.id,
    idempotencyKey: m.idempotencyKey,
    kind: m.kind as StockMovement["kind"],
    stockItemId: m.stockItemId,
    stockLocationId: m.stockLocationId,
    counterpartyLocationId: m.counterpartyLocationId,
    quantityDelta: m.quantityDelta,
    unitCost: m.unitCost,
    totalCost: m.totalCost,
    referenceType: m.referenceType as StockMovement["referenceType"],
    referenceId: m.referenceId,
    reason: m.reason,
    byStaffId: m.byStaffId,
    approvalId: m.approvalId,
    createdAt: m.createdAt,
  };
  const nextItems = state.stockItems.map((item) => {
    const updated = res.state.items.find((s) => s.id === item.id);
    return updated ? { ...item, balances: { ...updated.balances } } : item;
  });
  return {
    state: {
      ...state,
      stockItems: nextItems,
      stockMovements: [serveMov, ...state.stockMovements],
    },
    movement: serveMov,
    applied: true,
  };
}