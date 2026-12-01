import { useState } from "react";
import { Check, Crown, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import {
  advanceProcurement,
  computeFinanceSummary,
  decideApproval,
  SERVE_ROLES,
  updateMenuItemPrice,
  type ServeState,
} from "@/lib/serve";

export function GeneralManagerWorkspace({
  state,
  onMutate,
}: {
  state: ServeState;
  onMutate: (fn: (s: ServeState) => ServeState, okMsg: string) => void;
}) {
  const fin = computeFinanceSummary(state);
  const [priceEdits, setPriceEdits] = useState<Record<string, string>>({});
  const pendingApprovals = state.approvals.filter((a) => a.status === "pending");
  const openProcurements = state.procurements.filter((p) => p.status === "requested");

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Net recognized sales</p>
          <p className="mt-1 font-mono text-2xl font-semibold">
            {formatMoney(fin.netRecognizedSales, state.meta.currency, { decimals: false })}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Gross margin (sales − COGS)</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-credit">
            {formatMoney(fin.grossMargin, state.meta.currency, { decimals: false })}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Wastage & shrinkage cost</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-destructive">
            {formatMoney(fin.wasteCostTotal, state.meta.currency, { decimals: false })}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Active register shifts</p>
          <p className="mt-1 font-mono text-2xl font-semibold">
            {state.shifts.filter((sh) => sh.status === "open").length}
          </p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-xl border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Operation & station performance</h2>
            <TrendingUp className="size-4 text-primary" />
          </div>
          {fin.attribution.length === 0 ? (
            <p className="text-xs text-muted-foreground">No sales recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Selling operation</th>
                    <th className="py-2 pr-3 font-medium">Fulfilling station</th>
                    <th className="py-2 pr-3 font-medium">Units</th>
                    <th className="py-2 font-medium text-right">Sales</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {fin.attribution.map((row) => (
                    <tr key={`${row.sellingOperationName}-${row.stationName}`}>
                      <td className="py-2 pr-3 font-medium">{row.sellingOperationName}</td>
                      <td className="py-2 pr-3 text-muted-foreground">
                        {row.stationName} ({row.fulfillingOperationName})
                      </td>
                      <td className="py-2 pr-3 font-mono">{row.itemCount}</td>
                      <td className="py-2 text-right font-mono font-semibold">
                        {formatMoney(row.recognizedSales, state.meta.currency, { decimals: false })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {fin.categorySales.length > 0 && (
            <div className="border-t pt-3 space-y-1.5 text-xs">
              <p className="font-semibold text-muted-foreground">By category</p>
              {fin.categorySales.map((c) => (
                <div key={c.category} className="flex items-center justify-between">
                  <span className="capitalize">{c.category.replace("_", " ")} ({c.units})</span>
                  <span className="font-mono font-semibold">
                    {formatMoney(c.sales, state.meta.currency, { decimals: false })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Commercial pricing control</h2>
            <Crown className="size-4 text-primary" />
          </div>
          <div className="divide-y text-xs">
            {state.menu.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="font-medium">{item.name}</span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    className="field h-8 w-28 font-mono text-xs"
                    value={priceEdits[item.id] ?? String(item.price)}
                    onChange={(e) =>
                      setPriceEdits((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onMutate(
                        (s) =>
                          updateMenuItemPrice(s, {
                            menuItemId: item.id,
                            price: Number(priceEdits[item.id] ?? item.price),
                          }),
                        `Updated selling price for ${item.name}`,
                      )
                    }
                  >
                    Save
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-xl border bg-card p-5 space-y-3">
          <h2 className="text-base font-semibold">
            Escalated approvals & procurement ({pendingApprovals.length + openProcurements.length})
          </h2>
          {pendingApprovals.map((apr) => (
            <div key={apr.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-cream/50 p-3 text-xs">
              <div>
                <p className="font-semibold uppercase">
                  {apr.kind.replace("_", " ")} {apr.percent ? `(${apr.percent}%)` : ""}
                </p>
                <p className="text-muted-foreground">{apr.reason}</p>
              </div>
              <Button
                size="sm"
                onClick={() =>
                  onMutate(
                    (s) =>
                      decideApproval(s, {
                        approvalId: apr.id,
                        decision: "approved",
                        note: "Approved by General Manager",
                      }),
                    `Approved ${apr.kind}`,
                  )
                }
              >
                <Check className="size-3.5" />
                Approve
              </Button>
            </div>
          ))}
          {openProcurements.map((prc) => (
            <div key={prc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-xs">
              <div>
                <p className="font-semibold">Requisition · {prc.supplierName}</p>
                <p className="text-muted-foreground">{prc.note}</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  onMutate(
                    (s) =>
                      advanceProcurement(s, {
                        procurementId: prc.id,
                        action: "approve_purchase",
                      }),
                    "Approved purchase requisition (payment authorization stays separate)",
                  )
                }
              >
                Approve purchase
              </Button>
            </div>
          ))}
          {pendingApprovals.length === 0 && openProcurements.length === 0 && (
            <p className="text-xs text-muted-foreground">No pending manager approvals or requisitions.</p>
          )}
        </section>

        <section className="rounded-xl border bg-card p-5 space-y-3">
          <h2 className="text-base font-semibold">Delegated authority policy</h2>
          <p className="text-xs text-muted-foreground">
            Authority caps are enforced by the domain service on every action; no role may bypass
            its configured policy cap.
          </p>
          <div className="divide-y text-xs">
            {state.staff.map((st) => (
              <div key={st.id} className="flex items-center justify-between py-2">
                <span>
                  <strong>{st.name}</strong> · {SERVE_ROLES[st.role].shortLabel}
                </span>
                <span className="font-mono text-muted-foreground">
                  Disc ≤ {st.maxDiscountPct}% · Refund ≤{" "}
                  {formatMoney(st.maxRefundAmount, state.meta.currency, { decimals: false })}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}