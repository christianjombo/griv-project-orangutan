import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import {
  approvePurchaseOrder,
  computeRetailFinanceSummary,
  decidePriceChange,
  RETAIL_ROLES,
  type RetailState,
} from "@/lib/retail";

export function StoreManagerWorkspace({
  state,
  onMutate,
}: {
  state: RetailState;
  onMutate: (fn: (s: RetailState) => RetailState, okMsg: string) => void;
}) {
  const fin = computeRetailFinanceSummary(state);
  const pendingPrices = state.priceProposals.filter((p) => p.status === "proposed");
  const draftPos = state.purchaseOrders.filter((p) => p.status === "draft");

  return (
    <div className="space-y-6">
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Net Store Revenue</p>
          <p className="mt-1 font-mono text-xl font-semibold">
            {formatMoney(fin.netSales, state.meta.currency, { decimals: false })}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Transactions</p>
          <p className="mt-1 font-mono text-xl font-semibold">{fin.transactionCount}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Average Basket</p>
          <p className="mt-1 font-mono text-xl font-semibold">
            {formatMoney(fin.averageBasketValue, state.meta.currency, { decimals: false })}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Gross Margin</p>
          <p className="mt-1 font-mono text-xl font-semibold text-credit">{fin.grossMarginPct}%</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Sellable Stock Value</p>
          <p className="mt-1 font-mono text-xl font-semibold">
            {formatMoney(fin.inventoryValuation, state.meta.currency, { decimals: false })}
          </p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-base font-semibold">Category Performance</h2>
          <div className="mt-3 space-y-2 text-xs">
            {fin.byCategory.length === 0 ? (
              <p className="text-muted-foreground">Complete checkout sales to view category breakdown.</p>
            ) : (
              fin.byCategory.map((c) => (
                <div key={c.category} className="flex items-center justify-between rounded border px-3 py-2">
                  <span>
                    <strong>{c.category}</strong> · {c.units} unit(s)
                  </span>
                  <span className="font-mono">
                    {formatMoney(c.sales, state.meta.currency, { decimals: false })} (margin{" "}
                    {formatMoney(c.margin, state.meta.currency, { decimals: false })})
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-base font-semibold">Commercial Approvals (Prices &amp; POs)</h2>
          <div className="mt-3 space-y-2 text-xs">
            {pendingPrices.map((pr) => {
              const prod = state.products.find((p) => p.id === pr.productId);
              return (
                <div key={pr.id} className="rounded-lg border p-3">
                  <p className="font-semibold">
                    Price proposal: {prod?.name ?? pr.productId} (₦
                    {pr.previousPrice.toLocaleString("en-NG")} → ₦
                    {pr.proposedPrice.toLocaleString("en-NG")})
                  </p>
                  <p className="text-muted-foreground">{pr.reason}</p>
                  <div className="mt-2 flex gap-2">
                    <Button
                      size="sm"
                      onClick={() =>
                        onMutate(
                          (s) => decidePriceChange(s, { proposalId: pr.id, decision: "approved" }),
                          "Approved price change and queued shelf label.",
                        )
                      }
                    >
                      Approve Price
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onMutate(
                          (s) => decidePriceChange(s, { proposalId: pr.id, decision: "rejected" }),
                          "Rejected price change.",
                        )
                      }
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              );
            })}
            {draftPos.map((po) => (
              <div key={po.id} className="rounded-lg border p-3">
                <p className="font-semibold">
                  Draft PO {po.poNumber} · {po.supplierName} (
                  {formatMoney(po.totalEstimatedCost, state.meta.currency, { decimals: false })})
                </p>
                <Button
                  size="sm"
                  className="mt-2"
                  onClick={() =>
                    onMutate(
                      (s) => approvePurchaseOrder(s, { poId: po.id }),
                      `Approved ${po.poNumber} for supplier delivery.`,
                    )
                  }
                >
                  Approve PO
                </Button>
              </div>
            ))}
            {pendingPrices.length === 0 && draftPos.length === 0 && (
              <p className="text-muted-foreground">No pending commercial price or PO approvals.</p>
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-base font-semibold">Stock Locations &amp; Branch Comparison</h2>
          <div className="mt-3 space-y-2 text-xs">
            {state.inventory.locations.map((loc) => {
              const units = state.inventory.items.reduce(
                (sum, item) => sum + (item.balances[loc.id] ?? 0),
                0,
              );
              const value = state.inventory.items.reduce(
                (sum, item) => sum + Math.round((item.balances[loc.id] ?? 0) * item.unitCost),
                0,
              );
              return (
                <div key={loc.id} className="flex items-center justify-between rounded border px-3 py-2">
                  <div>
                    <p className="font-semibold">{loc.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {loc.ownerEntity} · {loc.product}
                    </p>
                  </div>
                  <div className="text-right font-mono">
                    <p className="font-semibold">{units.toLocaleString("en-NG")} units</p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatMoney(value, state.meta.currency, { decimals: false })}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-base font-semibold">Workforce Roster ({state.staff.length})</h2>
          <div className="mt-3 space-y-2 text-xs">
            {state.staff.map((st) => (
              <div key={st.id} className="flex items-center justify-between rounded border px-3 py-2">
                <span className="font-medium">{st.name}</span>
                <span className="text-muted-foreground">
                  {RETAIL_ROLES[st.role].label} · Max disc {st.maxDiscountPct}%
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}