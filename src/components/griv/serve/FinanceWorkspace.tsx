import { useState } from "react";
import { CheckCircle2, FileCheck2, Landmark, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import {
  advanceProcurement,
  closeFinanceDay,
  computeFinanceSummary,
  recordFinanceAdjustment,
  recordRefund,
  type FinanceAdjustment,
  type ServeState,
} from "@/lib/serve";

export function FinanceWorkspace({
  state,
  onMutate,
}: {
  state: ServeState;
  onMutate: (fn: (s: ServeState) => ServeState, okMsg: string) => void;
}) {
  const fin = computeFinanceSummary(state);
  const [adjReason, setAdjReason] = useState("");
  const [adjAmount, setAdjAmount] = useState("");
  const [adjCat, setAdjCat] = useState<FinanceAdjustment["accountCategory"]>("sales_correction");
  const [closeDate, setCloseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [closeNotes, setCloseNotes] = useState("Verified sales recognition, register cash and stock COGS.");

  const awaitingPaymentAuth = state.procurements.filter(
    (p) => p.status === "requested" || p.status === "approved_for_purchase",
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Recognized sales (net)</p>
          <p className="mt-1 font-mono text-2xl font-semibold">
            {formatMoney(fin.netRecognizedSales, state.meta.currency, { decimals: false })}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Internal transfers: ₦0 revenue (cost {formatMoney(fin.internalTransferCostValue, state.meta.currency, { decimals: false })})
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Net collections</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-credit">
            {formatMoney(fin.netCollections, state.meta.currency, { decimals: false })}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Cash {formatMoney(fin.cashCollections, state.meta.currency, { decimals: false })} · Sim.
            electronic{" "}
            {formatMoney(
              fin.simulatedCardCollections + fin.simulatedTransferCollections,
              state.meta.currency,
              { decimals: false },
            )}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Outstanding receivables</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-primary">
            {formatMoney(fin.outstandingReceivables, state.meta.currency, { decimals: false })}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Refunds: {formatMoney(fin.refundsTotal, state.meta.currency, { decimals: false })}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">COGS & waste</p>
          <p className="mt-1 font-mono text-2xl font-semibold">
            {formatMoney(fin.cogsTotal, state.meta.currency, { decimals: false })}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Waste {formatMoney(fin.wasteCostTotal, state.meta.currency, { decimals: false })} · Cash
            var {formatMoney(fin.registerCashVarianceTotal, state.meta.currency, { decimals: false })}
          </p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-xl border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Collections & register reconciliation</h2>
            <Landmark className="size-4 text-primary" />
          </div>
          <div className="divide-y text-xs">
            {state.shifts.length === 0 ? (
              <p className="py-2 text-muted-foreground">No register shifts recorded yet.</p>
            ) : (
              state.shifts.map((sh) => (
                <div key={sh.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-semibold">
                      {sh.registerName} · {sh.staffName}{" "}
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase">
                        {sh.status}
                      </span>
                    </p>
                    <p className="font-mono text-muted-foreground">
                      Float {formatMoney(sh.openingFloat, state.meta.currency, { decimals: false })} ·
                      Exp. cash {formatMoney(sh.expectedCash, state.meta.currency, { decimals: false })}
                      {sh.countedCash !== null
                        ? ` · Counted ${formatMoney(sh.countedCash, state.meta.currency, { decimals: false })}`
                        : ""}
                    </p>
                  </div>
                  {sh.cashVariance !== null && (
                    <span
                      className={`font-mono font-semibold ${sh.cashVariance === 0 ? "text-credit" : "text-destructive"}`}
                    >
                      Var {formatMoney(sh.cashVariance, state.meta.currency, { signed: true, decimals: false })}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="border-t pt-3 space-y-2">
            <h3 className="text-xs font-semibold uppercase text-muted-foreground">
              Payments ledger ({state.payments.length})
            </h3>
            <div className="divide-y text-xs max-h-56 overflow-y-auto">
              {state.payments.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div>
                    <p className="font-medium">
                      {p.payerName} · <span className="font-mono">{p.reference}</span>
                    </p>
                    <p className="text-muted-foreground">
                      {p.method.replace("_", " ")} {p.isSimulated ? "(simulated)" : "(cash)"} · {p.status}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold">
                      {formatMoney(p.amount, state.meta.currency, { decimals: false })}
                    </span>
                    {p.status !== "refunded" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          onMutate(
                            (s) =>
                              recordRefund(s, {
                                idempotencyKey: `fin_rfd_${p.id}_${Date.now()}`,
                                paymentId: p.id,
                                amount: p.amount,
                                reason: "Accountant-authorized refund",
                              }),
                            `Recorded audited refund for ${p.reference}`,
                          )
                        }
                      >
                        <RotateCcw className="size-3" />
                        Refund
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="space-y-6">
          <section className="rounded-xl border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Accounting adjustments & day close</h2>
              <FileCheck2 className="size-4 text-primary" />
            </div>
            <form
              className="grid gap-2 sm:grid-cols-3"
              onSubmit={(e) => {
                e.preventDefault();
                onMutate(
                  (s) =>
                    recordFinanceAdjustment(s, {
                      reason: adjReason,
                      amount: Number(adjAmount),
                      accountCategory: adjCat,
                    }),
                  "Posted traceable accounting adjustment",
                );
                setAdjReason("");
                setAdjAmount("");
              }}
            >
              <select
                className="field text-xs"
                value={adjCat}
                onChange={(e) => setAdjCat(e.target.value as FinanceAdjustment["accountCategory"])}
              >
                <option value="sales_correction">Sales correction</option>
                <option value="cogs_adjustment">COGS adjustment</option>
                <option value="variance_writeoff">Variance write-off</option>
                <option value="dispute_credit">Dispute credit</option>
              </select>
              <input
                type="number"
                className="field text-xs font-mono"
                placeholder="Amount (+/-)"
                value={adjAmount}
                onChange={(e) => setAdjAmount(e.target.value)}
              />
              <Button type="submit" size="sm" variant="outline">
                Post adjustment
              </Button>
              <input
                className="field text-xs sm:col-span-3"
                placeholder="Adjustment justification (audited)"
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
              />
            </form>

            <div className="grid gap-2 border-t pt-4 sm:grid-cols-3">
              <input
                type="date"
                className="field text-xs"
                value={closeDate}
                onChange={(e) => setCloseDate(e.target.value)}
              />
              <input
                className="field text-xs sm:col-span-2"
                value={closeNotes}
                onChange={(e) => setCloseNotes(e.target.value)}
              />
              <Button
                size="sm"
                className="w-fit"
                onClick={() =>
                  onMutate(
                    (s) => closeFinanceDay(s, { businessDate: closeDate, notes: closeNotes }),
                    `Closed financial day ${closeDate}`,
                  )
                }
              >
                <CheckCircle2 className="size-3.5" />
                Close business day
              </Button>
            </div>
            {state.dayCloses.length > 0 && (
              <div className="border-t pt-2 text-xs text-credit">
                Last closeout: {state.dayCloses[0]!.businessDate} · Sales{" "}
                {formatMoney(state.dayCloses[0]!.recognizedSalesTotal, state.meta.currency, {
                  decimals: false,
                })}
              </div>
            )}
          </section>

          {awaitingPaymentAuth.length > 0 && (
            <section className="rounded-xl border bg-card p-5 space-y-2.5 text-xs">
              <h2 className="text-sm font-semibold">Supplier payment authorization (Finance only)</h2>
              {awaitingPaymentAuth.map((prc) => (
                <div key={prc.id} className="flex items-center justify-between gap-2 border-t pt-2">
                  <span>
                    <strong>{prc.supplierName}</strong> · {prc.status}
                  </span>
                  <Button
                    size="sm"
                    onClick={() =>
                      onMutate(
                        (s) =>
                          advanceProcurement(s, {
                            procurementId: prc.id,
                            action: "authorize_payment",
                          }),
                        `Authorized procurement payment for ${prc.supplierName}`,
                      )
                    }
                  >
                    Authorize payment
                  </Button>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>

      <section className="rounded-xl border bg-card p-5 space-y-3">
        <h2 className="text-sm font-semibold">Audit trail ({state.audit.length} events)</h2>
        <div className="divide-y text-xs max-h-72 overflow-y-auto">
          {state.audit.slice(0, 30).map((evt) => (
            <div key={evt.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div>
                <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px]">
                  {evt.action}
                </span>{" "}
                <span className="font-medium">{evt.summary}</span>
              </div>
              <span className="text-muted-foreground">
                {evt.actorName} ({evt.actorRole})
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}