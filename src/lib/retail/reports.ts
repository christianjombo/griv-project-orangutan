import type { RetailState } from "./types";

export interface RetailFinanceSummary {
  grossSales: number;
  discountsTotal: number;
  taxTotal: number;
  refundsTotal: number;
  exchangeTopUpsTotal: number;
  netSales: number;
  transactionCount: number;
  averageBasketValue: number;
  cashCollections: number;
  simulatedElectronicCollections: number;
  totalCollections: number;
  cogsTotal: number;
  grossMargin: number;
  grossMarginPct: number;
  wasteCostTotal: number;
  damagedReturnCostTotal: number;
  countVarianceCost: number;
  internalTransferRevenue: 0;
  inventoryValuation: number;
  openPayablesTotal: number;
  authorizedPayablesTotal: number;
  registerCashVarianceTotal: number;
  adjustmentsNet: number;
  byCategory: { category: string; sales: number; units: number; margin: number }[];
  byRegister: { registerName: string; sales: number; count: number }[];
  byCashier: { cashierName: string; sales: number; count: number }[];
}

export function computeRetailFinanceSummary(state: RetailState): RetailFinanceSummary {
  const activeSales = state.sales.filter((s) => s.status !== "voided");
  const grossSales = activeSales.reduce((s, x) => s + x.subtotal, 0);
  const discountsTotal = activeSales.reduce((s, x) => s + x.discountTotal, 0);
  const taxTotal = activeSales.reduce((s, x) => s + x.taxTotal, 0);
  const refundsTotal = state.returns.reduce((s, r) => s + r.refundAmount, 0);
  const exchangeTopUpsTotal = state.returns.reduce((s, r) => s + r.netDifferenceDue, 0);
  const netSales = Math.max(
    0,
    activeSales.reduce((s, x) => s + x.totalDue, 0) - refundsTotal + exchangeTopUpsTotal,
  );

  let cashCollections = 0;
  let simulatedElectronicCollections = 0;
  for (const sale of activeSales) {
    for (const t of sale.tenders) {
      if (t.method === "cash") cashCollections += t.amount;
      else simulatedElectronicCollections += t.amount;
    }
  }
  for (const ret of state.returns) {
    if (ret.netDifferenceDue > 0) {
      if (ret.additionalPaymentMethod === "cash") cashCollections += ret.netDifferenceDue;
      else simulatedElectronicCollections += ret.netDifferenceDue;
    }
  }
  const totalCollections = cashCollections + simulatedElectronicCollections;

  const retailMovements = state.inventory.movements.filter(
    (m) => m.sourceProduct === "retail" || m.operationId === state.meta.operationId,
  );
  const cogsOut = retailMovements
    .filter((m) => m.kind === "sale_consumption")
    .reduce((s, m) => s + Math.abs(m.totalCost), 0);
  const cogsRestored = retailMovements
    .filter((m) => m.kind === "return_restock")
    .reduce((s, m) => s + Math.abs(m.totalCost), 0);
  const cogsTotal = Math.max(0, cogsOut - cogsRestored);
  const wasteCostTotal = retailMovements
    .filter((m) => m.kind === "waste")
    .reduce((s, m) => s + Math.abs(m.totalCost), 0);
  const damagedReturnCostTotal = retailMovements
    .filter((m) => m.kind === "return_damaged")
    .reduce((s, m) => s + Math.abs(m.totalCost), 0);
  const countVarianceCost = retailMovements
    .filter((m) => m.kind === "count_adjustment")
    .reduce((s, m) => s + (m.quantityDelta < 0 ? -Math.abs(m.totalCost) : Math.abs(m.totalCost)), 0);

  const quarantineIds = new Set(
    state.inventory.locations.filter((l) => l.kind === "damaged_quarantine").map((l) => l.id),
  );
  const inventoryValuation = state.inventory.items.reduce((sum, item) => {
    const sellableQty = Object.entries(item.balances)
      .filter(([locId]) => !quarantineIds.has(locId))
      .reduce((a, [, q]) => a + q, 0);
    return sum + Math.round(sellableQty * item.unitCost);
  }, 0);

  const openPayablesTotal = state.supplierInvoices
    .filter((i) => i.payableStatus === "unpaid" || i.payableStatus === "disputed")
    .reduce((s, i) => s + i.invoicedAmount, 0);
  const authorizedPayablesTotal = state.supplierInvoices
    .filter((i) => i.payableStatus === "authorized_for_payment")
    .reduce((s, i) => s + i.invoicedAmount, 0);

  const registerCashVarianceTotal = state.shifts.reduce((s, sh) => s + (sh.cashVariance ?? 0), 0);
  const adjustmentsNet = state.financeAdjustments.reduce((s, a) => s + a.amount, 0);

  const prodById = new Map(state.products.map((p) => [p.id, p]));
  const catMap = new Map<string, { category: string; sales: number; units: number; margin: number }>();
  const regMap = new Map<string, { registerName: string; sales: number; count: number }>();
  const cashierMap = new Map<string, { cashierName: string; sales: number; count: number }>();

  for (const sale of activeSales) {
    const regName = state.registers.find((r) => r.id === sale.registerId)?.name ?? sale.registerId;
    const regCur = regMap.get(regName) ?? { registerName: regName, sales: 0, count: 0 };
    regCur.sales += sale.totalDue;
    regCur.count += 1;
    regMap.set(regName, regCur);

    const cashierName =
      state.staff.find((st) => st.id === sale.cashierStaffId)?.name ?? sale.cashierStaffId;
    const cashCur = cashierMap.get(cashierName) ?? { cashierName, sales: 0, count: 0 };
    cashCur.sales += sale.totalDue;
    cashCur.count += 1;
    cashierMap.set(cashierName, cashCur);

    for (const line of sale.lines) {
      const cat = prodById.get(line.productId)?.category ?? "General";
      const cur = catMap.get(cat) ?? { category: cat, sales: 0, units: 0, margin: 0 };
      cur.sales += line.lineTotal;
      cur.units += line.quantity;
      cur.margin += line.lineTotal - Math.round(line.costPriceAtSale * line.quantity);
      catMap.set(cat, cur);
    }
  }

  const grossMargin = netSales - cogsTotal;
  return {
    grossSales,
    discountsTotal,
    taxTotal,
    refundsTotal,
    exchangeTopUpsTotal,
    netSales,
    transactionCount: activeSales.length,
    averageBasketValue: activeSales.length > 0 ? Math.round(netSales / activeSales.length) : 0,
    cashCollections,
    simulatedElectronicCollections,
    totalCollections,
    cogsTotal,
    grossMargin,
    grossMarginPct: netSales > 0 ? Math.round((grossMargin / netSales) * 1000) / 10 : 0,
    wasteCostTotal,
    damagedReturnCostTotal,
    countVarianceCost,
    internalTransferRevenue: 0,
    inventoryValuation,
    openPayablesTotal,
    authorizedPayablesTotal,
    registerCashVarianceTotal,
    adjustmentsNet,
    byCategory: Array.from(catMap.values()).sort((a, b) => b.sales - a.sales),
    byRegister: Array.from(regMap.values()).sort((a, b) => b.sales - a.sales),
    byCashier: Array.from(cashierMap.values()).sort((a, b) => b.sales - a.sales),
  };
}