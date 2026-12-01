import { appendAudit, makeId, nowIso, requirePermission } from "./helpers";
import { computeFinanceSummary } from "./reports";
import {
  ServeDomainError,
  type FinanceAdjustment,
  type FinanceDayClose,
  type ProcurementRequest,
  type ServeState,
  type StockMovement,
  type StockTransfer,
} from "./types";

export function receiveStock(
  state: ServeState,
  input: {
    supplierReference: string;
    stockLocationId: string;
    stockItemId: string;
    expectedQty: number;
    deliveredQty: number;
    acceptedQty: number;
    rejectedQty: number;
    batchCode?: string;
    unitCost?: number;
    staffId?: string;
  },
): ServeState {
  const actor = requirePermission(state, "stock.receive", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const item = state.stockItems.find((s) => s.id === input.stockItemId);
  const loc = state.stockLocations.find((l) => l.id === input.stockLocationId);
  if (!item || !loc) throw new ServeDomainError("NOT_FOUND", "Stock item or location not found.");
  if (input.acceptedQty <= 0 || input.acceptedQty > input.deliveredQty) {
    throw new ServeDomainError("INVALID_INPUT", "Accepted quantity must be positive and not exceed delivered quantity.");
  }
  const now = nowIso();
  const receiptId = makeId("rcp");
  const cost = input.unitCost ?? item.unitCost;
  const movement: StockMovement = {
    id: makeId("mov"),
    idempotencyKey: `receipt:${receiptId}`,
    kind: "receipt",
    stockItemId: item.id,
    stockLocationId: loc.id,
    counterpartyLocationId: null,
    quantityDelta: input.acceptedQty,
    unitCost: cost,
    totalCost: Math.round(input.acceptedQty * cost),
    referenceType: "receipt",
    referenceId: receiptId,
    reason: `Goods received (${input.supplierReference || "PO"}) — supplier invoice not paid here`,
    byStaffId: actor.id,
    approvalId: null,
    createdAt: now,
  };
  return {
    ...state,
    stockItems: state.stockItems.map((s) =>
      s.id === item.id
        ? {
            ...s,
            balances: {
              ...s.balances,
              [loc.id]: (s.balances[loc.id] ?? 0) + input.acceptedQty,
            },
          }
        : s,
    ),
    stockReceipts: [
      {
        id: receiptId,
        supplierReference: input.supplierReference.trim() || "SUP-REF",
        stockLocationId: loc.id,
        stockItemId: item.id,
        expectedQty: input.expectedQty,
        deliveredQty: input.deliveredQty,
        acceptedQty: input.acceptedQty,
        rejectedQty: input.rejectedQty,
        batchCode: input.batchCode?.trim() || "BATCH-01",
        unitCost: cost,
        invoicePaid: false,
        receivedByStaffId: actor.id,
        createdAt: now,
      },
      ...state.stockReceipts,
    ],
    stockMovements: [movement, ...state.stockMovements],
    audit: appendAudit(
      state,
      actor,
      "stock.receive",
      "stock_receipt",
      receiptId,
      `Received ${input.acceptedQty} ${item.unit} of ${item.name} into ${loc.name} (goods receipt only, invoice unpaid)`,
    ),
  };
}

export function createStockTransfer(
  state: ServeState,
  input: {
    sourceLocationId: string;
    destinationLocationId: string;
    stockItemId: string;
    quantity: number;
    note?: string;
    autoComplete?: boolean;
    staffId?: string;
  },
): { state: ServeState; transfer: StockTransfer } {
  const actor = requirePermission(state, "stock.transfer", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  if (input.sourceLocationId === input.destinationLocationId) {
    throw new ServeDomainError("INVALID_INPUT", "Source and destination locations must differ.");
  }
  const src = state.stockLocations.find((l) => l.id === input.sourceLocationId);
  const dst = state.stockLocations.find((l) => l.id === input.destinationLocationId);
  const item = state.stockItems.find((s) => s.id === input.stockItemId);
  if (!src || !dst || !item) throw new ServeDomainError("NOT_FOUND", "Stock item or location not found.");
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    throw new ServeDomainError("INVALID_INPUT", "Transfer quantity must be positive.");
  }
  const avail = item.balances[src.id] ?? 0;
  if (input.quantity > avail) {
    throw new ServeDomainError(
      "INSUFFICIENT_STOCK",
      `${src.name} has ${avail} ${item.unit} of ${item.name}; cannot transfer ${input.quantity}.`,
    );
  }
  const transfer: StockTransfer = {
    id: makeId("trf"),
    stockOwner: src.ownerEntity,
    sourceLocationId: src.id,
    destinationLocationId: dst.id,
    items: [{ stockItemId: item.id, quantity: input.quantity }],
    status: "requested",
    requestedByStaffId: actor.id,
    approvedByStaffId: null,
    createdAt: nowIso(),
    dispatchedAt: null,
    receivedAt: null,
    note: input.note?.trim() || `${src.name} → ${dst.name}`,
  };
  let next: ServeState = {
    ...state,
    stockTransfers: [transfer, ...state.stockTransfers],
    audit: appendAudit(
      state,
      actor,
      "stock.transfer_request",
      "stock_transfer",
      transfer.id,
      `Requested internal transfer of ${input.quantity} ${item.unit} ${item.name}: ${src.name} → ${dst.name} (non-revenue)`,
    ),
  };
  if (input.autoComplete) {
    next = completeStockTransfer(next, { transferId: transfer.id, staffId: actor.id });
  }
  return {
    state: next,
    transfer: next.stockTransfers.find((t) => t.id === transfer.id) ?? transfer,
  };
}

export function completeStockTransfer(
  state: ServeState,
  input: { transferId: string; staffId?: string },
): ServeState {
  const actor = requirePermission(state, "stock.transfer", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const trf = state.stockTransfers.find((t) => t.id === input.transferId);
  if (!trf || trf.status === "received" || trf.status === "rejected") {
    throw new ServeDomainError("INVALID_STATE", "Transfer is already finalized.");
  }
  const now = nowIso();
  let nextStockItems = state.stockItems;
  const movements: StockMovement[] = [];

  for (const line of trf.items) {
    const item = nextStockItems.find((s) => s.id === line.stockItemId);
    if (!item) continue;
    const srcBal = item.balances[trf.sourceLocationId] ?? 0;
    if (line.quantity > srcBal) {
      throw new ServeDomainError("INSUFFICIENT_STOCK", `Insufficient stock in source for ${item.name}.`);
    }
    const dstBal = item.balances[trf.destinationLocationId] ?? 0;
    nextStockItems = nextStockItems.map((s) =>
      s.id === item.id
        ? {
            ...s,
            balances: {
              ...s.balances,
              [trf.sourceLocationId]: srcBal - line.quantity,
              [trf.destinationLocationId]: dstBal + line.quantity,
            },
          }
        : s,
    );
    const cost = Math.round(line.quantity * item.unitCost);
    movements.push(
      {
        id: makeId("mov"),
        idempotencyKey: `trf_out:${trf.id}:${item.id}`,
        kind: "transfer_out",
        stockItemId: item.id,
        stockLocationId: trf.sourceLocationId,
        counterpartyLocationId: trf.destinationLocationId,
        quantityDelta: -line.quantity,
        unitCost: item.unitCost,
        totalCost: cost,
        referenceType: "transfer",
        referenceId: trf.id,
        reason: `Internal transfer out (${trf.note}) — zero customer revenue`,
        byStaffId: actor.id,
        approvalId: null,
        createdAt: now,
      },
      {
        id: makeId("mov"),
        idempotencyKey: `trf_in:${trf.id}:${item.id}`,
        kind: "transfer_in",
        stockItemId: item.id,
        stockLocationId: trf.destinationLocationId,
        counterpartyLocationId: trf.sourceLocationId,
        quantityDelta: line.quantity,
        unitCost: item.unitCost,
        totalCost: cost,
        referenceType: "transfer",
        referenceId: trf.id,
        reason: `Internal transfer receipt (${trf.note}) — zero customer revenue`,
        byStaffId: actor.id,
        approvalId: null,
        createdAt: now,
      },
    );
  }
  return {
    ...state,
    stockItems: nextStockItems,
    stockMovements: [...movements, ...state.stockMovements],
    stockTransfers: state.stockTransfers.map((t) =>
      t.id === trf.id
        ? {
            ...t,
            status: "received",
            approvedByStaffId: actor.id,
            dispatchedAt: t.dispatchedAt ?? now,
            receivedAt: now,
          }
        : t,
    ),
    audit: appendAudit(
      state,
      actor,
      "stock.transfer_complete",
      "stock_transfer",
      trf.id,
      `Completed internal stock transfer (${trf.note}); inventory moved with zero customer revenue`,
    ),
  };
}

export function recordWaste(
  state: ServeState,
  input: {
    stockLocationId: string;
    stockItemId: string;
    quantity: number;
    reason: string;
    staffId?: string;
  },
): ServeState {
  const actor = requirePermission(state, "stock.waste", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const item = state.stockItems.find((s) => s.id === input.stockItemId);
  const loc = state.stockLocations.find((l) => l.id === input.stockLocationId);
  if (!item || !loc) throw new ServeDomainError("NOT_FOUND", "Stock item or location not found.");
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    throw new ServeDomainError("INVALID_INPUT", "Waste quantity must be positive.");
  }
  if (!input.reason.trim()) {
    throw new ServeDomainError("INVALID_INPUT", "Provide a wastage/breakage reason.");
  }
  const cur = item.balances[loc.id] ?? 0;
  const qty = Math.min(cur, input.quantity);
  const cost = Math.round(qty * item.unitCost);
  const wasteId = makeId("wst");
  const movement: StockMovement = {
    id: makeId("mov"),
    idempotencyKey: `waste:${wasteId}`,
    kind: "waste",
    stockItemId: item.id,
    stockLocationId: loc.id,
    counterpartyLocationId: null,
    quantityDelta: -qty,
    unitCost: item.unitCost,
    totalCost: cost,
    referenceType: "waste",
    referenceId: wasteId,
    reason: `Waste/Breakage: ${input.reason.trim()}`,
    byStaffId: actor.id,
    approvalId: null,
    createdAt: nowIso(),
  };
  return {
    ...state,
    stockItems: state.stockItems.map((s) =>
      s.id === item.id ? { ...s, balances: { ...s.balances, [loc.id]: Math.max(0, cur - qty) } } : s,
    ),
    stockMovements: [movement, ...state.stockMovements],
    audit: appendAudit(
      state,
      actor,
      "stock.waste",
      "stock_movement",
      movement.id,
      `Recorded waste of ${qty} ${item.unit} ${item.name} at ${loc.name} (cost ${cost.toLocaleString("en-NG")}): ${input.reason.trim()}`,
    ),
  };
}

export function recordStockCount(
  state: ServeState,
  input: {
    stockLocationId: string;
    stockItemId: string;
    countedQty: number;
    reason?: string;
    staffId?: string;
  },
): ServeState {
  const actor = requirePermission(state, "stock.count", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const item = state.stockItems.find((s) => s.id === input.stockItemId);
  const loc = state.stockLocations.find((l) => l.id === input.stockLocationId);
  if (!item || !loc) throw new ServeDomainError("NOT_FOUND", "Stock item or location not found.");
  if (!Number.isFinite(input.countedQty) || input.countedQty < 0) {
    throw new ServeDomainError("INVALID_INPUT", "Counted quantity cannot be negative.");
  }
  const expected = item.balances[loc.id] ?? 0;
  const delta = input.countedQty - expected;
  const countId = makeId("cnt");
  const movement: StockMovement = {
    id: makeId("mov"),
    idempotencyKey: `count:${countId}`,
    kind: "count_adjustment",
    stockItemId: item.id,
    stockLocationId: loc.id,
    counterpartyLocationId: null,
    quantityDelta: delta,
    unitCost: item.unitCost,
    totalCost: Math.round(delta * item.unitCost),
    referenceType: "count",
    referenceId: countId,
    reason: `Stock count at ${loc.name}: expected ${expected}, counted ${input.countedQty}${input.reason ? ` (${input.reason})` : ""}`,
    byStaffId: actor.id,
    approvalId: null,
    createdAt: nowIso(),
  };
  return {
    ...state,
    stockItems: state.stockItems.map((s) =>
      s.id === item.id ? { ...s, balances: { ...s.balances, [loc.id]: input.countedQty } } : s,
    ),
    stockMovements: [movement, ...state.stockMovements],
    audit: appendAudit(
      state,
      actor,
      "stock.count",
      "stock_movement",
      movement.id,
      `Stock count for ${item.name} at ${loc.name}: variance ${delta >= 0 ? "+" : ""}${delta} ${item.unit}`,
    ),
  };
}

export function createProcurementRequest(
  state: ServeState,
  input: {
    stockLocationId: string;
    supplierName: string;
    stockItemId: string;
    quantity: number;
    note?: string;
    staffId?: string;
  },
): ServeState {
  const actor = requirePermission(state, "stock.procure_request", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const item = state.stockItems.find((s) => s.id === input.stockItemId);
  if (!item) throw new ServeDomainError("NOT_FOUND", "Stock item not found.");
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    throw new ServeDomainError("INVALID_INPUT", "Order quantity must be positive.");
  }
  const req: ProcurementRequest = {
    id: makeId("prc"),
    stockLocationId: input.stockLocationId,
    supplierName: input.supplierName.trim() || "Preferred Supplier",
    items: [
      {
        stockItemId: item.id,
        quantity: input.quantity,
        estimatedCost: Math.round(input.quantity * item.unitCost),
      },
    ],
    status: "requested",
    requestedByStaffId: actor.id,
    approvedByStaffId: null,
    paymentAuthorizedByStaffId: null,
    createdAt: nowIso(),
    note: input.note?.trim() || "Replenishment request",
  };
  return {
    ...state,
    procurements: [req, ...state.procurements],
    audit: appendAudit(
      state,
      actor,
      "procurement.request",
      "procurement",
      req.id,
      `Requested ${input.quantity} ${item.unit} of ${item.name} from ${req.supplierName} (requires separate purchase/payment approval)`,
    ),
  };
}

export function advanceProcurement(
  state: ServeState,
  input: {
    procurementId: string;
    action: "approve_purchase" | "authorize_payment" | "reject";
    staffId?: string;
  },
): ServeState {
  const req = state.procurements.find((p) => p.id === input.procurementId);
  if (!req) throw new ServeDomainError("NOT_FOUND", "Procurement request not found.");
  const perm =
    input.action === "authorize_payment" ? "stock.authorize_payment" : "stock.approve_purchase";
  const actor = requirePermission(state, perm, {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const nextStatus: ProcurementRequest["status"] =
    input.action === "reject"
      ? "rejected"
      : input.action === "authorize_payment"
        ? "payment_authorized"
        : "approved_for_purchase";
  return {
    ...state,
    procurements: state.procurements.map((p) =>
      p.id === req.id
        ? {
            ...p,
            status: nextStatus,
            approvedByStaffId:
              input.action === "approve_purchase" ? actor.id : p.approvedByStaffId,
            paymentAuthorizedByStaffId:
              input.action === "authorize_payment" ? actor.id : p.paymentAuthorizedByStaffId,
          }
        : p,
    ),
    audit: appendAudit(
      state,
      actor,
      `procurement.${input.action}`,
      "procurement",
      req.id,
      `${req.supplierName} requisition → ${nextStatus}`,
    ),
  };
}

export function recordFinanceAdjustment(
  state: ServeState,
  input: {
    reason: string;
    amount: number;
    accountCategory: FinanceAdjustment["accountCategory"];
    referenceId?: string;
    staffId?: string;
  },
): ServeState {
  const actor = requirePermission(state, "finance.adjust", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  if (!input.reason.trim()) {
    throw new ServeDomainError("INVALID_INPUT", "Adjustment reason is required.");
  }
  if (!Number.isFinite(input.amount) || input.amount === 0) {
    throw new ServeDomainError("INVALID_INPUT", "Adjustment amount cannot be zero.");
  }
  const adj: FinanceAdjustment = {
    id: makeId("adj"),
    reason: input.reason.trim(),
    amount: Math.round(input.amount),
    accountCategory: input.accountCategory,
    referenceId: input.referenceId?.trim() || "MANUAL",
    byStaffId: actor.id,
    createdAt: nowIso(),
  };
  return {
    ...state,
    financeAdjustments: [adj, ...state.financeAdjustments],
    audit: appendAudit(
      state,
      actor,
      "finance.adjustment",
      "finance_adjustment",
      adj.id,
      `Posted ${adj.accountCategory} adjustment of ${adj.amount.toLocaleString("en-NG")}: ${adj.reason}`,
    ),
  };
}

export function closeFinanceDay(
  state: ServeState,
  input: { businessDate: string; notes?: string; staffId?: string },
): ServeState {
  const actor = requirePermission(state, "finance.day_close", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const summary = computeFinanceSummary(state);
  const close: FinanceDayClose = {
    id: makeId("cls"),
    businessDate: input.businessDate || new Date().toISOString().slice(0, 10),
    closedByStaffId: actor.id,
    recognizedSalesTotal: summary.netRecognizedSales,
    cashCollections: summary.cashCollections,
    simulatedElectronicCollections:
      summary.simulatedCardCollections + summary.simulatedTransferCollections,
    refundsTotal: summary.refundsTotal,
    cogsTotal: summary.cogsTotal,
    wasteCostTotal: summary.wasteCostTotal,
    cashVarianceTotal: summary.registerCashVarianceTotal,
    notes: input.notes?.trim() || "Operational day reconciled and closed",
    createdAt: nowIso(),
  };
  return {
    ...state,
    dayCloses: [close, ...state.dayCloses],
    audit: appendAudit(
      state,
      actor,
      "finance.day_close",
      "day_close",
      close.id,
      `Closed business date ${close.businessDate}: sales ${close.recognizedSalesTotal.toLocaleString("en-NG")}, cash ${close.cashCollections.toLocaleString("en-NG")}`,
    ),
  };
}