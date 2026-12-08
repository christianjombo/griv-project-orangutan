import {
  appendAudit,
  getActor,
  makeId,
  normalizeGuestKey,
  nowIso,
  requirePermission,
  tabActiveSubtotal,
} from "./helpers";
import { cancelOrderItem } from "./service-ops";
import {
  ServeDomainError,
  type ApprovalKind,
  type ApprovalRequest,
  type BillAllocation,
  type GuestComplaint,
  type PaymentMethod,
  type RegisterShift,
  type ServeBill,
  type ServePayment,
  type ServeState,
} from "./types";

export function openRegisterShift(
  state: ServeState,
  input: { registerId: string; openingFloat: number; notes?: string; staffId?: string },
): { state: ServeState; shift: RegisterShift } {
  const actor = requirePermission(state, "shift.open_close", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const register = state.registers.find((r) => r.id === input.registerId);
  if (!register) throw new ServeDomainError("NOT_FOUND", "Register not found.");
  if (register.activeShiftId) {
    throw new ServeDomainError("SHIFT_ALREADY_OPEN", `${register.name} already has an open shift.`);
  }
  if (!Number.isFinite(input.openingFloat) || input.openingFloat < 0) {
    throw new ServeDomainError("INVALID_INPUT", "Opening float cannot be negative.");
  }
  const floatAmt = Math.round(input.openingFloat);
  const shift: RegisterShift = {
    id: makeId("shf"),
    registerId: register.id,
    registerName: register.name,
    staffId: actor.id,
    staffName: actor.name,
    status: "open",
    openedAt: nowIso(),
    closedAt: null,
    openingFloat: floatAmt,
    expectedCash: floatAmt,
    countedCash: null,
    cashVariance: null,
    simulatedElectronicTotal: 0,
    notes: input.notes?.trim() ?? "",
  };
  return {
    shift,
    state: {
      ...state,
      registers: state.registers.map((r) =>
        r.id === register.id ? { ...r, activeShiftId: shift.id } : r,
      ),
      shifts: [shift, ...state.shifts],
      audit: appendAudit(
        state,
        actor,
        "shift.open",
        "register_shift",
        shift.id,
        `Opened ${register.name} shift with float ${floatAmt.toLocaleString("en-NG")}`,
      ),
    },
  };
}

export function closeRegisterShift(
  state: ServeState,
  input: { shiftId: string; countedCash: number; notes?: string; staffId?: string },
): ServeState {
  const actor = requirePermission(state, "shift.open_close", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const shift = state.shifts.find((s) => s.id === input.shiftId);
  if (!shift || shift.status === "closed") {
    throw new ServeDomainError("NOT_FOUND", "Open shift not found.");
  }
  if (!Number.isFinite(input.countedCash) || input.countedCash < 0) {
    throw new ServeDomainError("INVALID_INPUT", "Counted cash cannot be negative.");
  }
  const counted = Math.round(input.countedCash);
  const variance = counted - shift.expectedCash;
  const now = nowIso();
  return {
    ...state,
    registers: state.registers.map((r) =>
      r.id === shift.registerId ? { ...r, activeShiftId: null } : r,
    ),
    shifts: state.shifts.map((s) =>
      s.id === shift.id
        ? {
            ...s,
            status: "closed",
            closedAt: now,
            countedCash: counted,
            cashVariance: variance,
            notes: input.notes?.trim() || s.notes,
          }
        : s,
    ),
    audit: appendAudit(
      state,
      actor,
      "shift.close",
      "register_shift",
      shift.id,
      `Closed ${shift.registerName}: expected ${shift.expectedCash.toLocaleString("en-NG")}, counted ${counted.toLocaleString("en-NG")} (variance ${variance >= 0 ? "+" : ""}${variance.toLocaleString("en-NG")})`,
    ),
  };
}

export function generateBillForTab(
  state: ServeState,
  input: { tabId: string; label?: string; staffId?: string },
): { state: ServeState; bill: ServeBill; allocation: BillAllocation } {
  const actor = requirePermission(state, "bill.manage", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const tab = state.tabs.find((t) => t.id === input.tabId);
  if (!tab) throw new ServeDomainError("NOT_FOUND", "Tab not found.");
  if (tab.status === "merged") {
    throw new ServeDomainError("TAB_MERGED", "This tab was merged into another tab.");
  }
  const existing = state.bills.find(
    (b) => b.tabIds.includes(tab.id) && b.status !== "voided",
  );
  if (existing) {
    const firstAlloc = state.allocations.find((a) => a.billId === existing.id);
    if (firstAlloc) return { state, bill: existing, allocation: firstAlloc };
  }
  const subtotal = tabActiveSubtotal(state, [tab.id]);
  if (subtotal <= 0) {
    throw new ServeDomainError("EMPTY_TAB", "Tab has no billable charges yet.");
  }
  const billId = makeId("bill");
  const now = nowIso();
  const bill: ServeBill = {
    id: billId,
    tabIds: [tab.id],
    label: input.label?.trim() || tab.label,
    subtotal,
    discountAmount: 0,
    discountReason: null,
    discountApprovalId: null,
    totalDue: subtotal,
    paidAmount: 0,
    status: "open",
    splitMode: "none",
    createdAt: now,
    closedAt: null,
  };
  const itemIds = state.orderItems
    .filter((i) => i.tabId === tab.id && i.status !== "cancelled" && i.status !== "unavailable")
    .map((i) => i.id);
  const allocation: BillAllocation = {
    id: makeId("alc"),
    billId,
    payerName: tab.ownerGuestName,
    guestKey: normalizeGuestKey(tab.ownerGuestName),
    amountDue: subtotal,
    amountPaid: 0,
    itemIds,
    status: "unpaid",
  };
  return {
    bill,
    allocation,
    state: {
      ...state,
      bills: [bill, ...state.bills],
      allocations: [allocation, ...state.allocations],
      audit: appendAudit(
        state,
        actor,
        "bill.create",
        "bill",
        billId,
        `Generated bill ${bill.label} for ${subtotal.toLocaleString("en-NG")}`,
      ),
    },
  };
}

export function splitBill(
  state: ServeState,
  input: {
    billId: string;
    mode: "equal" | "custom" | "by_item";
    payerNames?: string[];
    customAllocations?: { payerName: string; amountDue: number; itemIds?: string[] }[];
    staffId?: string;
  },
): { state: ServeState; allocations: BillAllocation[] } {
  const actor = requirePermission(state, "bill.manage", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  if (state.meta.merchant && !state.serviceConfiguration?.allowSplit) throw new ServeDomainError("SETUP_REQUIRED", "Split billing is not enabled for this operation.");
  const bill = state.bills.find((b) => b.id === input.billId);
  if (!bill || bill.status === "voided" || bill.status === "settled") {
    throw new ServeDomainError("INVALID_STATE", "Only open bills can be split.");
  }
  if (bill.paidAmount > 0) {
    throw new ServeDomainError(
      "PARTIALLY_SETTLED",
      "Cannot re-split a bill after payments have already been applied. Settle remaining allocations or record a new allocation.",
    );
  }

  let newAllocs: BillAllocation[] = [];
  if (input.mode === "equal") {
    const names = (input.payerNames ?? []).map((n) => n.trim()).filter(Boolean);
    if (names.length < 2) {
      throw new ServeDomainError("INVALID_INPUT", "Provide at least 2 guests for an equal split.");
    }
    const base = Math.floor(bill.totalDue / names.length);
    let remainder = bill.totalDue - base * names.length;
    newAllocs = names.map((name) => {
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder -= 1;
      return {
        id: makeId("alc"),
        billId: bill.id,
        payerName: name,
        guestKey: normalizeGuestKey(name),
        amountDue: base + extra,
        amountPaid: 0,
        itemIds: [],
        status: "unpaid",
      };
    });
  } else {
    const rows = input.customAllocations ?? [];
    if (rows.length < 2) {
      throw new ServeDomainError("INVALID_INPUT", "Provide at least 2 split allocations.");
    }
    const total = rows.reduce((s, r) => s + Math.round(r.amountDue), 0);
    if (total !== bill.totalDue) {
      throw new ServeDomainError(
        "SPLIT_MISMATCH",
        `Split allocations (${total.toLocaleString("en-NG")}) must equal bill total (${bill.totalDue.toLocaleString("en-NG")}).`,
      );
    }
    for (const r of rows) {
      if (!r.payerName.trim() || r.amountDue <= 0) {
        throw new ServeDomainError("INVALID_INPUT", "Each split allocation needs a guest name and positive amount.");
      }
    }
    newAllocs = rows.map((r) => ({
      id: makeId("alc"),
      billId: bill.id,
      payerName: r.payerName.trim(),
      guestKey: normalizeGuestKey(r.payerName),
      amountDue: Math.round(r.amountDue),
      amountPaid: 0,
      itemIds: r.itemIds ?? [],
      status: "unpaid",
    }));
  }

  const preserved = state.allocations.filter((a) => a.billId !== bill.id);
  return {
    allocations: newAllocs,
    state: {
      ...state,
      bills: state.bills.map((b) => (b.id === bill.id ? { ...b, splitMode: input.mode } : b)),
      allocations: [...newAllocs, ...preserved],
      audit: appendAudit(
        state,
        actor,
        "bill.split",
        "bill",
        bill.id,
        `Split ${bill.label} (${input.mode}) into ${newAllocs.length} allocations totaling ${bill.totalDue.toLocaleString("en-NG")}`,
      ),
    },
  };
}

export function recordPayment(
  state: ServeState,
  input: {
    idempotencyKey: string;
    billId: string;
    allocationId: string;
    method: PaymentMethod;
    amount: number;
    payerName?: string;
    registerShiftId?: string | null;
    staffId?: string;
  },
): { state: ServeState; payment: ServePayment } {
  const actor = requirePermission(state, "bill.settle", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const existing = state.payments.find((p) => p.idempotencyKey === input.idempotencyKey);
  if (existing) return { state, payment: existing };

  const bill = state.bills.find((b) => b.id === input.billId);
  if (!bill || bill.status === "voided") {
    throw new ServeDomainError("NOT_FOUND", "Bill not found.");
  }
  const alloc = state.allocations.find(
    (a) => a.id === input.allocationId && a.billId === bill.id,
  );
  if (!alloc) throw new ServeDomainError("NOT_FOUND", "Bill allocation not found.");
  const remaining = Math.max(0, alloc.amountDue - alloc.amountPaid);
  if (remaining === 0) {
    throw new ServeDomainError("ALREADY_SETTLED", "This allocation is already fully paid.");
  }
  const amt = Math.round(input.amount);
  if (!Number.isFinite(amt) || amt <= 0) {
    throw new ServeDomainError("INVALID_INPUT", "Payment amount must be greater than zero.");
  }
  if (amt > remaining) {
    throw new ServeDomainError(
      "OVERPAYMENT",
      `Payment (${amt.toLocaleString("en-NG")}) exceeds remaining balance (${remaining.toLocaleString("en-NG")}).`,
    );
  }
  const openShift = input.registerShiftId
    ? state.shifts.find((s) => s.id === input.registerShiftId && s.status === "open")
    : state.shifts.find((s) => s.status === "open");
  if (state.meta.merchant && (!openShift || !state.registers.find(r => r.id === openShift.registerId)?.paymentMethods?.includes(input.method))) throw new ServeDomainError("SETUP_REQUIRED", "Open a configured register and select an accepted payment method.");
  if (input.method === "cash" && !openShift) {
    throw new ServeDomainError(
      "SHIFT_REQUIRED",
      "Open a register shift before recording cash payments.",
    );
  }

  const isSimulated = input.method !== "cash";
  const now = nowIso();
  const payId = makeId("pay");
  const payment: ServePayment = {
    id: payId,
    idempotencyKey: input.idempotencyKey,
    billId: bill.id,
    allocationId: alloc.id,
    registerShiftId: openShift?.id ?? null,
    payerName: input.payerName?.trim() || alloc.payerName,
    method: input.method,
    amount: amt,
    status: isSimulated ? "simulated_verified" : "recorded_cash",
    isSimulated,
    recordedByStaffId: actor.id,
    createdAt: now,
    reference: isSimulated
      ? `SIM-${payId.slice(-6).toUpperCase()}`
      : `CASH-${payId.slice(-6).toUpperCase()}`,
  };

  const nextAllocPaid = alloc.amountPaid + amt;
  const nextAllocStatus = nextAllocPaid >= alloc.amountDue ? "paid" : "partially_paid";
  const nextBillPaid = bill.paidAmount + amt;
  const nextBillSettled = nextBillPaid >= bill.totalDue;
  const nextBillStatus = nextBillSettled ? "settled" : "partially_paid";

  const nextState: ServeState = {
    ...state,
    payments: [payment, ...state.payments],
    allocations: state.allocations.map((a) =>
      a.id === alloc.id ? { ...a, amountPaid: nextAllocPaid, status: nextAllocStatus } : a,
    ),
    bills: state.bills.map((b) =>
      b.id === bill.id
        ? {
            ...b,
            paidAmount: nextBillPaid,
            status: nextBillStatus,
            closedAt: nextBillSettled ? now : b.closedAt,
          }
        : b,
    ),
    tabs: nextBillSettled
      ? state.tabs.map((t) => (bill.tabIds.includes(t.id) ? { ...t, status: "settled" } : t))
      : state.tabs,
    shifts: openShift
      ? state.shifts.map((sh) =>
          sh.id === openShift.id
            ? {
                ...sh,
                expectedCash: input.method === "cash" ? sh.expectedCash + amt : sh.expectedCash,
                simulatedElectronicTotal: isSimulated
                  ? sh.simulatedElectronicTotal + amt
                  : sh.simulatedElectronicTotal,
              }
            : sh,
        )
      : state.shifts,
    audit: appendAudit(
      state,
      actor,
      "payment.record",
      "payment",
      payId,
      `Recorded ${isSimulated ? "simulated " : ""}${input.method} payment of ${amt.toLocaleString("en-NG")} for ${payment.payerName} on ${bill.label}`,
    ),
  };
  return { state: nextState, payment };
}

export function applyBillDiscount(
  state: ServeState,
  input: {
    billId: string;
    percent: number;
    reason: string;
    approvalId?: string;
    staffId?: string;
  },
): ServeState {
  const pct = Number(input.percent);
  if (!Number.isFinite(pct) || pct <= 0 || pct > 100) {
    throw new ServeDomainError("INVALID_INPUT", "Discount percentage must be between 1 and 100.");
  }
  const actor = requirePermission(state, "discount.apply", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
    percent: pct,
  });
  const bill = state.bills.find((b) => b.id === input.billId);
  if (!bill || bill.status === "settled" || bill.status === "voided") {
    throw new ServeDomainError("INVALID_STATE", "Discounts can only be applied to open bills.");
  }
  if (bill.paidAmount > 0) {
    throw new ServeDomainError("INVALID_STATE", "Cannot discount a bill with existing payments.");
  }
  const discountAmount = Math.round((bill.subtotal * pct) / 100);
  const totalDue = Math.max(0, bill.subtotal - discountAmount);
  return {
    ...state,
    bills: state.bills.map((b) =>
      b.id === bill.id
        ? {
            ...b,
            discountAmount,
            discountReason: input.reason.trim() || `${pct}% discount`,
            discountApprovalId: input.approvalId ?? null,
            totalDue,
          }
        : b,
    ),
    allocations:
      bill.splitMode === "none"
        ? state.allocations.map((a) => (a.billId === bill.id ? { ...a, amountDue: totalDue } : a))
        : state.allocations,
    audit: appendAudit(
      state,
      actor,
      "bill.discount",
      "bill",
      bill.id,
      `Applied ${pct}% discount (-${discountAmount.toLocaleString("en-NG")}) to ${bill.label}: ${input.reason}`,
    ),
  };
}

export function recordRefund(
  state: ServeState,
  input: {
    idempotencyKey: string;
    paymentId: string;
    amount: number;
    reason: string;
    approvalId?: string | null;
    staffId?: string;
  },
): ServeState {
  const existing = state.refunds.find((r) => r.idempotencyKey === input.idempotencyKey);
  if (existing) return state;
  const payment = state.payments.find((p) => p.id === input.paymentId);
  if (!payment || payment.status === "refunded") {
    throw new ServeDomainError("NOT_FOUND", "Refundable payment not found.");
  }
  const amt = Math.round(input.amount);
  if (!Number.isFinite(amt) || amt <= 0 || amt > payment.amount) {
    throw new ServeDomainError("INVALID_INPUT", "Refund amount must be between 1 and the original payment.");
  }
  const actor = requirePermission(state, "bill.refund", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
    amount: amt,
  });
  const refund = {
    id: makeId("rfd"),
    idempotencyKey: input.idempotencyKey,
    paymentId: payment.id,
    billId: payment.billId,
    amount: amt,
    reason: input.reason.trim() || "Guest refund",
    approvalId: input.approvalId ?? null,
    recordedByStaffId: actor.id,
    createdAt: nowIso(),
  };
  const full = amt === payment.amount;
  return {
    ...state,
    refunds: [refund, ...state.refunds],
    payments: state.payments.map((p) =>
      p.id === payment.id && full ? { ...p, status: "refunded" } : p,
    ),
    bills: state.bills.map((b) =>
      b.id === payment.billId
        ? {
            ...b,
            paidAmount: Math.max(0, b.paidAmount - amt),
            status: full && b.paidAmount - amt <= 0 ? "refunded" : "partially_paid",
          }
        : b,
    ),
    shifts:
      payment.method === "cash" && payment.registerShiftId
        ? state.shifts.map((sh) =>
            sh.id === payment.registerShiftId && sh.status === "open"
              ? { ...sh, expectedCash: Math.max(0, sh.expectedCash - amt) }
              : sh,
          )
        : state.shifts,
    audit: appendAudit(
      state,
      actor,
      "payment.refund",
      "refund",
      refund.id,
      `Refunded ${amt.toLocaleString("en-NG")} against payment ${payment.reference}: ${refund.reason}`,
    ),
  };
}

export function mergeTabsAuthorized(
  state: ServeState,
  input: { sourceTabId: string; targetTabId: string; reason?: string; staffId?: string },
): ServeState {
  const actor = requirePermission(state, "tab.merge", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  if (input.sourceTabId === input.targetTabId) {
    throw new ServeDomainError("INVALID_INPUT", "Choose two different tabs to merge.");
  }
  const src = state.tabs.find((t) => t.id === input.sourceTabId);
  const dst = state.tabs.find((t) => t.id === input.targetTabId);
  if (!src || !dst || src.status !== "open" || dst.status !== "open") {
    throw new ServeDomainError("INVALID_STATE", "Both tabs must be open to merge.");
  }
  const srcHasPaidBill = state.bills.some(
    (b) => b.tabIds.includes(src.id) && b.paidAmount > 0 && b.status !== "voided",
  );
  if (srcHasPaidBill) {
    throw new ServeDomainError("INVALID_STATE", "Cannot merge a tab that already has payments.");
  }
  const now = nowIso();
  const movedItems = state.orderItems.map((i) =>
    i.tabId === src.id ? { ...i, tabId: dst.id } : i,
  );
  const voidedBills = state.bills.map((b) =>
    b.tabIds.includes(src.id) && b.paidAmount === 0
      ? { ...b, status: "voided" as const, closedAt: now }
      : b,
  );
  let next: ServeState = {
    ...state,
    orderItems: movedItems,
    bills: voidedBills,
    tabs: state.tabs.map((t) =>
      t.id === src.id
        ? {
            ...t,
            status: "merged",
            mergedIntoTabId: dst.id,
            transferredFromSessionId: src.sessionId,
            closedAt: now,
          }
        : t,
    ),
    audit: appendAudit(
      state,
      actor,
      "tab.merge",
      "tab",
      src.id,
      `Authorized transfer/merge of ${src.label} into ${dst.label}${input.reason ? ` (${input.reason})` : ""}`,
    ),
  };
  const openDstBill = next.bills.find(
    (b) => b.tabIds.includes(dst.id) && b.status !== "voided" && b.status !== "settled",
  );
  if (openDstBill) {
    const subtotal = tabActiveSubtotal(next, openDstBill.tabIds);
    const totalDue = Math.max(0, subtotal - openDstBill.discountAmount);
    next = {
      ...next,
      bills: next.bills.map((b) =>
        b.id === openDstBill.id ? { ...b, subtotal, totalDue } : b,
      ),
      allocations:
        openDstBill.splitMode === "none"
          ? next.allocations.map((a) =>
              a.billId === openDstBill.id ? { ...a, amountDue: totalDue } : a,
            )
          : next.allocations,
    };
  }
  return next;
}

export function requestApproval(
  state: ServeState,
  input: {
    kind: ApprovalKind;
    targetId: string;
    amount: number;
    percent?: number;
    reason: string;
    payload?: Record<string, string | number | boolean | null>;
    staffId?: string;
  },
): { state: ServeState; approval: ApprovalRequest } {
  const actor = getActor(state, input.staffId);
  if (!input.reason.trim()) {
    throw new ServeDomainError("INVALID_INPUT", "Provide a reason for the approval request.");
  }
  const approval: ApprovalRequest = {
    id: makeId("apr"),
    kind: input.kind,
    status: "pending",
    requestedByStaffId: actor.id,
    targetId: input.targetId,
    amount: Math.round(input.amount),
    ...(input.percent !== undefined ? { percent: input.percent } : {}),
    reason: input.reason.trim(),
    payload: input.payload ?? {},
    decidedByStaffId: null,
    decisionNote: null,
    createdAt: nowIso(),
    decidedAt: null,
  };
  return {
    approval,
    state: {
      ...state,
      approvals: [approval, ...state.approvals],
      audit: appendAudit(
        state,
        actor,
        "approval.request",
        "approval",
        approval.id,
        `Requested ${input.kind} approval (${input.reason.trim()})`,
      ),
    },
  };
}

export function decideApproval(
  state: ServeState,
  input: { approvalId: string; decision: "approved" | "rejected"; note?: string; staffId?: string },
): ServeState {
  const actor = requirePermission(state, "approval.decide", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const req = state.approvals.find((a) => a.id === input.approvalId);
  if (state.meta.merchant && req?.requestedByStaffId === actor.id) throw new ServeDomainError("SEPARATE_APPROVER", "Another authorized person must review your request.");
  if (!req || req.status !== "pending") {
    throw new ServeDomainError("NOT_FOUND", "Pending approval request not found.");
  }
  const now = nowIso();
  let next: ServeState = {
    ...state,
    approvals: state.approvals.map((a) =>
      a.id === req.id
        ? {
            ...a,
            status: input.decision,
            decidedByStaffId: actor.id,
            decisionNote: input.note?.trim() || null,
            decidedAt: now,
          }
        : a,
    ),
  };
  if (input.decision === "approved") {
    if (req.kind === "discount") {
      next = applyBillDiscount(next, {
        billId: req.targetId,
        percent: req.percent ?? 10,
        reason: req.reason,
        approvalId: req.id,
        staffId: actor.id,
      });
    } else if (req.kind === "post_prep_cancel") {
      next = cancelOrderItem(next, {
        orderItemId: req.targetId,
        reason: req.reason,
        approvalId: req.id,
        staffId: actor.id,
      });
    } else if (req.kind === "refund") {
      next = recordRefund(next, {
        idempotencyKey: `apr_rfd_${req.id}`,
        paymentId: req.targetId,
        amount: req.amount,
        reason: req.reason,
        approvalId: req.id,
        staffId: actor.id,
      });
    } else if (req.kind === "tab_merge" || req.kind === "tab_transfer") {
      const targetTabId = String(req.payload["targetTabId"] ?? "");
      if (targetTabId) {
        next = mergeTabsAuthorized(next, {
          sourceTabId: req.targetId,
          targetTabId,
          reason: req.reason,
          staffId: actor.id,
        });
      }
    }
  }
  return {
    ...next,
    audit: appendAudit(
      next,
      actor,
      `approval.${input.decision}`,
      "approval",
      req.id,
      `${input.decision === "approved" ? "Approved" : "Rejected"} ${req.kind} request (${req.reason})`,
    ),
  };
}

export function logComplaint(
  state: ServeState,
  input: {
    sessionId: string | null;
    guestName: string;
    category: GuestComplaint["category"];
    summary: string;
    staffId?: string;
  },
): ServeState {
  const actor = requirePermission(state, "complaint.manage", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  if (!input.summary.trim()) {
    throw new ServeDomainError("INVALID_INPUT", "Enter complaint details.");
  }
  const complaint: GuestComplaint = {
    id: makeId("cmp"),
    sessionId: input.sessionId,
    guestName: input.guestName.trim() || "Guest",
    category: input.category,
    summary: input.summary.trim(),
    status: "open",
    resolutionNote: "",
    createdByStaffId: actor.id,
    resolvedByStaffId: null,
    createdAt: nowIso(),
  };
  return {
    ...state,
    complaints: [complaint, ...state.complaints],
    audit: appendAudit(
      state,
      actor,
      "complaint.log",
      "complaint",
      complaint.id,
      `Logged ${input.category} for ${complaint.guestName}: ${complaint.summary}`,
    ),
  };
}

export function resolveComplaint(
  state: ServeState,
  input: { complaintId: string; resolutionNote: string; staffId?: string },
): ServeState {
  const actor = requirePermission(state, "complaint.manage", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const comp = state.complaints.find((c) => c.id === input.complaintId);
  if (!comp) throw new ServeDomainError("NOT_FOUND", "Complaint not found.");
  return {
    ...state,
    complaints: state.complaints.map((c) =>
      c.id === comp.id
        ? {
            ...c,
            status: "resolved",
            resolutionNote: input.resolutionNote.trim() || "Resolved",
            resolvedByStaffId: actor.id,
          }
        : c,
    ),
    audit: appendAudit(
      state,
      actor,
      "complaint.resolve",
      "complaint",
      comp.id,
      `Resolved complaint for ${comp.guestName}: ${input.resolutionNote.trim() || "Resolved"}`,
    ),
  };
}