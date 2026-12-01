import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import {
  authorizeSupplierPayable,
  closeRetailPeriod,
  computeRetailFinanceSummary,
  recordRetailFinanceAdjustment,
  recordSupplierInvoice,
  reviewShiftVariance,
  type RetailFinanceAdjustment,
  type RetailState,
} from "@/lib/retail";

export function RetailFinanceWorkspace({
  state,
  onMutate,
}: {
  state: RetailState;
  onMutate: (fn: (s: RetailState) => RetailState, okMsg: string) => void;
}) {
  const fin = computeRetailFinanceSummary(state);
  const [invNumber, setInvNumber] = useState("SUP-INV-2026-01");
  const [grnId, setGrnId] = useState(state.goodsReceipts[0]?.id ?? "");
  const selectedGrn = state.goodsReceipts.find((g) => g.id === grnId) ?? state.goodsReceipts[0] ?? null;
  const [invAmount, setInvAmount] = useState(String(selectedGrn?.totalAcceptedCost ?? 0));

  const [adjCategory, setAdjCategory] = useState<RetailFinanceAdjustment["category"]>("sales_correction");
  const [adjAmount, setAdjAmount] = useState("");
  const [adjReason, setAdjReason] = useState("");
  const [periodLabel, setPeriodLabel] = useState(() => new Date().toISOString().slice(0, 10));

  return (
    <div className="space-y-6">
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Net Retail Sales</p>
          <p className="mt-1 font-mono text-xl font-semibold">
            {formatMoney(fin.netSales, state.meta.currency, { decimals: false })}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Discounts: {formatMoney(fin.discountsTotal, state.meta.currency, { decimals: false })} · Refunds:{" "}
            {formatMoney(fin.refundsTotal, state.meta.currency, { decimals: false })}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Cash vs Simulated Electronic</p>
          <p className="mt-1 font-mono text-sm font-semibold">
            Cash: {formatMoney(fin.cashCollections, state.meta.currency, { decimals: false })}
          </p>
          <p className="font-mono text-xs text-muted-foreground">
            Sim Electronic: {formatMoney(fin.simulatedElectronicCollections, state.meta.currency, { decimals: false })}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">COGS &amp; Gross Margin</p>
          <p className="mt-1 font-mono text-xl font-semibold text-credit">
            {formatMoney(fin.grossMargin, state.meta.currency, { decimals: false })}
          </p>
          <p className="text-[11px] text-muted-foreground">
            COGS: {formatMoney(fin.cogsTotal, state.meta.currency, { decimals: false })} · Waste:{" "}
            {formatMoney(fin.wasteCostTotal, state.meta.currency, { decimals: false })}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Sellable Inventory Valuation</p>
          <p className="mt-1 font-mono text-xl font-semibold">
            {formatMoney(fin.inventoryValuation, state.meta.currency, { decimals: false })}
          </p>
          <p className="text-[11px] text-muted-foreground">
            Internal transfer revenue: ₦0 · Cash variance:{" "}
            {formatMoney(fin.registerCashVarianceTotal, state.meta.currency, { decimals: false })}
          </p>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-base font-semibold">Three-Way Supplier Invoice Matching (PO / GRN / Invoice)</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Goods receipt never pays a supplier automatically. Match invoices against accepted
            receipts, then authorize payables separately (disbursement remains external).
          </p>
          {selectedGrn ? (
            <form
              className="mt-3 grid gap-2 sm:grid-cols-3 text-xs"
              onSubmit={(e) => {
                e.preventDefault();
                onMutate(
                  (s) =>
                    recordSupplierInvoice(s, {
                      invoiceNumber: invNumber,
                      poId: selectedGrn.poId,
                      goodsReceiptId: selectedGrn.id,
                      invoicedAmount: Number(invAmount),
                    }).state,
                  `Logged 3-way match for ${invNumber}.`,
                );
              }}
            >
              <select
                className="field text-xs"
                value={selectedGrn.id}
                onChange={(e) => {
                  setGrnId(e.target.value);
                  const found = state.goodsReceipts.find((g) => g.id === e.target.value);
                  if (found) setInvAmount(String(found.totalAcceptedCost));
                }}
              >
                {state.goodsReceipts.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.receiptNumber} ({g.poNumber} · ₦{g.totalAcceptedCost.toLocaleString("en-NG")})
                  </option>
                ))}
              </select>
              <input
                required
                className="field text-xs"
                value={invNumber}
                onChange={(e) => setInvNumber(e.target.value)}
                placeholder="Supplier Invoice #"
              />
              <input
                type="number"
                required
                min={1}
                className="field text-xs"
                value={invAmount}
                onChange={(e) => setInvAmount(e.target.value)}
                placeholder="Invoiced amount (₦)"
              />
              <Button type="submit" size="sm" className="sm:col-span-3">
                Run 3-Way Match
              </Button>
            </form>
          ) : (
            <p className="mt-3 text-xs text-muted-foreground">
              Post a Goods Receipt in Receiving first to perform 3-way supplier invoice matching.
            </p>
          )}
          <div className="mt-4 space-y-2 text-xs">
            {state.supplierInvoices.map((inv) => (
              <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
                <div>
                  <p className="font-semibold">
                    {inv.invoiceNumber} · {inv.supplierName}
                  </p>
                  <p className="text-muted-foreground">
                    Invoice {formatMoney(inv.invoicedAmount, state.meta.currency, { decimals: false })} vs Receipt{" "}
                    {formatMoney(inv.receiptAmount, state.meta.currency, { decimals: false })} ·{" "}
                    <strong>{inv.threeWayStatus}</strong> ({inv.payableStatus})
                  </p>
                </div>
                {inv.threeWayStatus === "matched" && inv.payableStatus === "unpaid" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onMutate(
                        (s) => authorizeSupplierPayable(s, { invoiceId: inv.id }),
                        `Authorized payable ${inv.invoiceNumber}.`,
                      )
                    }
                  >
                    Authorize Payable
                  </Button>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-base font-semibold">Register Reconciliation, Adjustments &amp; Period Close</h2>
          <div className="mt-3 space-y-2 text-xs">
            {state.shifts.map((sh) => (
              <div key={sh.id} className="flex flex-wrap items-center justify-between gap-2 rounded border px-3 py-2">
                <div>
                  <p className="font-semibold">
                    {sh.registerName} ({sh.cashierName}) · {sh.status}
                  </p>
                  <p className="text-muted-foreground">
                    Expected cash {formatMoney(sh.expectedCash, state.meta.currency, { decimals: false })} · Counted{" "}
                    {sh.countedCash !== null
                      ? formatMoney(sh.countedCash, state.meta.currency, { decimals: false })
                      : "Open"}{" "}
                    · Variance {formatMoney(sh.cashVariance ?? 0, state.meta.currency, { decimals: false })}
                  </p>
                </div>
                {sh.status === "variance_review" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onMutate(
                        (s) =>
                          reviewShiftVariance(s, {
                            shiftId: sh.id,
                            outcome: "Finance reconciled register cash variance",
                          }),
                        "Reconciled register shift variance.",
                      )
                    }
                  >
                    Reconcile
                  </Button>
                )}
              </div>
            ))}
          </div>

          <form
            className="mt-4 grid gap-2 border-t pt-4 sm:grid-cols-3 text-xs"
            onSubmit={(e) => {
              e.preventDefault();
              onMutate(
                (s) =>
                  recordRetailFinanceAdjustment(s, {
                    category: adjCategory,
                    amount: Number(adjAmount),
                    reason: adjReason,
                  }),
                "Posted finance adjustment.",
              );
              setAdjAmount("");
              setAdjReason("");
            }}
          >
            <select
              className="field text-xs"
              value={adjCategory}
              onChange={(e) => setAdjCategory(e.target.value as RetailFinanceAdjustment["category"])}
            >
              <option value="sales_correction">Sales correction</option>
              <option value="cash_variance_resolution">Cash variance resolution</option>
              <option value="shrinkage_writeoff">Shrinkage write-off</option>
              <option value="supplier_recovery">Supplier recovery</option>
            </select>
            <input
              type="number"
              required
              className="field text-xs"
              placeholder="Amount (+/- ₦)"
              value={adjAmount}
              onChange={(e) => setAdjAmount(e.target.value)}
            />
            <input
              required
              className="field text-xs"
              placeholder="Adjustment reason"
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
            />
            <Button type="submit" size="sm" variant="outline" className="sm:col-span-3">
              Post Audited Adjustment
            </Button>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4 text-xs">
            <input
              className="field w-44 text-xs"
              value={periodLabel}
              onChange={(e) => setPeriodLabel(e.target.value)}
            />
            <Button
              size="sm"
              onClick={() =>
                onMutate(
                  (s) => closeRetailPeriod(s, { periodLabel }),
                  `Closed retail accounting period ${periodLabel}.`,
                )
              }
            >
              Close Retail Period
            </Button>
            {state.periodCloses.length > 0 && (
              <span className="text-muted-foreground">
                Last close: {state.periodCloses[0]?.periodLabel}
              </span>
            )}
          </div>
        </section>
      </div>

      <section className="rounded-xl border bg-card p-5">
        <h2 className="text-base font-semibold">Audit Trail ({state.audit.length} events)</h2>
        <div className="mt-3 max-h-64 space-y-1.5 overflow-y-auto text-xs">
          {state.audit.slice(0, 20).map((evt) => (
            <div key={evt.id} className="flex flex-wrap justify-between gap-2 border-b pb-1.5">
              <span>
                <strong>{evt.actorName}</strong> ({evt.action}): {evt.summary}
              </span>
              <span className="font-mono text-muted-foreground">{evt.at.slice(11, 19)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}