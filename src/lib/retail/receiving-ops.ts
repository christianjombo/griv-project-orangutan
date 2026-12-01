import {
  applyIdempotentMovement,
  applyPairedInternalMove,
  approveInterOperationRequisition,
  dispatchInterOperationRequisition,
  receiveInterOperationRequisition,
  requestInterOperationRequisition,
  SharedInventoryError,
  type InterOperationRequisition,
} from "@/lib/shared-inventory";
import {
  appendRetailAudit,
  findStockLocationId,
  makeId,
  nowIso,
  requireRetailPermission,
} from "./helpers";
import {
  RetailDomainError,
  type FloorIssue,
  type GoodsReceipt,
  type GoodsReceiptLine,
  type RetailState,
  type ShelfLabelTask,
} from "./types";

/**
 * Receives a Purchase Order delivery, converting purchase units (e.g. cartons)
 * into base selling units (e.g. 10 cartons * 24 = 240 bottles).
 * Never marks the supplier invoice paid (invoicePaid: false).
 */
export function receivePurchaseOrder(
  state: RetailState,
  input: {
    idempotencyKey: string;
    poId: string;
    lines: {
      productId: string;
      deliveredPurchaseQty: number;
      acceptedPurchaseQty: number;
      rejectedPurchaseQty?: number;
      damagedPurchaseQty?: number;
      batchCode?: string;
      expiryDate?: string | null;
      discrepancyNote?: string;
    }[];
    receivingLocationId?: string;
    staffId?: string;
  },
): { state: RetailState; receipt: GoodsReceipt; idempotentHit: boolean } {
  const existing = state.goodsReceipts.find((r) => r.idempotencyKey === input.idempotencyKey);
  if (existing) return { state, receipt: existing, idempotentHit: true };

  const actor = requireRetailPermission(state, "receiving.accept", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const po = state.purchaseOrders.find((p) => p.id === input.poId);
  if (!po || po.status === "cancelled" || po.status === "draft") {
    throw new RetailDomainError("INVALID_STATE", "Approved Purchase Order required before receiving goods.");
  }
  if (input.lines.length === 0) {
    throw new RetailDomainError("INVALID_INPUT", "Include at least one delivery line.");
  }

  const receivingLoc = input.receivingLocationId ?? findStockLocationId(state, "receiving_area");
  const damagedLoc = findStockLocationId(state, "damaged_quarantine");
  const receiptId = makeId("grn");
  const receiptNumber = `GRN-${String(state.goodsReceipts.length + 2001)}`;

  let nextInventory = state.inventory;
  const grnLines: GoodsReceiptLine[] = [];
  let totalAcceptedCost = 0;

  const updatedPoLines = po.lines.map((poLine) => {
    const incoming = input.lines.find((l) => l.productId === poLine.productId);
    if (!incoming) return poLine;
    if (incoming.deliveredPurchaseQty < 0 || incoming.acceptedPurchaseQty < 0) {
      throw new RetailDomainError("INVALID_INPUT", "Received quantities cannot be negative.");
    }
    if (incoming.acceptedPurchaseQty > incoming.deliveredPurchaseQty) {
      throw new RetailDomainError(
        "INVALID_INPUT",
        `Accepted qty cannot exceed delivered qty for ${poLine.productName}.`,
      );
    }
    const rejected = Math.max(0, incoming.rejectedPurchaseQty ?? 0);
    const damaged = Math.max(0, incoming.damagedPurchaseQty ?? 0);
    const acceptedBaseQty = Math.round(incoming.acceptedPurchaseQty * poLine.packSize);
    const unitBaseCost = poLine.packSize > 0 ? Math.round(poLine.unitPurchaseCost / poLine.packSize) : poLine.unitPurchaseCost;
    totalAcceptedCost += Math.round(incoming.acceptedPurchaseQty * poLine.unitPurchaseCost);

    if (acceptedBaseQty > 0) {
      nextInventory = applyIdempotentMovement(nextInventory, {
        idempotencyKey: `grn_acc:${receiptId}:${poLine.stockItemId}`,
        kind: "receipt",
        stockItemId: poLine.stockItemId,
        stockLocationId: receivingLoc,
        quantityDelta: acceptedBaseQty,
        unitCost: unitBaseCost,
        sourceProduct: "retail",
        operationId: state.meta.operationId,
        referenceType: "receipt",
        referenceId: receiptId,
        reason: `${receiptNumber} (${po.poNumber}): ${incoming.acceptedPurchaseQty} ${poLine.purchaseUnit} × ${poLine.packSize} = ${acceptedBaseQty} base units (invoice unpaid)`,
        byStaffId: actor.id,
      }).state;
    }
    if (damaged > 0) {
      const damagedBase = Math.round(damaged * poLine.packSize);
      nextInventory = applyIdempotentMovement(nextInventory, {
        idempotencyKey: `grn_dmg:${receiptId}:${poLine.stockItemId}`,
        kind: "return_damaged",
        stockItemId: poLine.stockItemId,
        stockLocationId: damagedLoc,
        quantityDelta: damagedBase,
        unitCost: unitBaseCost,
        sourceProduct: "retail",
        operationId: state.meta.operationId,
        referenceType: "receipt",
        referenceId: receiptId,
        reason: `${receiptNumber} damaged goods quarantined (${damagedBase} base units)`,
        byStaffId: actor.id,
      }).state;
    }

    const remainingExpected = Math.max(0, poLine.orderedPurchaseQty - poLine.receivedPurchaseQty);
    grnLines.push({
      productId: poLine.productId,
      stockItemId: poLine.stockItemId,
      productName: poLine.productName,
      packSize: poLine.packSize,
      expectedPurchaseQty: remainingExpected,
      deliveredPurchaseQty: incoming.deliveredPurchaseQty,
      acceptedPurchaseQty: incoming.acceptedPurchaseQty,
      rejectedPurchaseQty: rejected,
      damagedPurchaseQty: damaged,
      acceptedBaseQty,
      unitPurchaseCost: poLine.unitPurchaseCost,
      batchCode: incoming.batchCode?.trim() || `B-${receiptNumber}`,
      expiryDate: incoming.expiryDate ?? null,
      putAwayQty: 0,
      discrepancyNote:
        incoming.discrepancyNote?.trim() ||
        (incoming.deliveredPurchaseQty > remainingExpected
          ? `Over-delivery (+${incoming.deliveredPurchaseQty - remainingExpected} ${poLine.purchaseUnit})`
          : incoming.acceptedPurchaseQty < remainingExpected
            ? `Short/partial delivery (${incoming.acceptedPurchaseQty}/${remainingExpected})`
            : "Matched PO"),
    });
    return {
      ...poLine,
      receivedPurchaseQty: poLine.receivedPurchaseQty + incoming.acceptedPurchaseQty,
    };
  });

  if (grnLines.length === 0) {
    throw new RetailDomainError("INVALID_INPUT", "No matching PO lines found in receipt.");
  }

  const allReceived = updatedPoLines.every((l) => l.receivedPurchaseQty >= l.orderedPurchaseQty);
  const receipt: GoodsReceipt = {
    id: receiptId,
    idempotencyKey: input.idempotencyKey,
    receiptNumber,
    poId: po.id,
    poNumber: po.poNumber,
    supplierId: po.supplierId,
    supplierName: po.supplierName,
    receivingLocationId: receivingLoc,
    lines: grnLines,
    totalAcceptedCost,
    invoicePaid: false,
    receivedByStaffId: actor.id,
    createdAt: nowIso(),
  };

  return {
    receipt,
    idempotentHit: false,
    state: {
      ...state,
      inventory: nextInventory,
      purchaseOrders: state.purchaseOrders.map((p) =>
        p.id === po.id
          ? {
              ...p,
              lines: updatedPoLines,
              status: allReceived ? "received" : "partially_received",
            }
          : p,
      ),
      goodsReceipts: [receipt, ...state.goodsReceipts],
      audit: appendRetailAudit(
        state,
        actor,
        "receiving.accept",
        "goods_receipt",
        receipt.id,
        `Posted ${receiptNumber} against ${po.poNumber} (${grnLines.reduce((s, l) => s + l.acceptedBaseQty, 0)} base units received; supplier invoice remains unpaid)`,
      ),
    },
  };
}

/**
 * Moves received stock from Receiving Area into Stockroom / Backroom (zero customer revenue).
 */
export function putAwayGoodsReceipt(
  state: RetailState,
  input: {
    receiptId: string;
    productId: string;
    baseQty: number;
    destinationLocationId: string;
    staffId?: string;
  },
): RetailState {
  const actor = requireRetailPermission(state, "receiving.putaway", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const grn = state.goodsReceipts.find((r) => r.id === input.receiptId);
  if (!grn) throw new RetailDomainError("NOT_FOUND", "Goods receipt not found.");
  const line = grn.lines.find((l) => l.productId === input.productId);
  if (!line) throw new RetailDomainError("NOT_FOUND", "Product line not on goods receipt.");
  const remaining = line.acceptedBaseQty - line.putAwayQty;
  if (!Number.isFinite(input.baseQty) || input.baseQty <= 0 || input.baseQty > remaining) {
    throw new RetailDomainError(
      "INVALID_INPUT",
      `Put-away quantity must be between 1 and ${remaining} base units.`,
    );
  }
  const qty = Math.round(input.baseQty);
  try {
    const nextInventory = applyPairedInternalMove(state.inventory, {
      idempotencyKey: `putaway:${grn.id}:${line.productId}:${line.putAwayQty}:${qty}`,
      stockItemId: line.stockItemId,
      sourceLocationId: grn.receivingLocationId,
      destinationLocationId: input.destinationLocationId,
      quantity: qty,
      moveKind: "transfer",
      sourceProduct: "retail",
      operationId: state.meta.operationId,
      referenceId: grn.id,
      reason: `Put-away ${grn.receiptNumber}: ${qty} units of ${line.productName}`,
      byStaffId: actor.id,
    });
    return {
      ...state,
      inventory: nextInventory,
      goodsReceipts: state.goodsReceipts.map((r) =>
        r.id === grn.id
          ? {
              ...r,
              lines: r.lines.map((l) =>
                l.productId === line.productId ? { ...l, putAwayQty: l.putAwayQty + qty } : l,
              ),
            }
          : r,
      ),
      audit: appendRetailAudit(
        state,
        actor,
        "receiving.putaway",
        "goods_receipt",
        grn.id,
        `Put away ${qty} units of ${line.productName} to ${input.destinationLocationId}`,
      ),
    };
  } catch (err) {
    throw new RetailDomainError(
      err instanceof SharedInventoryError ? err.code : "INVENTORY_ERROR",
      err instanceof Error ? err.message : "Put-away failed.",
    );
  }
}

/**
 * Moves stock from Backroom/Stockroom to Sales Floor shelves (zero revenue, unchanged ownership qty).
 */
export function replenishShelf(
  state: RetailState,
  input: {
    productId: string;
    quantity: number;
    sourceLocationId?: string;
    destinationLocationId?: string;
    note?: string;
    staffId?: string;
  },
): RetailState {
  const actor = requireRetailPermission(state, "replenish.move", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const product = state.products.find((p) => p.id === input.productId);
  if (!product) throw new RetailDomainError("NOT_FOUND", "Product not found.");
  const srcLoc = input.sourceLocationId ?? findStockLocationId(state, "central_stockroom");
  const dstLoc = input.destinationLocationId ?? findStockLocationId(state, "sales_floor");
  const qty = Math.round(input.quantity);
  try {
    const moveId = makeId("rpl");
    const nextInventory = applyPairedInternalMove(state.inventory, {
      idempotencyKey: `replenish:${moveId}`,
      stockItemId: product.stockItemId,
      sourceLocationId: srcLoc,
      destinationLocationId: dstLoc,
      quantity: qty,
      moveKind: "replenishment",
      sourceProduct: "retail",
      operationId: state.meta.operationId,
      referenceId: moveId,
      reason: input.note?.trim() || `Shelf replenishment: ${qty}x ${product.name}`,
      byStaffId: actor.id,
    });
    return {
      ...state,
      inventory: nextInventory,
      audit: appendRetailAudit(
        state,
        actor,
        "replenish.move",
        "product",
        product.id,
        `Replenished ${qty} ${product.sellingUnit} of ${product.name} (${srcLoc} → ${dstLoc}; total ownership unchanged)`,
      ),
    };
  } catch (err) {
    throw new RetailDomainError(
      err instanceof SharedInventoryError ? err.code : "INVENTORY_ERROR",
      err instanceof Error ? err.message : "Replenishment failed.",
    );
  }
}

export function recordRetailWaste(
  state: RetailState,
  input: {
    productId: string;
    stockLocationId: string;
    quantity: number;
    reason: string;
    staffId?: string;
  },
): RetailState {
  const actor = requireRetailPermission(state, "stock.waste", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const product = state.products.find((p) => p.id === input.productId);
  if (!product) throw new RetailDomainError("NOT_FOUND", "Product not found.");
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    throw new RetailDomainError("INVALID_INPUT", "Waste/expiry quantity must be positive.");
  }
  if (!input.reason.trim()) {
    throw new RetailDomainError("INVALID_INPUT", "Reason for expiry/damage waste is required.");
  }
  const qty = Math.round(input.quantity);
  const wasteId = makeId("rwst");
  try {
    const res = applyIdempotentMovement(state.inventory, {
      idempotencyKey: `rwaste:${wasteId}`,
      kind: "waste",
      stockItemId: product.stockItemId,
      stockLocationId: input.stockLocationId,
      quantityDelta: -qty,
      unitCost: product.costPrice,
      sourceProduct: "retail",
      operationId: state.meta.operationId,
      referenceType: "waste",
      referenceId: wasteId,
      reason: `Waste/Expiry: ${input.reason.trim()}`,
      byStaffId: actor.id,
    });
    return {
      ...state,
      inventory: res.state,
      audit: appendRetailAudit(
        state,
        actor,
        "stock.waste",
        "product",
        product.id,
        `Recorded wastage of ${qty}x ${product.name} (${input.reason.trim()}) — tracked separately from sales`,
      ),
    };
  } catch (err) {
    throw new RetailDomainError(
      err instanceof SharedInventoryError ? err.code : "INVENTORY_ERROR",
      err instanceof Error ? err.message : "Could not record waste.",
    );
  }
}

export function recordRetailStockCount(
  state: RetailState,
  input: {
    productId: string;
    stockLocationId: string;
    countedQty: number;
    reason?: string;
    staffId?: string;
  },
): RetailState {
  const actor = requireRetailPermission(state, "stock.count", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const product = state.products.find((p) => p.id === input.productId);
  if (!product) throw new RetailDomainError("NOT_FOUND", "Product not found.");
  if (!Number.isFinite(input.countedQty) || input.countedQty < 0) {
    throw new RetailDomainError("INVALID_INPUT", "Counted quantity cannot be negative.");
  }
  const item = state.inventory.items.find((i) => i.id === product.stockItemId);
  if (!item) throw new RetailDomainError("NOT_FOUND", "Inventory item not found.");
  const expected = item.balances[input.stockLocationId] ?? 0;
  const delta = Math.round(input.countedQty) - expected;
  const cntId = makeId("rcnt");
  const res = applyIdempotentMovement(state.inventory, {
    idempotencyKey: `rcnt:${cntId}`,
    kind: "count_adjustment",
    stockItemId: item.id,
    stockLocationId: input.stockLocationId,
    quantityDelta: delta,
    unitCost: product.costPrice,
    sourceProduct: "retail",
    operationId: state.meta.operationId,
    referenceType: "count",
    referenceId: cntId,
    reason: `Cycle count (${expected} → ${Math.round(input.countedQty)}): ${input.reason?.trim() || "Shelf count"}`,
    byStaffId: actor.id,
    allowNegative: true,
  });
  return {
    ...state,
    inventory: res.state,
    audit: appendRetailAudit(
      state,
      actor,
      "stock.count",
      "product",
      product.id,
      `Stock count for ${product.name} at ${input.stockLocationId}: variance ${delta >= 0 ? "+" : ""}${delta}`,
    ),
  };
}

export function reportFloorIssue(
  state: RetailState,
  input: {
    kind: FloorIssue["kind"];
    productId: string;
    shelfPriceFound?: number;
    countedShelfQty?: number;
    note: string;
    staffId?: string;
  },
): RetailState {
  const actor = requireRetailPermission(state, "issue.report", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const product = state.products.find((p) => p.id === input.productId);
  if (!product) throw new RetailDomainError("NOT_FOUND", "Product not found.");
  if (!input.note.trim()) {
    throw new RetailDomainError("INVALID_INPUT", "Describe the floor/shelf issue.");
  }
  const floorLoc = findStockLocationId(state, "sales_floor");
  const expectedShelfQty =
    state.inventory.items.find((i) => i.id === product.stockItemId)?.balances[floorLoc] ?? 0;
  const issue: FloorIssue = {
    id: makeId("iss"),
    kind: input.kind,
    productId: product.id,
    productName: product.name,
    ...(input.shelfPriceFound !== undefined ? { shelfPriceFound: input.shelfPriceFound } : {}),
    ...(input.kind === "price_discrepancy" ? { systemPrice: product.sellingPrice } : {}),
    ...(input.countedShelfQty !== undefined ? { countedShelfQty: input.countedShelfQty } : {}),
    ...(input.kind === "shelf_discrepancy" ? { expectedShelfQty } : {}),
    note: input.note.trim(),
    status: "open",
    reportedByStaffId: actor.id,
    resolvedByStaffId: null,
    resolutionNote: null,
    createdAt: nowIso(),
    resolvedAt: null,
  };
  return {
    ...state,
    issues: [issue, ...state.issues],
    audit: appendRetailAudit(
      state,
      actor,
      "issue.report",
      "floor_issue",
      issue.id,
      `Reported ${issue.kind.replace(/_/g, " ")} for ${product.name}: ${issue.note}`,
    ),
  };
}

export function resolveFloorIssue(
  state: RetailState,
  input: { issueId: string; resolutionNote: string; queueLabelReprint?: boolean; staffId?: string },
): RetailState {
  const actor = requireRetailPermission(state, "issue.resolve", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const issue = state.issues.find((i) => i.id === input.issueId);
  if (!issue) throw new RetailDomainError("NOT_FOUND", "Issue not found.");
  const product = state.products.find((p) => p.id === issue.productId);
  const extraLabels: ShelfLabelTask[] =
    input.queueLabelReprint && product
      ? [
          {
            id: makeId("lbl"),
            productId: product.id,
            productName: product.name,
            barcode: product.primaryBarcode,
            priceSnapshot: product.sellingPrice,
            reason: `Price discrepancy resolved: ${input.resolutionNote.trim()}`,
            status: "queued",
            createdAt: nowIso(),
          },
        ]
      : [];
  return {
    ...state,
    issues: state.issues.map((i) =>
      i.id === issue.id
        ? {
            ...i,
            status: "resolved",
            resolvedByStaffId: actor.id,
            resolutionNote: input.resolutionNote.trim() || "Resolved",
            resolvedAt: nowIso(),
          }
        : i,
    ),
    labelTasks: [...extraLabels, ...state.labelTasks],
    audit: appendRetailAudit(
      state,
      actor,
      "issue.resolve",
      "floor_issue",
      issue.id,
      `Resolved ${issue.kind.replace(/_/g, " ")} on ${issue.productName}: ${input.resolutionNote.trim()}`,
    ),
  };
}

export function queueShelfLabel(
  state: RetailState,
  input: { productId: string; reason: string; staffId?: string },
): RetailState {
  const actor = requireRetailPermission(state, "replenish.move", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const product = state.products.find((p) => p.id === input.productId);
  if (!product) throw new RetailDomainError("NOT_FOUND", "Product not found.");
  const task: ShelfLabelTask = {
    id: makeId("lbl"),
    productId: product.id,
    productName: product.name,
    barcode: product.primaryBarcode,
    priceSnapshot: product.sellingPrice,
    reason: input.reason.trim() || "Damaged/missing shelf tag",
    status: "queued",
    createdAt: nowIso(),
  };
  return {
    ...state,
    labelTasks: [task, ...state.labelTasks],
    audit: appendRetailAudit(
      state,
      actor,
      "label.queue",
      "shelf_label",
      task.id,
      `Queued shelf label reprint for ${product.name} (₦${product.sellingPrice.toLocaleString("en-NG")})`,
    ),
  };
}

export function markShelfLabelPrinted(
  state: RetailState,
  input: { labelTaskId: string; staffId?: string },
): RetailState {
  const actor = requireRetailPermission(state, "replenish.move", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  return {
    ...state,
    labelTasks: state.labelTasks.map((t) =>
      t.id === input.labelTaskId ? { ...t, status: "printed" } : t,
    ),
    audit: appendRetailAudit(
      state,
      actor,
      "label.print",
      "shelf_label",
      input.labelTaskId,
      "Marked shelf label task printed",
    ),
  };
}

export function requestCrossOperationStockTransfer(
  state: RetailState,
  input: {
    sourceLocationId: string;
    destinationLocationId: string;
    stockItemId: string;
    quantity: number;
    note?: string;
    staffId?: string;
  },
): { state: RetailState; requisition: InterOperationRequisition } {
  const actor = requireRetailPermission(state, "transfer.interop_request", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  try {
    const res = requestInterOperationRequisition(state.inventory, {
      sourceLocationId: input.sourceLocationId,
      destinationLocationId: input.destinationLocationId,
      items: [{ stockItemId: input.stockItemId, quantity: Math.round(input.quantity) }],
      requestedByStaffId: actor.id,
      ...(input.note ? { note: input.note } : {}),
    });
    return {
      requisition: res.requisition,
      state: {
        ...state,
        inventory: res.state,
        audit: appendRetailAudit(
          state,
          actor,
          "transfer.interop_request",
          "inter_op_requisition",
          res.requisition.id,
          `Requested transfer of ${Math.round(input.quantity)} units (${input.sourceLocationId} → ${input.destinationLocationId})${res.requisition.isCrossLegalEntity ? " [CROSS-LEGAL-ENTITY: intercompany billing required]" : " [internal, zero revenue]"}`,
        ),
      },
    };
  } catch (err) {
    throw new RetailDomainError(
      err instanceof SharedInventoryError ? err.code : "INVENTORY_ERROR",
      err instanceof Error ? err.message : "Transfer request failed.",
    );
  }
}

export function advanceCrossOperationTransfer(
  state: RetailState,
  input: {
    requisitionId: string;
    step: "approve" | "reject" | "dispatch" | "receive";
    acknowledgeIntercompanyBilling?: boolean;
    staffId?: string;
  },
): RetailState {
  const perm =
    input.step === "dispatch"
      ? "transfer.interop_dispatch"
      : input.step === "receive"
        ? "transfer.interop_receive"
        : "transfer.interop_approve";
  const actor = requireRetailPermission(state, perm, {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  try {
    let nextInv = state.inventory;
    if (input.step === "approve" || input.step === "reject") {
      nextInv = approveInterOperationRequisition(nextInv, {
        requisitionId: input.requisitionId,
        approvedByStaffId: actor.id,
        reject: input.step === "reject",
      });
    } else if (input.step === "dispatch") {
      nextInv = dispatchInterOperationRequisition(nextInv, {
        requisitionId: input.requisitionId,
        dispatchedByStaffId: actor.id,
        ...(input.acknowledgeIntercompanyBilling ? { acknowledgeIntercompanyBilling: true } : {}),
      });
    } else {
      nextInv = receiveInterOperationRequisition(nextInv, {
        requisitionId: input.requisitionId,
        receivedByStaffId: actor.id,
      });
    }
    return {
      ...state,
      inventory: nextInv,
      audit: appendRetailAudit(
        state,
        actor,
        `transfer.interop_${input.step}`,
        "inter_op_requisition",
        input.requisitionId,
        `Inter-operation transfer ${input.requisitionId} → ${input.step}`,
      ),
    };
  } catch (err) {
    throw new RetailDomainError(
      err instanceof SharedInventoryError ? err.code : "INVENTORY_ERROR",
      err instanceof Error ? err.message : "Transfer transition failed.",
    );
  }
}