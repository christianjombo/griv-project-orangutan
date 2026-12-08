import { useState } from "react";
import { CheckCircle2, ShieldAlert, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import {
  assignRetailStaff,
  decideRetailApproval,
  recordCashPaidOut,
  resolveFloorIssue,
  reviewShiftVariance,
  voidRetailSale,
  type RetailRole,
  type RetailState,
} from "@/lib/retail";

export function SupervisorWorkspace({
  state,
  onMutate,
}: {
  state: RetailState;
  onMutate: (fn: (s: RetailState) => RetailState, okMsg: string) => void;
}) {
  const [paidOutAmt, setPaidOutAmt] = useState("5000");
  const [paidOutReason, setPaidOutReason] = useState("Petty cash courier dispatch");
  const [varianceNotes, setVarianceNotes] = useState<Record<string, string>>({});
  const [staffName, setStaffName] = useState("");
  const [staffRole, setStaffRole] = useState<RetailRole>("cashier");

  const openShifts = state.shifts.filter((s) => s.status === "open");
  const reviewShifts = state.shifts.filter((s) => s.status === "variance_review");
  const pendingApprovals = state.approvals.filter((a) => a.status === "pending");
  const openIssues = state.issues.filter((i) => i.status === "open");

  return (
    <div className="space-y-6">
      <section className="rounded-xl border bg-card p-5">
        <h2 className="text-base font-semibold">Live Register Monitor ({openShifts.length} open)</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {openShifts.length === 0 ? (
            <p className="text-xs text-muted-foreground">No registers currently open.</p>
          ) : (
            openShifts.map((sh) => (
              <div key={sh.id} className="rounded-lg border p-3.5 text-xs">
                <div className="flex justify-between font-semibold">
                  <span>{sh.registerName}</span>
                  <span>{sh.cashierName}</span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1 text-muted-foreground">
                  <span>Float: {formatMoney(sh.openingFloat, state.meta.currency, { decimals: false })}</span>
                  <span>Cash sales: {formatMoney(sh.cashSalesTotal, state.meta.currency, { decimals: false })}</span>
                  <span>Cash refunds: {formatMoney(sh.cashRefundsTotal, state.meta.currency, { decimals: false })}</span>
                  <span>Paid-outs: {formatMoney(sh.cashPaidOutsTotal, state.meta.currency, { decimals: false })}</span>
                </div>
                <p className="mt-2 font-mono font-semibold text-foreground">
                  Expected drawer cash: {formatMoney(sh.expectedCash, state.meta.currency, { decimals: false })} · Electronic (sim):{" "}
                  {formatMoney(sh.electronicSalesTotal, state.meta.currency, { decimals: false })}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <input
                    type="number"
                    min={1}
                    className="field w-28 py-1 text-xs"
                    value={paidOutAmt}
                    onChange={(e) => setPaidOutAmt(e.target.value)}
                  />
                  <input
                    className="field flex-1 py-1 text-xs"
                    value={paidOutReason}
                    onChange={(e) => setPaidOutReason(e.target.value)}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onMutate(
                        (s) =>
                          recordCashPaidOut(s, {
                            shiftId: sh.id,
                            amount: Number(paidOutAmt),
                            reason: paidOutReason,
                          }),
                        `Authorized cash paid-out on ${sh.registerName}.`,
                      )
                    }
                  >
                    Authorize Paid-out
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border bg-card p-5">
          <div className="flex items-center gap-2">
            <ShieldAlert className="size-4 text-primary" />
            <h2 className="text-base font-semibold">Pending Approvals ({pendingApprovals.length})</h2>
          </div>
          <div className="mt-3 space-y-2 text-xs">
            {pendingApprovals.length === 0 ? (
              <p className="text-muted-foreground">No pending discount, return, or void requests.</p>
            ) : (
              pendingApprovals.map((a) => (
                <div key={a.id} className="rounded-lg border p-3">
                  <p className="font-semibold capitalize">
                    {a.kind} · {a.percent ? `${a.percent}%` : formatMoney(a.amount, state.meta.currency, { decimals: false })}
                  </p>
                  <p className="mt-0.5 text-muted-foreground">{a.reason}</p>
                  <div className="mt-2 flex gap-2">
                    <Button
                      size="sm"
                      onClick={() =>
                        onMutate(
                          (s) => decideRetailApproval(s, { approvalId: a.id, decision: "approved" }),
                          "Approved request.",
                        )
                      }
                    >
                      <CheckCircle2 className="size-3.5" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onMutate(
                          (s) => decideRetailApproval(s, { approvalId: a.id, decision: "rejected" }),
                          "Rejected request.",
                        )
                      }
                    >
                      <XCircle className="size-3.5" />
                      Reject
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-base font-semibold">Price &amp; Floor Discrepancies ({openIssues.length})</h2>
          <div className="mt-3 space-y-2 text-xs">
            {openIssues.length === 0 ? (
              <p className="text-muted-foreground">All floor and price issues are resolved.</p>
            ) : (
              openIssues.map((iss) => (
                <div key={iss.id} className="rounded-lg border p-3">
                  <p className="font-semibold">
                    {iss.productName} · {iss.kind.replace(/_/g, " ")}
                  </p>
                  <p className="mt-0.5 text-muted-foreground">{iss.note}</p>
                  {iss.shelfPriceFound !== undefined && iss.systemPrice !== undefined && (
                    <p className="mt-1 font-mono text-amber-700">
                      Shelf tag: ₦{iss.shelfPriceFound.toLocaleString("en-NG")} vs System: ₦
                      {iss.systemPrice.toLocaleString("en-NG")}
                    </p>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-2"
                    onClick={() =>
                      onMutate(
                        (s) =>
                          resolveFloorIssue(s, {
                            issueId: iss.id,
                            resolutionNote: "Verified catalog price and queued updated shelf tag",
                            queueLabelReprint: iss.kind === "price_discrepancy",
                          }),
                        `Resolved ${iss.productName} issue.`,
                      )
                    }
                  >
                    Resolve &amp; Queue Label
                  </Button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-base font-semibold">Register Variance Exceptions ({reviewShifts.length})</h2>
          <div className="mt-3 space-y-2 text-xs">
            {reviewShifts.length === 0 ? (
              <p className="text-muted-foreground">No unresolved register cash variances.</p>
            ) : (
              reviewShifts.map((sh) => (
                <div key={sh.id} className="rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                  <p className="font-semibold">
                    {sh.registerName} ({sh.cashierName}) · Variance:{" "}
                    <span className="font-mono text-destructive">
                      {formatMoney(sh.cashVariance ?? 0, state.meta.currency, { decimals: false })}
                    </span>
                  </p>
                  <p className="text-muted-foreground">
                    Expected {formatMoney(sh.expectedCash, state.meta.currency, { decimals: false })} · Counted{" "}
                    {formatMoney(sh.countedCash ?? 0, state.meta.currency, { decimals: false })}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <input
                      className="field flex-1 text-xs"
                      placeholder="Supervisor review outcome…"
                      value={varianceNotes[sh.id] ?? ""}
                      onChange={(e) =>
                        setVarianceNotes((prev) => ({ ...prev, [sh.id]: e.target.value }))
                      }
                    />
                    <Button
                      size="sm"
                      onClick={() =>
                        onMutate(
                          (s) =>
                            reviewShiftVariance(s, {
                              shiftId: sh.id,
                              outcome:
                                varianceNotes[sh.id] ||
                                "Shortage investigated and logged with cashier",
                            }),
                          "Recorded supervisor variance review.",
                        )
                      }
                    >
                      Record Review
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-base font-semibold">Recent Sales Void &amp; Staff Assignment</h2>
          <div className="mt-3 space-y-2 text-xs">
            {state.sales.slice(0, 3).map((sale) => (
              <div key={sale.id} className="flex items-center justify-between rounded border px-3 py-2">
                <span>
                  {sale.receiptNumber} · {formatMoney(sale.totalDue, state.meta.currency, { decimals: false })} ({sale.status})
                </span>
                {sale.status === "completed" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      onMutate(
                        (s) => voidRetailSale(s, { saleId: sale.id, reason: "Supervisor void" }),
                        `Voided ${sale.receiptNumber}.`,
                      )
                    }
                  >
                    Void
                  </Button>
                )}
              </div>
            ))}
          </div>
          {!state.meta.merchant && <form
            className="mt-4 flex flex-wrap gap-2 border-t pt-4 text-xs"
            onSubmit={(e) => {
              e.preventDefault();
              onMutate(
                (s) => assignRetailStaff(s, { name: staffName, role: staffRole }),
                `Assigned ${staffName} to retail roster.`,
              );
              setStaffName("");
            }}
          >
            <input
              required
              className="field flex-1 text-xs"
              placeholder="Assign staff name"
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
            />
            <select
              className="field w-40 text-xs"
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value as RetailRole)}
            >
              <option value="cashier">Cashier</option>
              <option value="sales_associate">Sales Associate</option>
              <option value="replenishment_officer">Replenishment</option>
              <option value="receiving_clerk">Receiving Clerk</option>
            </select>
            <Button type="submit" size="sm" variant="outline">
              Assign
            </Button>
          </form>}
        </section>
      </div>
    </div>
  );
}