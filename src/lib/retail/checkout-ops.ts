import { applyIdempotentMovement } from "@/lib/shared-inventory";
import {
  appendRetailAudit,
  effectivePriceForLocation,
  findStockLocationId,
  makeId,
  nowIso,
  requireRetailPermission,
} from "./helpers";
import {
  RetailDomainError,
  type BasketLine,
  type CashPaidOut,
  type RetailPaymentMethod,
  type RetailRegisterShift,
  type RetailReturn,
  type RetailSale,
  type RetailState,
  type SaleLine,
  type SuspendedBasket,
  type TenderAllocation,
} from "./types";

export function openRetailShift(
  state: RetailState,
  input: { registerId: string; openingFloat: number; notes?: string; staffId?: string },
): { state: RetailState; shift: RetailRegisterShift } {
  const actor = requireRetailPermission(state, "register.shift_open_close", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
    registerId: input.registerId,
  });
  const reg = state.registers.find((r) => r.id === input.registerId);
  if (!reg) throw new RetailDomainError("NOT_FOUND", "Register not found.");
  if (reg.activeShiftId) {
    throw new RetailDomainError("SHIFT_OPEN", `${reg.name} already has an open shift.`);
  }
  if (!Number.isFinite(input.openingFloat) || input.openingFloat < 0) {
    throw new RetailDomainError("INVALID_INPUT", "Opening cash float cannot be negative.");
  }
  const openingFloat = Math.round(input.openingFloat);
  const shift: RetailRegisterShift = {
    id: makeId("rshf"),
    registerId: reg.id,
    registerName: reg.name,
    locationId: reg.locationId,
    cashierStaffId: actor.id,
    cashierName: actor.name,
    status: "open",
    openedAt: nowIso(),
    closedAt: null,
    openingFloat,
    cashSalesTotal: 0,
    cashRefundsTotal: 0,
    cashPaidOutsTotal: 0,
    electronicSalesTotal: 0,
    expectedCash: openingFloat,
    countedCash: null,
    cashVariance: null,
    varianceReviewedByStaffId: null,
    varianceReviewOutcome: null,
    notes: input.notes?.trim() ?? "",
  };
  return {
    shift,
    state: {
      ...state,
      registers: state.registers.map((r) =>
        r.id === reg.id ? { ...r, activeShiftId: shift.id } : r,
      ),
      shifts: [shift, ...state.shifts],
      audit: appendRetailAudit(
        state,
        actor,
        "register.shift_open",
        "shift",
        shift.id,
        `Opened ${reg.name} shift with ₦${openingFloat.toLocaleString("en-NG")} float`,
      ),
    },
  };
}

export function recordCashPaidOut(
  state: RetailState,
  input: { shiftId: string; amount: number; reason: string; staffId?: string },
): RetailState {
  const actor = requireRetailPermission(state, "register.paid_out", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const shift = state.shifts.find((s) => s.id === input.shiftId);
  if (!shift || shift.status !== "open") {
    throw new RetailDomainError("INVALID_STATE", "Open register shift not found.");
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new RetailDomainError("INVALID_INPUT", "Paid-out amount must be positive.");
  }
  if (!input.reason.trim()) {
    throw new RetailDomainError("INVALID_INPUT", "Reason for cash paid-out is required.");
  }
  const amt = Math.round(input.amount);
  const paidOut: CashPaidOut = {
    id: makeId("cpo"),
    shiftId: shift.id,
    amount: amt,
    reason: input.reason.trim(),
    authorizedByStaffId: actor.id,
    createdAt: nowIso(),
  };
  return {
    ...state,
    paidOuts: [paidOut, ...state.paidOuts],
    shifts: state.shifts.map((s) =>
      s.id === shift.id
        ? {
            ...s,
            cashPaidOutsTotal: s.cashPaidOutsTotal + amt,
            expectedCash: s.expectedCash - amt,
          }
        : s,
    ),
    audit: appendRetailAudit(
      state,
      actor,
      "register.paid_out",
      "shift",
      shift.id,
      `Authorized ₦${amt.toLocaleString("en-NG")} cash paid-out on ${shift.registerName}: ${paidOut.reason}`,
    ),
  };
}

export function closeRetailShift(
  state: RetailState,
  input: { shiftId: string; countedCash: number; notes?: string; staffId?: string },
): RetailState {
  const actor = requireRetailPermission(state, "register.shift_open_close", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const shift = state.shifts.find((s) => s.id === input.shiftId);
  if (!shift || shift.status !== "open") {
    throw new RetailDomainError("INVALID_STATE", "Open register shift not found.");
  }
  if (!Number.isFinite(input.countedCash) || input.countedCash < 0) {
    throw new RetailDomainError("INVALID_INPUT", "Counted cash cannot be negative.");
  }
  const counted = Math.round(input.countedCash);
  const expected =
    shift.openingFloat +
    shift.cashSalesTotal -
    shift.cashRefundsTotal -
    shift.cashPaidOutsTotal;
  const variance = counted - expected;
  const needsReview = Math.abs(variance) > state.policy.cashVarianceTolerance;

  return {
    ...state,
    registers: state.registers.map((r) =>
      r.id === shift.registerId ? { ...r, activeShiftId: null } : r,
    ),
    shifts: state.shifts.map((s) =>
      s.id === shift.id
        ? {
            ...s,
            status: needsReview ? "variance_review" : "closed",
            closedAt: nowIso(),
            expectedCash: expected,
            countedCash: counted,
            cashVariance: variance,
            notes: input.notes?.trim() || s.notes,
          }
        : s,
    ),
    audit: appendRetailAudit(
      state,
      actor,
      "register.shift_close",
      "shift",
      shift.id,
      `Closed ${shift.registerName}: expected ₦${expected.toLocaleString("en-NG")}, counted ₦${counted.toLocaleString("en-NG")}, variance ${variance >= 0 ? "+" : ""}₦${variance.toLocaleString("en-NG")}${needsReview ? " (routed for supervisor/finance review)" : ""}`,
    ),
  };
}

export function reviewShiftVariance(
  state: RetailState,
  input: { shiftId: string; outcome: string; staffId?: string },
): RetailState {
  const actor = requireRetailPermission(state, "shift.variance_review", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const shift = state.shifts.find((s) => s.id === input.shiftId);
  if (!shift || shift.status === "open") {
    throw new RetailDomainError("INVALID_STATE", "Closed shift not found for variance review.");
  }
  if (!input.outcome.trim()) {
    throw new RetailDomainError("INVALID_INPUT", "Review outcome note is required.");
  }
  return {
    ...state,
    shifts: state.shifts.map((s) =>
      s.id === shift.id
        ? {
            ...s,
            status: "reconciled",
            varianceReviewedByStaffId: actor.id,
            varianceReviewOutcome: input.outcome.trim(),
          }
        : s,
    ),
    audit: appendRetailAudit(
      state,
      actor,
      "shift.variance_review",
      "shift",
      shift.id,
      `Reviewed ${shift.registerName} variance (${shift.cashVariance ?? 0}): ${input.outcome.trim()}`,
    ),
  };
}

export function suspendOrAssistBasket(
  state: RetailState,
  input: {
    label: string;
    customerName?: string;
    source: "cashier_suspended" | "sales_associate_assisted";
    lines: BasketLine[];
    discountPct?: number;
    discountReason?: string;
    promotionId?: string | null;
    staffId?: string;
  },
): { state: RetailState; basket: SuspendedBasket } {
  const actor = requireRetailPermission(state, "basket.manage", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  if (input.lines.length === 0) {
    throw new RetailDomainError("INVALID_INPUT", "Add at least one product to hold or hand off a basket.");
  }
  const basket: SuspendedBasket = {
    id: makeId("bsk"),
    label: input.label.trim() || (input.source === "sales_associate_assisted" ? "Assisted Basket" : "Held Basket"),
    customerName: input.customerName?.trim() || "Walk-in Customer",
    source: input.source,
    createdByStaffId: actor.id,
    lines: input.lines,
    discountPct: input.discountPct ?? 0,
    discountReason: input.discountReason?.trim() ?? "",
    promotionId: input.promotionId ?? null,
    createdAt: nowIso(),
    resumedAt: null,
    status: "held",
  };
  return {
    basket,
    state: {
      ...state,
      suspendedBaskets: [basket, ...state.suspendedBaskets],
      audit: appendRetailAudit(
        state,
        actor,
        input.source === "sales_associate_assisted" ? "basket.assist_handoff" : "basket.suspend",
        "basket",
        basket.id,
        `${input.source === "sales_associate_assisted" ? "Handed off assisted basket" : "Suspended basket"} "${basket.label}" (${basket.lines.length} line(s))`,
      ),
    },
  };
}

export function markBasketResumed(
  state: RetailState,
  input: { basketId: string; discard?: boolean; staffId?: string },
): RetailState {
  const actor = requireRetailPermission(state, "basket.manage", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const basket = state.suspendedBaskets.find((b) => b.id === input.basketId);
  if (!basket) throw new RetailDomainError("NOT_FOUND", "Basket not found.");
  return {
    ...state,
    suspendedBaskets: state.suspendedBaskets.map((b) =>
      b.id === basket.id
        ? {
            ...b,
            status: input.discard ? "discarded" : "resumed",
            resumedAt: nowIso(),
          }
        : b,
    ),
    audit: appendRetailAudit(
      state,
      actor,
      input.discard ? "basket.discard" : "basket.resume",
      "basket",
      basket.id,
      `${input.discard ? "Discarded" : "Resumed"} basket "${basket.label}"`,
    ),
  };
}

/**
 * Finalizes a retail checkout sale with clientRequestId idempotency.
 * Retrying submission with the same clientRequestId returns the existing sale
 * without creating duplicate sales, tenders, or stock deductions.
 */
export function completeRetailSale(
  state: RetailState,
  input: {
    clientRequestId: string;
    registerId: string;
    lines: {
      productId: string;
      quantity: number;
      overrideUnitPrice?: number;
    }[];
    discountPct?: number;
    discountFixed?: number;
    discountReason?: string;
    discountApprovalId?: string | null;
    promotionId?: string | null;
    tenders: { method: RetailPaymentMethod; amount: number }[];
    customerName?: string;
    assistedByStaffId?: string | null;
    resumedBasketId?: string | null;
    deductFromLocationId?: string;
    staffId?: string;
  },
): { state: RetailState; sale: RetailSale; idempotentHit: boolean } {
  const existing = state.sales.find((s) => s.clientRequestId === input.clientRequestId);
  if (existing) {
    return { state, sale: existing, idempotentHit: true };
  }

  const actor = requireRetailPermission(state, "sale.complete", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
    registerId: input.registerId,
  });
  const reg = state.registers.find((r) => r.id === input.registerId);
  if (!reg) throw new RetailDomainError("NOT_FOUND", "Register not found.");
  if (!reg.activeShiftId) {
    throw new RetailDomainError("SHIFT_REQUIRED", `Open a register shift on ${reg.name} before completing sales.`);
  }
  const shift = state.shifts.find((s) => s.id === reg.activeShiftId && s.status === "open");
  if (!shift) {
    throw new RetailDomainError("SHIFT_REQUIRED", "Active register shift is not open.");
  }
  if (input.lines.length === 0) {
    throw new RetailDomainError("INVALID_INPUT", "Scan or add at least one product before completing sale.");
  }

  const discountPct = input.discountPct ?? 0;
  if (discountPct < 0 || discountPct > 100) {
    throw new RetailDomainError("INVALID_INPUT", "Discount percentage must be between 0 and 100.");
  }
  if (discountPct > 0 && !input.discountApprovalId) {
    requireRetailPermission(state, "discount.apply", {
      staffId: actor.id,
      percent: discountPct,
    });
  }

  const promo = input.promotionId
    ? state.promotions.find((p) => p.id === input.promotionId && p.active) ?? null
    : null;
  const now = nowIso();
  if (promo) {
    if (now < promo.startsAt || now > promo.endsAt) {
      throw new RetailDomainError("INVALID_PROMO", `Promotion "${promo.name}" is outside its effective dates.`);
    }
  }

  const saleLines: SaleLine[] = [];
  let subtotal = 0;
  let promoDiscountTotal = 0;
  let taxTotal = 0;

  for (const line of input.lines) {
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
      throw new RetailDomainError("INVALID_INPUT", "Line quantity must be positive.");
    }
    const product = state.products.find((p) => p.id === line.productId);
    if (!product || !product.active) {
      throw new RetailDomainError("NOT_FOUND", "Product not found or inactive.");
    }
    const basePrice = effectivePriceForLocation(product, reg.locationId);
    let effectivePrice = basePrice;
    if (line.overrideUnitPrice !== undefined && line.overrideUnitPrice !== basePrice) {
      requireRetailPermission(state, "price.override", { staffId: actor.id });
      if (!Number.isFinite(line.overrideUnitPrice) || line.overrideUnitPrice <= 0) {
        throw new RetailDomainError("INVALID_INPUT", "Override price must be positive.");
      }
      effectivePrice = Math.round(line.overrideUnitPrice);
    }
    const qty = product.weighable ? Math.round(line.quantity * 100) / 100 : Math.round(line.quantity);
    const grossLine = Math.round(effectivePrice * qty);

    let linePromoDiscount = 0;
    if (promo && promo.productIds.includes(product.id) && qty >= promo.minQty) {
      linePromoDiscount =
        promo.discountType === "percent"
          ? Math.round((grossLine * promo.value) / 100)
          : Math.min(grossLine, Math.round(promo.value * qty));
    }
    const afterPromo = Math.max(0, grossLine - linePromoDiscount);
    const lineTax = product.taxRatePct > 0 ? Math.round((afterPromo * product.taxRatePct) / 100) : 0;
    subtotal += grossLine;
    promoDiscountTotal += linePromoDiscount;
    taxTotal += lineTax;

    saleLines.push({
      id: makeId("sl"),
      productId: product.id,
      stockItemId: product.stockItemId,
      sku: product.sku,
      name: product.name,
      quantity: qty,
      returnedQty: 0,
      unitLabel: product.sellingUnit,
      originalUnitPrice: basePrice,
      effectiveUnitPrice: effectivePrice,
      costPriceAtSale: product.costPrice,
      lineDiscount: linePromoDiscount,
      taxAmount: lineTax,
      lineTotal: afterPromo + lineTax,
    });
  }

  const pctDiscount = discountPct > 0 ? Math.round(((subtotal - promoDiscountTotal) * discountPct) / 100) : 0;
  const fixedDiscount = input.discountFixed && input.discountFixed > 0 ? Math.round(input.discountFixed) : 0;
  if (fixedDiscount > 0 && !input.discountApprovalId) {
    const effectivePct = subtotal > 0 ? Math.round((fixedDiscount / subtotal) * 100) : 0;
    requireRetailPermission(state, "discount.apply", {
      staffId: actor.id,
      percent: effectivePct,
    });
  }
  const discountTotal = Math.min(subtotal, promoDiscountTotal + pctDiscount + fixedDiscount);
  const totalDue = Math.max(0, subtotal - discountTotal + taxTotal);

  if (input.tenders.length === 0) {
    throw new RetailDomainError("PAYMENT_REQUIRED", "Enter at least one payment tender.");
  }
  for (const t of input.tenders) {
    if (state.meta.merchant && !reg.paymentMethods?.includes(t.method)) throw new RetailDomainError("SETUP_REQUIRED", "This payment method is not enabled on this register.");
    if (!Number.isFinite(t.amount) || t.amount <= 0) {
      throw new RetailDomainError("INVALID_INPUT", "Each tender amount must be positive.");
    }
  }
  const electronicTotal = input.tenders
    .filter((t) => t.method !== "cash")
    .reduce((sum, t) => sum + Math.round(t.amount), 0);
  const cashTendered = input.tenders
    .filter((t) => t.method === "cash")
    .reduce((sum, t) => sum + Math.round(t.amount), 0);
  const totalTendered = electronicTotal + cashTendered;

  if (electronicTotal > totalDue) {
    throw new RetailDomainError(
      "OVERPAYMENT",
      `Electronic tender (₦${electronicTotal.toLocaleString("en-NG")}) cannot exceed total due (₦${totalDue.toLocaleString("en-NG")}).`,
    );
  }
  if (totalTendered < totalDue) {
    throw new RetailDomainError(
      "UNDERPAYMENT",
      `Tendered ₦${totalTendered.toLocaleString("en-NG")} is less than total due ₦${totalDue.toLocaleString("en-NG")}.`,
    );
  }
  const changeDue = Math.max(0, totalTendered - totalDue);
  const netCashAllocated = cashTendered - changeDue;

  const saleId = makeId("sale");
  const receiptNumber = `RCP-${String(state.sales.length + 1001)}`;
  const tenders: TenderAllocation[] = [];
  let cashHandled = false;
  for (const t of input.tenders) {
    const rawAmt = Math.round(t.amount);
    const allocated = t.method === "cash" && !cashHandled ? netCashAllocated : rawAmt;
    if (t.method === "cash") cashHandled = true;
    if (allocated <= 0) continue;
    const isSimulated = t.method !== "cash";
    const tid = makeId("tnd");
    tenders.push({
      id: tid,
      method: t.method,
      amount: allocated,
      isSimulated,
      status: isSimulated ? "simulated_verified" : "recorded_cash",
      reference: isSimulated ? `SIM-${tid.slice(-6).toUpperCase()}` : `CASH-${tid.slice(-6).toUpperCase()}`,
    });
  }

  // Deduct stock from sales floor (fallback to backroom/stockroom if needed)
  const defaultFloorLoc =
    input.deductFromLocationId ?? (state.meta.merchant ? state.inventory.locations.find(l => l.kind === "sales_floor" && l.operationId === state.meta.operationId)?.id ?? "" : findStockLocationId(state, "sales_floor"));
  let nextInventory = state.inventory;
  for (const line of saleLines) {
    const stockItem = nextInventory.items.find((i) => i.id === line.stockItemId);
    if (!stockItem) continue;
    const floorBal = stockItem.balances[defaultFloorLoc] ?? 0;
    const locToUse =
      floorBal >= line.quantity
        ? defaultFloorLoc
        : Object.entries(stockItem.balances).find(([id, q]) => q >= line.quantity && (!state.meta.merchant || state.inventory.locations.some(l => l.id === id && l.operationId === state.meta.operationId)))?.[0] ??
          defaultFloorLoc;
    if (state.meta.merchant && !state.inventory.locations.some(l => l.id === locToUse && l.operationId === state.meta.operationId)) throw new RetailDomainError("STOCK_ALLOCATION", "Stock must be explicitly allocated to this operation before sale.");
    const mov = applyIdempotentMovement(nextInventory, {
      idempotencyKey: `retail_sale:${saleId}:${line.id}`,
      kind: "sale_consumption",
      stockItemId: line.stockItemId,
      stockLocationId: locToUse,
      quantityDelta: -line.quantity,
      unitCost: line.costPriceAtSale,
      sourceProduct: "retail",
      operationId: state.meta.operationId,
      referenceType: "retail_sale",
      referenceId: saleId,
      reason: `Retail sale ${receiptNumber}: ${line.quantity}x ${line.name}`,
      byStaffId: actor.id,
      allowNegative: true,
    });
    nextInventory = mov.state;
  }

  const sale: RetailSale = {
    id: saleId,
    clientRequestId: input.clientRequestId,
    receiptNumber,
    registerId: reg.id,
    shiftId: shift.id,
    locationId: reg.locationId,
    cashierStaffId: actor.id,
    assistedByStaffId: input.assistedByStaffId ?? null,
    customerName: input.customerName?.trim() || "Walk-in Customer",
    lines: saleLines,
    subtotal,
    discountTotal,
    discountReason: input.discountReason?.trim() || (promo ? `Promo: ${promo.name}` : null),
    discountApprovalId: input.discountApprovalId ?? null,
    promotionId: promo?.id ?? null,
    taxTotal,
    totalDue,
    tenders,
    cashTendered,
    changeDue,
    status: "completed",
    createdAt: now,
  };

  const nextShifts = state.shifts.map((sh) =>
    sh.id === shift.id
      ? {
          ...sh,
          cashSalesTotal: sh.cashSalesTotal + netCashAllocated,
          electronicSalesTotal: sh.electronicSalesTotal + electronicTotal,
          expectedCash: sh.expectedCash + netCashAllocated,
        }
      : sh,
  );

  const nextSuspended = input.resumedBasketId
    ? state.suspendedBaskets.map((b) =>
        b.id === input.resumedBasketId ? { ...b, status: "resumed" as const, resumedAt: now } : b,
      )
    : state.suspendedBaskets;

  return {
    sale,
    idempotentHit: false,
    state: {
      ...state,
      inventory: nextInventory,
      shifts: nextShifts,
      suspendedBaskets: nextSuspended,
      sales: [sale, ...state.sales],
      audit: appendRetailAudit(
        state,
        actor,
        "sale.complete",
        "sale",
        sale.id,
        `Completed ${receiptNumber} for ₦${totalDue.toLocaleString("en-NG")} (cash ₦${netCashAllocated.toLocaleString("en-NG")}, simulated electronic ₦${electronicTotal.toLocaleString("en-NG")})`,
      ),
    },
  };
}

/**
 * Processes sellable returns (restock to sellable floor), damaged returns (route to
 * damaged quarantine — never sellable stock), and exchanges (net difference due).
 */
export function processRetailReturn(
  state: RetailState,
  input: {
    idempotencyKey: string;
    saleId: string;
    productId: string;
    quantity: number;
    disposition: "sellable" | "damaged" | "exchange";
    refundMethod: RetailPaymentMethod | "exchange_credit";
    exchangeProductId?: string;
    exchangeQuantity?: number;
    additionalPaymentMethod?: RetailPaymentMethod;
    reason: string;
    approvalId?: string | null;
    staffId?: string;
  },
): { state: RetailState; record: RetailReturn; idempotentHit: boolean } {
  const existing = state.returns.find((r) => r.idempotencyKey === input.idempotencyKey);
  if (existing) return { state, record: existing, idempotentHit: true };

  const sale = state.sales.find((s) => s.id === input.saleId);
  if (!sale || sale.status === "voided") {
    throw new RetailDomainError("NOT_FOUND", "Original completed sale receipt not found.");
  }
  const saleLine = sale.lines.find((l) => l.productId === input.productId);
  if (!saleLine) {
    throw new RetailDomainError("NOT_FOUND", "Product was not on that receipt.");
  }
  const remainingReturnable = saleLine.quantity - saleLine.returnedQty;
  if (!Number.isFinite(input.quantity) || input.quantity <= 0 || input.quantity > remainingReturnable) {
    throw new RetailDomainError(
      "INVALID_INPUT",
      `Return quantity must be between 1 and ${remainingReturnable}.`,
    );
  }
  if (!input.reason.trim()) {
    throw new RetailDomainError("INVALID_INPUT", "Return reason is required.");
  }
  const qty = Math.round(input.quantity);
  const unitRefund = Math.round(saleLine.lineTotal / saleLine.quantity);
  const originalValue = unitRefund * qty;

  const actor = requireRetailPermission(state, "return.create", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
    ...(input.approvalId ? {} : { amount: originalValue }),
  });

  let exchangeProduct = null;
  let exchangeQty = 0;
  let exchangeValue = 0;
  let netDifferenceDue = 0;
  let refundAmount = originalValue;

  if (input.disposition === "exchange") {
    exchangeProduct = state.products.find((p) => p.id === input.exchangeProductId && p.active) ?? null;
    if (!exchangeProduct) {
      throw new RetailDomainError("NOT_FOUND", "Select a valid replacement product for exchange.");
    }
    exchangeQty = Math.max(1, Math.round(input.exchangeQuantity ?? 1));
    const exPrice = effectivePriceForLocation(exchangeProduct, sale.locationId);
    exchangeValue = exPrice * exchangeQty;
    netDifferenceDue = Math.max(0, exchangeValue - originalValue);
    refundAmount = Math.max(0, originalValue - exchangeValue);
  }

  const retId = makeId("ret");
  const sellableLoc = findStockLocationId(state, "sales_floor");
  const damagedLoc = findStockLocationId(state, "damaged_quarantine");
  let nextInventory = state.inventory;

  if (input.disposition === "sellable" || input.disposition === "exchange") {
    nextInventory = applyIdempotentMovement(nextInventory, {
      idempotencyKey: `ret_restock:${retId}:${saleLine.stockItemId}`,
      kind: "return_restock",
      stockItemId: saleLine.stockItemId,
      stockLocationId: sellableLoc,
      quantityDelta: qty,
      unitCost: saleLine.costPriceAtSale,
      sourceProduct: "retail",
      operationId: state.meta.operationId,
      referenceType: "retail_return",
      referenceId: retId,
      reason: `Sellable return from ${sale.receiptNumber}: ${input.reason.trim()}`,
      byStaffId: actor.id,
      approvalId: input.approvalId ?? null,
    }).state;
  } else {
    nextInventory = applyIdempotentMovement(nextInventory, {
      idempotencyKey: `ret_damaged:${retId}:${saleLine.stockItemId}`,
      kind: "return_damaged",
      stockItemId: saleLine.stockItemId,
      stockLocationId: damagedLoc,
      quantityDelta: qty,
      unitCost: saleLine.costPriceAtSale,
      sourceProduct: "retail",
      operationId: state.meta.operationId,
      referenceType: "retail_return",
      referenceId: retId,
      reason: `Damaged return quarantined from ${sale.receiptNumber} (non-sellable): ${input.reason.trim()}`,
      byStaffId: actor.id,
      approvalId: input.approvalId ?? null,
    }).state;
  }

  if (input.disposition === "exchange" && exchangeProduct) {
    nextInventory = applyIdempotentMovement(nextInventory, {
      idempotencyKey: `ret_exchange_out:${retId}:${exchangeProduct.stockItemId}`,
      kind: "sale_consumption",
      stockItemId: exchangeProduct.stockItemId,
      stockLocationId: sellableLoc,
      quantityDelta: -exchangeQty,
      unitCost: exchangeProduct.costPrice,
      sourceProduct: "retail",
      operationId: state.meta.operationId,
      referenceType: "retail_return",
      referenceId: retId,
      reason: `Exchange issue (${exchangeQty}x ${exchangeProduct.name}) linked to ${sale.receiptNumber}`,
      byStaffId: actor.id,
      allowNegative: true,
    }).state;
  }

  const record: RetailReturn = {
    id: retId,
    idempotencyKey: input.idempotencyKey,
    originalSaleId: sale.id,
    originalReceiptNumber: sale.receiptNumber,
    disposition: input.disposition,
    productId: saleLine.productId,
    productName: saleLine.name,
    quantity: qty,
    originalUnitPrice: unitRefund,
    refundAmount,
    refundMethod: input.disposition === "exchange" && refundAmount === 0 ? "exchange_credit" : input.refundMethod,
    exchangeProductId: exchangeProduct?.id ?? null,
    exchangeProductName: exchangeProduct?.name ?? null,
    exchangeUnitPrice: exchangeProduct ? effectivePriceForLocation(exchangeProduct, sale.locationId) : null,
    exchangeQuantity: exchangeProduct ? exchangeQty : null,
    netDifferenceDue,
    additionalPaymentMethod: netDifferenceDue > 0 ? (input.additionalPaymentMethod ?? "cash") : null,
    reason: input.reason.trim(),
    approvalId: input.approvalId ?? null,
    processedByStaffId: actor.id,
    createdAt: nowIso(),
  };

  const openShift = state.shifts.find((sh) => sh.status === "open" && sh.registerId === sale.registerId) ??
    state.shifts.find((sh) => sh.status === "open");

  const nextShifts = openShift
    ? state.shifts.map((sh) => {
        if (sh.id !== openShift.id) return sh;
        const cashOut = record.refundMethod === "cash" ? record.refundAmount : 0;
        const cashIn =
          record.netDifferenceDue > 0 && record.additionalPaymentMethod === "cash"
            ? record.netDifferenceDue
            : 0;
        const elecIn =
          record.netDifferenceDue > 0 &&
          record.additionalPaymentMethod &&
          record.additionalPaymentMethod !== "cash"
            ? record.netDifferenceDue
            : 0;
        return {
          ...sh,
          cashSalesTotal: sh.cashSalesTotal + cashIn,
          cashRefundsTotal: sh.cashRefundsTotal + cashOut,
          electronicSalesTotal: sh.electronicSalesTotal + elecIn,
          expectedCash: sh.expectedCash + cashIn - cashOut,
        };
      })
    : state.shifts;

  const nextSales = state.sales.map((s) => {
    if (s.id !== sale.id) return s;
    const lines = s.lines.map((l) =>
      l.id === saleLine.id ? { ...l, returnedQty: l.returnedQty + qty } : l,
    );
    const allReturned = lines.every((l) => l.returnedQty >= l.quantity);
    return {
      ...s,
      lines,
      status: allReturned ? ("returned" as const) : ("partially_returned" as const),
    };
  });

  return {
    record,
    idempotentHit: false,
    state: {
      ...state,
      inventory: nextInventory,
      shifts: nextShifts,
      sales: nextSales,
      returns: [record, ...state.returns],
      audit: appendRetailAudit(
        state,
        actor,
        `return.${input.disposition}`,
        "return",
        record.id,
        input.disposition === "exchange"
          ? `Exchanged ${qty}x ${saleLine.name} for ${exchangeQty}x ${exchangeProduct?.name} (diff due ₦${netDifferenceDue.toLocaleString("en-NG")})`
          : `Processed ${input.disposition} return of ${qty}x ${saleLine.name} (₦${refundAmount.toLocaleString("en-NG")})`,
      ),
    },
  };
}

export function voidRetailSale(
  state: RetailState,
  input: { saleId: string; reason: string; staffId?: string },
): RetailState {
  const sale = state.sales.find((s) => s.id === input.saleId);
  if (!sale || sale.status === "voided") {
    throw new RetailDomainError("NOT_FOUND", "Sale not found or already voided.");
  }
  const actor = requireRetailPermission(state, "sale.void", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
    amount: sale.totalDue,
  });
  if (!input.reason.trim()) {
    throw new RetailDomainError("INVALID_INPUT", "Void reason is required.");
  }
  const sellableLoc = findStockLocationId(state, "sales_floor");
  let nextInventory = state.inventory;
  for (const line of sale.lines) {
    const qtyToRestore = line.quantity - line.returnedQty;
    if (qtyToRestore <= 0) continue;
    nextInventory = applyIdempotentMovement(nextInventory, {
      idempotencyKey: `void_restore:${sale.id}:${line.id}`,
      kind: "return_restock",
      stockItemId: line.stockItemId,
      stockLocationId: sellableLoc,
      quantityDelta: qtyToRestore,
      unitCost: line.costPriceAtSale,
      sourceProduct: "retail",
      operationId: state.meta.operationId,
      referenceType: "retail_return",
      referenceId: sale.id,
      reason: `Voided sale ${sale.receiptNumber}: ${input.reason.trim()}`,
      byStaffId: actor.id,
    }).state;
  }
  const cashAmt = sale.tenders
    .filter((t) => t.method === "cash")
    .reduce((sum, t) => sum + t.amount, 0);
  const elecAmt = sale.tenders
    .filter((t) => t.method !== "cash")
    .reduce((sum, t) => sum + t.amount, 0);

  return {
    ...state,
    inventory: nextInventory,
    sales: state.sales.map((s) => (s.id === sale.id ? { ...s, status: "voided" } : s)),
    shifts: state.shifts.map((sh) =>
      sh.id === sale.shiftId && sh.status === "open"
        ? {
            ...sh,
            cashSalesTotal: Math.max(0, sh.cashSalesTotal - cashAmt),
            electronicSalesTotal: Math.max(0, sh.electronicSalesTotal - elecAmt),
            expectedCash: sh.expectedCash - cashAmt,
          }
        : sh,
    ),
    audit: appendRetailAudit(
      state,
      actor,
      "sale.void",
      "sale",
      sale.id,
      `Voided ${sale.receiptNumber} (₦${sale.totalDue.toLocaleString("en-NG")}): ${input.reason.trim()}`,
    ),
  };
}