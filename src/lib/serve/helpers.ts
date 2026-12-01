import { canPerform } from "./permissions";
import {
  ServeDomainError,
  type AuditEvent,
  type ServeAction,
  type ServeOrderItem,
  type ServeStaffMember,
  type ServeState,
  type StationKind,
  type StockMovement,
} from "./types";

let seq = 1;

export function makeId(prefix: string): string {
  seq += 1;
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36)}_${seq.toString(36)}_${rand}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function getActor(state: ServeState, staffId?: string): ServeStaffMember {
  const id = staffId ?? state.activeStaffId;
  const found = state.staff.find((s) => s.id === id) ?? state.staff[0];
  if (!found) {
    throw new ServeDomainError("NO_STAFF", "No staff profile is configured for this operation.");
  }
  return found;
}

export function requirePermission(
  state: ServeState,
  action: ServeAction,
  opts?: {
    staffId?: string;
    amount?: number;
    percent?: number;
    stationKind?: StationKind;
  },
): ServeStaffMember {
  const actor = getActor(state, opts?.staffId);
  const check = canPerform(actor, action, state.policy, {
    operationId: state.meta.operationId,
    ...(opts?.amount !== undefined ? { amount: opts.amount } : {}),
    ...(opts?.percent !== undefined ? { percent: opts.percent } : {}),
    ...(opts?.stationKind !== undefined ? { stationKind: opts.stationKind } : {}),
  });
  if (!check.allowed) {
    throw new ServeDomainError("FORBIDDEN", check.reason ?? "Action not permitted.");
  }
  return actor;
}

export function appendAudit(
  state: ServeState,
  actor: ServeStaffMember,
  action: string,
  entityType: string,
  entityId: string,
  summary: string,
  details?: Record<string, string | number | boolean | null>,
): AuditEvent[] {
  const evt: AuditEvent = {
    id: makeId("aud"),
    at: nowIso(),
    actorStaffId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action,
    entityType,
    entityId,
    summary,
    ...(details ? { details } : {}),
  };
  return [evt, ...state.audit];
}

export function normalizeGuestKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export function tabActiveSubtotal(state: ServeState, tabIds: string[]): number {
  const set = new Set(tabIds);
  return state.orderItems
    .filter((i) => set.has(i.tabId) && i.status !== "cancelled" && i.status !== "unavailable")
    .reduce((sum, i) => sum + i.lineTotal, 0);
}

/**
 * Deducts inventory for an order item exactly once, guarded by both item.stockDeducted
 * and movement idempotencyKey. Never deducts twice across ticket transitions.
 */
export function consumeInventoryForOrderItem(
  state: ServeState,
  orderItemId: string,
  actor: ServeStaffMember,
): ServeState {
  const item = state.orderItems.find((i) => i.id === orderItemId);
  if (!item || item.stockDeducted || item.status === "cancelled" || item.status === "unavailable") {
    return state;
  }
  const menu = state.menu.find((m) => m.id === item.menuItemId);
  if (!menu) {
    return {
      ...state,
      orderItems: state.orderItems.map((i) =>
        i.id === orderItemId ? { ...i, stockDeducted: true } : i,
      ),
    };
  }

  const deductions: { stockItemId: string; qty: number }[] = [];
  if (menu.stockItemId && menu.portionMl && menu.portionMl > 0) {
    deductions.push({ stockItemId: menu.stockItemId, qty: menu.portionMl * item.quantity });
  } else if (menu.recipe.length > 0) {
    for (const ing of menu.recipe) {
      deductions.push({ stockItemId: ing.stockItemId, qty: ing.quantity * item.quantity });
    }
  } else if (menu.stockItemId) {
    deductions.push({ stockItemId: menu.stockItemId, qty: item.quantity });
  }

  let nextStockItems = state.stockItems;
  const newMovements: StockMovement[] = [];

  for (const d of deductions) {
    const key = `consume:${orderItemId}:${d.stockItemId}`;
    if (state.stockMovements.some((m) => m.idempotencyKey === key)) continue;
    const stockItem = nextStockItems.find((s) => s.id === d.stockItemId);
    if (!stockItem) continue;
    const locId = stockItem.defaultLocationId;
    const currentBal = stockItem.balances[locId] ?? 0;
    const nextBal = Math.max(0, currentBal - d.qty);
    nextStockItems = nextStockItems.map((s) =>
      s.id === stockItem.id
        ? { ...s, balances: { ...s.balances, [locId]: nextBal } }
        : s,
    );
    newMovements.push({
      id: makeId("mov"),
      idempotencyKey: key,
      kind: "sale_consumption",
      stockItemId: stockItem.id,
      stockLocationId: locId,
      counterpartyLocationId: null,
      quantityDelta: -d.qty,
      unitCost: stockItem.unitCost,
      totalCost: Math.round(d.qty * stockItem.unitCost),
      referenceType: "order_item",
      referenceId: orderItemId,
      reason: `Served: ${item.quantity}x ${item.name}`,
      byStaffId: actor.id,
      approvalId: null,
      createdAt: nowIso(),
    });
  }

  return {
    ...state,
    stockItems: nextStockItems,
    stockMovements: [...newMovements, ...state.stockMovements],
    orderItems: state.orderItems.map((i) =>
      i.id === orderItemId ? { ...i, stockDeducted: true } : i,
    ),
  };
}

export function deriveOrderStatus(items: ServeOrderItem[]): ServeState["orders"][number]["status"] {
  const active = items.filter((i) => i.status !== "cancelled" && i.status !== "unavailable");
  if (active.length === 0) return "cancelled";
  if (active.every((i) => i.status === "served")) return "served";
  if (active.every((i) => i.status === "ready" || i.status === "served")) return "ready";
  if (active.some((i) => i.status === "ready" || i.status === "served")) return "partially_ready";
  if (active.some((i) => i.status === "preparing")) return "in_progress";
  return "submitted";
}

export function refreshOpenBillsForTabs(state: ServeState, tabIds: string[]): ServeState {
  const touched = new Set(tabIds);
  let nextAllocations = state.allocations;
  const nextBills = state.bills.map((bill) => {
    if (bill.status === "settled" || bill.status === "voided" || bill.status === "refunded") {
      return bill;
    }
    if (!bill.tabIds.some((t) => touched.has(t))) return bill;
    const subtotal = tabActiveSubtotal(state, bill.tabIds);
    const totalDue = Math.max(0, subtotal - bill.discountAmount);
    const status =
      totalDue === 0
        ? "settled"
        : bill.paidAmount >= totalDue
          ? "settled"
          : bill.paidAmount > 0
            ? "partially_paid"
            : "open";
    if (bill.splitMode === "none") {
      nextAllocations = nextAllocations.map((a) =>
        a.billId === bill.id
          ? {
              ...a,
              amountDue: totalDue,
              status:
                a.amountPaid >= totalDue
                  ? "paid"
                  : a.amountPaid > 0
                    ? "partially_paid"
                    : "unpaid",
            }
          : a,
      );
    }
    return { ...bill, subtotal, totalDue, status } as typeof bill;
  });
  return { ...state, bills: nextBills, allocations: nextAllocations };
}