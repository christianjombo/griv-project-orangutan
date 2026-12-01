import {
  SharedInventoryError,
  type InterOperationRequisition,
  type SharedInventoryState,
  type SharedMovementKind,
  type SharedMovementReferenceType,
  type SharedStockItem,
  type SharedStockLocation,
  type SharedStockMovement,
} from "./types";

let seq = 1;
function makeId(prefix: string): string {
  seq += 1;
  return `${prefix}_${Date.now().toString(36)}_${seq.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function createEmptySharedInventory(locationId: string): SharedInventoryState {
  return {
    version: 1,
    locationId,
    locations: [],
    items: [],
    movements: [],
    requisitions: [],
  };
}

export function getStockBalance(item: SharedStockItem, locationId: string): number {
  return item.balances[locationId] ?? 0;
}

export function getTotalStockOnHand(item: SharedStockItem): number {
  return Object.values(item.balances).reduce((sum, v) => sum + (Number.isFinite(v) ? v : 0), 0);
}

export function upsertStockLocations(
  state: SharedInventoryState,
  locations: SharedStockLocation[],
): SharedInventoryState {
  const byId = new Map(state.locations.map((l) => [l.id, l]));
  for (const loc of locations) {
    if (!byId.has(loc.id)) {
      byId.set(loc.id, loc);
    }
  }
  return { ...state, locations: Array.from(byId.values()) };
}

export function upsertStockItems(
  state: SharedInventoryState,
  items: SharedStockItem[],
): SharedInventoryState {
  const byId = new Map(state.items.map((i) => [i.id, i]));
  for (const item of items) {
    const existing = byId.get(item.id);
    if (!existing) {
      byId.set(item.id, { ...item, balances: { ...item.balances } });
    } else {
      const mergedBalances = { ...existing.balances };
      for (const [locId, qty] of Object.entries(item.balances)) {
        if (mergedBalances[locId] === undefined) {
          mergedBalances[locId] = qty;
        }
      }
      byId.set(item.id, { ...existing, balances: mergedBalances });
    }
  }
  return { ...state, items: Array.from(byId.values()) };
}

/**
 * Core idempotent movement applier used by both Griv Serve and Griv Retail.
 * Duplicate idempotencyKeys are ignored so repeated submissions never double-post stock.
 */
export function applyIdempotentMovement(
  state: SharedInventoryState,
  input: {
    idempotencyKey: string;
    kind: SharedMovementKind;
    stockItemId: string;
    stockLocationId: string;
    counterpartyLocationId?: string | null;
    quantityDelta: number;
    unitCost?: number;
    sourceProduct: "retail" | "serve" | "shared";
    operationId: string | null;
    referenceType: SharedMovementReferenceType;
    referenceId: string;
    reason: string;
    byStaffId: string;
    approvalId?: string | null;
    allowNegative?: boolean;
  },
): { state: SharedInventoryState; movement: SharedStockMovement | null; applied: boolean } {
  const existing = state.movements.find((m) => m.idempotencyKey === input.idempotencyKey);
  if (existing) {
    return { state, movement: existing, applied: false };
  }
  const item = state.items.find((s) => s.id === input.stockItemId);
  if (!item) {
    throw new SharedInventoryError("NOT_FOUND", `Stock item ${input.stockItemId} not found.`);
  }
  const current = item.balances[input.stockLocationId] ?? 0;
  const nextBal = current + input.quantityDelta;
  if (!input.allowNegative && nextBal < 0) {
    throw new SharedInventoryError(
      "INSUFFICIENT_STOCK",
      `Insufficient stock of ${item.name} at ${input.stockLocationId}: have ${current}, delta ${input.quantityDelta}.`,
    );
  }
  const cost = input.unitCost ?? item.unitCost;
  const movement: SharedStockMovement = {
    id: makeId("smov"),
    idempotencyKey: input.idempotencyKey,
    kind: input.kind,
    stockItemId: item.id,
    stockLocationId: input.stockLocationId,
    counterpartyLocationId: input.counterpartyLocationId ?? null,
    quantityDelta: input.quantityDelta,
    unitCost: cost,
    totalCost: Math.round(Math.abs(input.quantityDelta) * cost),
    sourceProduct: input.sourceProduct,
    operationId: input.operationId,
    referenceType: input.referenceType,
    referenceId: input.referenceId,
    reason: input.reason,
    byStaffId: input.byStaffId,
    approvalId: input.approvalId ?? null,
    createdAt: nowIso(),
  };
  const nextItems = state.items.map((s) =>
    s.id === item.id
      ? { ...s, balances: { ...s.balances, [input.stockLocationId]: Math.max(0, nextBal) } }
      : s,
  );
  return {
    state: {
      ...state,
      items: nextItems,
      movements: [movement, ...state.movements],
    },
    movement,
    applied: true,
  };
}

/**
 * Paired same-owner internal move (put-away or shelf replenishment).
 * Preserves combined stock quantity and generates zero customer revenue.
 */
export function applyPairedInternalMove(
  state: SharedInventoryState,
  input: {
    idempotencyKey: string;
    stockItemId: string;
    sourceLocationId: string;
    destinationLocationId: string;
    quantity: number;
    moveKind: "transfer" | "replenishment";
    sourceProduct: "retail" | "serve" | "shared";
    operationId: string | null;
    referenceId: string;
    reason: string;
    byStaffId: string;
  },
): SharedInventoryState {
  if (input.sourceLocationId === input.destinationLocationId) {
    throw new SharedInventoryError("INVALID_INPUT", "Source and destination stock locations must differ.");
  }
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    throw new SharedInventoryError("INVALID_INPUT", "Move quantity must be positive.");
  }
  const src = state.locations.find((l) => l.id === input.sourceLocationId);
  const dst = state.locations.find((l) => l.id === input.destinationLocationId);
  if (!src || !dst) {
    throw new SharedInventoryError("NOT_FOUND", "Stock location not found.");
  }
  if (src.ownerEntity !== dst.ownerEntity) {
    throw new SharedInventoryError(
      "CROSS_LEGAL_ENTITY",
      `Cannot run a simple internal move between ${src.ownerEntity} and ${dst.ownerEntity}; create a formal inter-operation requisition with intercompany billing policy.`,
    );
  }
  const outKind: SharedMovementKind =
    input.moveKind === "replenishment" ? "replenishment_out" : "transfer_out";
  const inKind: SharedMovementKind =
    input.moveKind === "replenishment" ? "replenishment_in" : "transfer_in";
  const refType: SharedMovementReferenceType =
    input.moveKind === "replenishment" ? "replenishment" : "transfer";

  const outRes = applyIdempotentMovement(state, {
    idempotencyKey: `${input.idempotencyKey}:out`,
    kind: outKind,
    stockItemId: input.stockItemId,
    stockLocationId: src.id,
    counterpartyLocationId: dst.id,
    quantityDelta: -input.quantity,
    sourceProduct: input.sourceProduct,
    operationId: input.operationId,
    referenceType: refType,
    referenceId: input.referenceId,
    reason: `${input.reason} (out from ${src.name} — zero customer revenue)`,
    byStaffId: input.byStaffId,
  });
  if (!outRes.applied) return state;
  const inRes = applyIdempotentMovement(outRes.state, {
    idempotencyKey: `${input.idempotencyKey}:in`,
    kind: inKind,
    stockItemId: input.stockItemId,
    stockLocationId: dst.id,
    counterpartyLocationId: src.id,
    quantityDelta: input.quantity,
    sourceProduct: input.sourceProduct,
    operationId: input.operationId,
    referenceType: refType,
    referenceId: input.referenceId,
    reason: `${input.reason} (in to ${dst.name} — zero customer revenue)`,
    byStaffId: input.byStaffId,
  });
  return inRes.state;
}

/**
 * 4-step cross-operation requisition: request -> approve -> dispatch -> receive.
 * Automatically detects different legal owners and enforces intercompany policy.
 */
export function requestInterOperationRequisition(
  state: SharedInventoryState,
  input: {
    sourceLocationId: string;
    destinationLocationId: string;
    items: { stockItemId: string; quantity: number }[];
    requestedByStaffId: string;
    note?: string;
  },
): { state: SharedInventoryState; requisition: InterOperationRequisition } {
  if (input.sourceLocationId === input.destinationLocationId) {
    throw new SharedInventoryError("INVALID_INPUT", "Source and destination must differ.");
  }
  const src = state.locations.find((l) => l.id === input.sourceLocationId);
  const dst = state.locations.find((l) => l.id === input.destinationLocationId);
  if (!src || !dst) {
    throw new SharedInventoryError("NOT_FOUND", "Source or destination stock location not found.");
  }
  if (input.items.length === 0) {
    throw new SharedInventoryError("INVALID_INPUT", "Add at least one stock item to requisition.");
  }
  for (const line of input.items) {
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
      throw new SharedInventoryError("INVALID_INPUT", "Requisition quantities must be positive.");
    }
    const item = state.items.find((s) => s.id === line.stockItemId);
    if (!item) throw new SharedInventoryError("NOT_FOUND", `Stock item ${line.stockItemId} not found.`);
  }
  const isCrossLegalEntity = src.ownerEntity !== dst.ownerEntity;
  const requisition: InterOperationRequisition = {
    id: makeId("ireq"),
    sourceLocationId: src.id,
    destinationLocationId: dst.id,
    sourceOperationId: src.operationId,
    destinationOperationId: dst.operationId,
    sourceOwnerEntity: src.ownerEntity,
    destinationOwnerEntity: dst.ownerEntity,
    isCrossLegalEntity,
    commercialPolicy: isCrossLegalEntity ? "intercompany_billing_required" : "internal_transfer",
    items: input.items.map((i) => ({ ...i })),
    status: "requested",
    requestedByStaffId: input.requestedByStaffId,
    approvedByStaffId: null,
    dispatchedByStaffId: null,
    receivedByStaffId: null,
    createdAt: nowIso(),
    dispatchedAt: null,
    receivedAt: null,
    note:
      input.note?.trim() ||
      (isCrossLegalEntity
        ? `Cross-entity transfer (${src.ownerEntity} → ${dst.ownerEntity}) — requires intercompany billing`
        : `Internal requisition: ${src.name} → ${dst.name}`),
  };
  return {
    state: { ...state, requisitions: [requisition, ...state.requisitions] },
    requisition,
  };
}

export function approveInterOperationRequisition(
  state: SharedInventoryState,
  input: { requisitionId: string; approvedByStaffId: string; reject?: boolean },
): SharedInventoryState {
  const req = state.requisitions.find((r) => r.id === input.requisitionId);
  if (!req) throw new SharedInventoryError("NOT_FOUND", "Requisition not found.");
  if (req.status !== "requested") {
    throw new SharedInventoryError("INVALID_STATE", `Requisition is already ${req.status}.`);
  }
  return {
    ...state,
    requisitions: state.requisitions.map((r) =>
      r.id === req.id
        ? {
            ...r,
            status: input.reject ? "rejected" : "approved",
            approvedByStaffId: input.approvedByStaffId,
          }
        : r,
    ),
  };
}

export function dispatchInterOperationRequisition(
  state: SharedInventoryState,
  input: {
    requisitionId: string;
    dispatchedByStaffId: string;
    acknowledgeIntercompanyBilling?: boolean;
  },
): SharedInventoryState {
  const req = state.requisitions.find((r) => r.id === input.requisitionId);
  if (!req) throw new SharedInventoryError("NOT_FOUND", "Requisition not found.");
  if (req.status !== "approved") {
    throw new SharedInventoryError("INVALID_STATE", "Requisition must be approved before dispatch.");
  }
  if (req.isCrossLegalEntity && !input.acknowledgeIntercompanyBilling) {
    throw new SharedInventoryError(
      "CROSS_LEGAL_ENTITY",
      `Source (${req.sourceOwnerEntity}) and destination (${req.destinationOwnerEntity}) belong to different legal owners. Apply intercompany commercial billing rather than a simple internal transfer.`,
    );
  }
  let next = state;
  for (const line of req.items) {
    const outRes = applyIdempotentMovement(next, {
      idempotencyKey: `ireq_out:${req.id}:${line.stockItemId}`,
      kind: "transfer_out",
      stockItemId: line.stockItemId,
      stockLocationId: req.sourceLocationId,
      counterpartyLocationId: req.destinationLocationId,
      quantityDelta: -line.quantity,
      sourceProduct: "shared",
      operationId: req.sourceOperationId,
      referenceType: "transfer",
      referenceId: req.id,
      reason: req.isCrossLegalEntity
        ? `Intercompany dispatch (${req.note})`
        : `Internal inter-operation dispatch (${req.note}) — zero customer revenue`,
      byStaffId: input.dispatchedByStaffId,
    });
    next = outRes.state;
  }
  return {
    ...next,
    requisitions: next.requisitions.map((r) =>
      r.id === req.id
        ? {
            ...r,
            status: "dispatched",
            dispatchedByStaffId: input.dispatchedByStaffId,
            dispatchedAt: nowIso(),
          }
        : r,
    ),
  };
}

export function receiveInterOperationRequisition(
  state: SharedInventoryState,
  input: { requisitionId: string; receivedByStaffId: string },
): SharedInventoryState {
  const req = state.requisitions.find((r) => r.id === input.requisitionId);
  if (!req) throw new SharedInventoryError("NOT_FOUND", "Requisition not found.");
  if (req.status !== "dispatched") {
    throw new SharedInventoryError("INVALID_STATE", "Requisition must be dispatched before receipt.");
  }
  let next = state;
  for (const line of req.items) {
    const inRes = applyIdempotentMovement(next, {
      idempotencyKey: `ireq_in:${req.id}:${line.stockItemId}`,
      kind: "transfer_in",
      stockItemId: line.stockItemId,
      stockLocationId: req.destinationLocationId,
      counterpartyLocationId: req.sourceLocationId,
      quantityDelta: line.quantity,
      sourceProduct: "shared",
      operationId: req.destinationOperationId,
      referenceType: "transfer",
      referenceId: req.id,
      reason: req.isCrossLegalEntity
        ? `Intercompany receipt (${req.note})`
        : `Internal inter-operation receipt (${req.note}) — zero customer revenue`,
      byStaffId: input.receivedByStaffId,
    });
    next = inRes.state;
  }
  return {
    ...next,
    requisitions: next.requisitions.map((r) =>
      r.id === req.id
        ? {
            ...r,
            status: "received",
            receivedByStaffId: input.receivedByStaffId,
            receivedAt: nowIso(),
          }
        : r,
    ),
  };
}