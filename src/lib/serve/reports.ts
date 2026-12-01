import type { ServeState } from "./types";

export interface OperationAttributionRow {
  sellingOperationName: string;
  fulfillingOperationName: string;
  stationName: string;
  itemCount: number;
  recognizedSales: number;
}

export interface GuestObligationRow {
  guestName: string;
  obligations: {
    billId: string;
    billLabel: string;
    allocationId: string;
    amountDue: number;
    amountPaid: number;
    outstanding: number;
    status: string;
  }[];
  totalDue: number;
  totalPaid: number;
  totalOutstanding: number;
}

export interface FinanceSummary {
  grossItemSales: number;
  discountsTotal: number;
  netRecognizedSales: number;
  cashCollections: number;
  simulatedCardCollections: number;
  simulatedTransferCollections: number;
  totalCollections: number;
  refundsTotal: number;
  netCollections: number;
  outstandingReceivables: number;
  cogsTotal: number;
  grossMargin: number;
  wasteCostTotal: number;
  countVarianceCost: number;
  internalTransferRevenue: 0;
  internalTransferCostValue: number;
  registerCashVarianceTotal: number;
  adjustmentsNet: number;
  attribution: OperationAttributionRow[];
  categorySales: { category: string; sales: number; units: number }[];
}

export function computeFinanceSummary(state: ServeState): FinanceSummary {
  const activeItems = state.orderItems.filter(
    (i) => i.status !== "cancelled" && i.status !== "unavailable",
  );
  const grossItemSales = activeItems.reduce((sum, i) => sum + i.lineTotal, 0);
  const discountsTotal = state.bills
    .filter((b) => b.status !== "voided")
    .reduce((sum, b) => sum + b.discountAmount, 0);
  const netRecognizedSales = Math.max(0, grossItemSales - discountsTotal);

  const validPayments = state.payments.filter((p) => p.status !== "refunded");
  const cashCollections = validPayments
    .filter((p) => p.method === "cash")
    .reduce((s, p) => s + p.amount, 0);
  const simulatedCardCollections = validPayments
    .filter((p) => p.method === "card_simulated")
    .reduce((s, p) => s + p.amount, 0);
  const simulatedTransferCollections = validPayments
    .filter((p) => p.method === "transfer_simulated")
    .reduce((s, p) => s + p.amount, 0);
  const totalCollections =
    cashCollections + simulatedCardCollections + simulatedTransferCollections;
  const refundsTotal = state.refunds.reduce((s, r) => s + r.amount, 0);
  const netCollections = totalCollections - refundsTotal;

  const openBillsOutstanding = state.bills
    .filter((b) => b.status === "open" || b.status === "partially_paid")
    .reduce((s, b) => s + Math.max(0, b.totalDue - b.paidAmount), 0);
  const billedTabIds = new Set(
    state.bills.filter((b) => b.status !== "voided").flatMap((b) => b.tabIds),
  );
  const unbilledTabSales = activeItems
    .filter((i) => !billedTabIds.has(i.tabId))
    .reduce((s, i) => s + i.lineTotal, 0);
  const outstandingReceivables = openBillsOutstanding + unbilledTabSales;

  const cogsTotal = state.stockMovements
    .filter((m) => m.kind === "sale_consumption")
    .reduce((s, m) => s + Math.abs(m.totalCost), 0);
  const wasteCostTotal = state.stockMovements
    .filter((m) => m.kind === "waste")
    .reduce((s, m) => s + Math.abs(m.totalCost), 0);
  const countVarianceCost = state.stockMovements
    .filter((m) => m.kind === "count_adjustment")
    .reduce((s, m) => s + m.totalCost, 0);
  const internalTransferCostValue = state.stockMovements
    .filter((m) => m.kind === "transfer_in")
    .reduce((s, m) => s + Math.abs(m.totalCost), 0);

  const registerCashVarianceTotal = state.shifts.reduce(
    (s, sh) => s + (sh.cashVariance ?? 0),
    0,
  );
  const adjustmentsNet = state.financeAdjustments.reduce((s, a) => s + a.amount, 0);

  const attrMap = new Map<string, OperationAttributionRow>();
  for (const item of activeItems) {
    const key = `${item.sellingOperationName}|${item.fulfillingOperationName}|${item.stationName}`;
    const cur = attrMap.get(key) ?? {
      sellingOperationName: item.sellingOperationName,
      fulfillingOperationName: item.fulfillingOperationName,
      stationName: item.stationName,
      itemCount: 0,
      recognizedSales: 0,
    };
    cur.itemCount += item.quantity;
    cur.recognizedSales += item.lineTotal;
    attrMap.set(key, cur);
  }

  const menuById = new Map(state.menu.map((m) => [m.id, m]));
  const catMap = new Map<string, { category: string; sales: number; units: number }>();
  for (const item of activeItems) {
    const cat = menuById.get(item.menuItemId)?.category ?? "other";
    const cur = catMap.get(cat) ?? { category: cat, sales: 0, units: 0 };
    cur.sales += item.lineTotal;
    cur.units += item.quantity;
    catMap.set(cat, cur);
  }

  return {
    grossItemSales,
    discountsTotal,
    netRecognizedSales,
    cashCollections,
    simulatedCardCollections,
    simulatedTransferCollections,
    totalCollections,
    refundsTotal,
    netCollections,
    outstandingReceivables,
    cogsTotal,
    grossMargin: netRecognizedSales - cogsTotal,
    wasteCostTotal,
    countVarianceCost,
    internalTransferRevenue: 0,
    internalTransferCostValue,
    registerCashVarianceTotal,
    adjustmentsNet,
    attribution: Array.from(attrMap.values()),
    categorySales: Array.from(catMap.values()).sort((a, b) => b.sales - a.sales),
  };
}

export function computeGuestObligations(state: ServeState): GuestObligationRow[] {
  const billsById = new Map(state.bills.map((b) => [b.id, b]));
  const map = new Map<string, GuestObligationRow>();
  for (const alloc of state.allocations) {
    const bill = billsById.get(alloc.billId);
    if (!bill || bill.status === "voided") continue;
    const key = alloc.guestKey || alloc.payerName.toLowerCase();
    const row = map.get(key) ?? {
      guestName: alloc.payerName,
      obligations: [],
      totalDue: 0,
      totalPaid: 0,
      totalOutstanding: 0,
    };
    const outstanding = Math.max(0, alloc.amountDue - alloc.amountPaid);
    row.obligations.push({
      billId: bill.id,
      billLabel: bill.label,
      allocationId: alloc.id,
      amountDue: alloc.amountDue,
      amountPaid: alloc.amountPaid,
      outstanding,
      status: alloc.status,
    });
    row.totalDue += alloc.amountDue;
    row.totalPaid += alloc.amountPaid;
    row.totalOutstanding += outstanding;
    map.set(key, row);
  }
  return Array.from(map.values()).sort((a, b) => b.totalOutstanding - a.totalOutstanding);
}

export function formatStockQuantity(qty: number, unit: string, bottleSizeMl?: number): string {
  if (unit === "ml" && bottleSizeMl && bottleSizeMl > 0) {
    const bottles = qty / bottleSizeMl;
    return `${qty.toLocaleString("en-NG")} ml (${bottles.toFixed(1)} btl)`;
  }
  return `${qty.toLocaleString("en-NG")} ${unit}`;
}