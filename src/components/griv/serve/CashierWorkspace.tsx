import { useState } from "react";
import { Banknote, CheckCircle2, Receipt, Split } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import {
  closeGuestSession,
  closeRegisterShift,
  computeGuestObligations,
  generateBillForTab,
  openRegisterShift,
  recordPayment,
  requestApproval,
  splitBill,
  type PaymentMethod,
  type ServeState,
} from "@/lib/serve";

export function CashierWorkspace({
  state,
  onMutate,
}: {
  state: ServeState;
  onMutate: (fn: (s: ServeState) => ServeState, okMsg: string) => void;
}) {
  const openShift = state.shifts.find((sh) => sh.status === "open") ?? null;
  const [registerId, setRegisterId] = useState(state.registers[0]?.id ?? "");
  const [floatAmt, setFloatAmt] = useState("50000");
  const [countedCash, setCountedCash] = useState("");
  const [selectedBillId, setSelectedBillId] = useState(state.bills[0]?.id ?? "");
  const [splitNames, setSplitNames] = useState(state.meta.merchant ? "" : "Emmanuel, Chidi, Uche, Damilola, Tobi, Kemi");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("cash");
  const [payAmounts, setPayAmounts] = useState<Record<string, string>>({});
  const [discountPct, setDiscountPct] = useState("10");
  const [discountReason, setDiscountReason] = useState(state.meta.merchant ? "" : "VIP guest courtesy");

  const unbilledTabs = state.tabs.filter(
    (t) =>
      t.status === "open" &&
      !state.bills.some((b) => b.tabIds.includes(t.id) && b.status !== "voided") &&
      state.orderItems.some(
        (i) => i.tabId === t.id && i.status !== "cancelled" && i.status !== "unavailable",
      ),
  );
  const selectedBill = state.bills.find((b) => b.id === selectedBillId) ?? state.bills[0] ?? null;
  const billAllocs = selectedBill
    ? state.allocations.filter((a) => a.billId === selectedBill.id)
    : [];
  const guestObligations = computeGuestObligations(state);

  return (
    <div className="space-y-6">
      <section className="rounded-xl border bg-cream/60 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">
              {openShift ? `Active shift · ${openShift.registerName}` : "Open a register shift"}
            </h2>
            {openShift ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Float:{" "}
                <strong className="font-mono text-foreground">
                  {formatMoney(openShift.openingFloat, state.meta.currency, { decimals: false })}
                </strong>{" "}
                · Expected cash:{" "}
                <strong className="font-mono text-foreground">
                  {formatMoney(openShift.expectedCash, state.meta.currency, { decimals: false })}
                </strong>{" "}
                · Simulated electronic:{" "}
                <strong className="font-mono text-foreground">
                  {formatMoney(openShift.simulatedElectronicTotal, state.meta.currency, {
                    decimals: false,
                  })}
                </strong>
              </p>
            ) : (
              <p className="mt-1 text-xs text-muted-foreground">
                Open an authorized register shift with an opening cash float before collecting cash.
              </p>
            )}
          </div>
          {!openShift ? (
            <div className="flex flex-wrap items-center gap-2">
              <select
                className="field text-xs"
                value={registerId || state.registers[0]?.id || ""}
                onChange={(e) => setRegisterId(e.target.value)}
              >
                {state.registers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                className="field w-32 text-xs"
                value={floatAmt}
                onChange={(e) => setFloatAmt(e.target.value)}
                placeholder="Opening float"
              />
              <Button
                size="sm"
                onClick={() =>
                  onMutate(
                    (s) =>
                      openRegisterShift(s, {
                        registerId: registerId || s.registers[0]?.id || "",
                        openingFloat: Number(floatAmt) || 0,
                      }).state,
                    "Register shift opened",
                  )
                }
              >
                Open shift
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={0}
                className="field w-36 text-xs"
                placeholder="Counted cash"
                value={countedCash}
                onChange={(e) => setCountedCash(e.target.value)}
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  onMutate(
                    (s) =>
                      closeRegisterShift(s, {
                        shiftId: openShift.id,
                        countedCash: Number(countedCash || openShift.expectedCash),
                      }),
                    "Closed register shift and calculated cash variance",
                  );
                  setCountedCash("");
                }}
              >
                Close shift
              </Button>
            </div>
          )}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1fr_1.35fr]">
        <div className="space-y-6">
          {unbilledTabs.length > 0 && (
            <section className="rounded-xl border bg-card p-5 space-y-3">
              <h2 className="text-sm font-semibold">Open tabs ready for billing ({unbilledTabs.length})</h2>
              {unbilledTabs.map((tab) => {
                const amt = state.orderItems
                  .filter(
                    (i) => i.tabId === tab.id && i.status !== "cancelled" && i.status !== "unavailable",
                  )
                  .reduce((s, i) => s + i.lineTotal, 0);
                return (
                  <div key={tab.id} className="flex items-center justify-between gap-2 border-t pt-3 text-xs">
                    <div>
                      <p className="font-semibold">{tab.label}</p>
                      <p className="font-mono text-muted-foreground">
                        {formatMoney(amt, state.meta.currency, { decimals: false })}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      onClick={() =>
                        onMutate((s) => {
                          const res = generateBillForTab(s, { tabId: tab.id });
                          setSelectedBillId(res.bill.id);
                          return res.state;
                        }, `Generated bill for ${tab.label}`)
                      }
                    >
                      <Receipt className="size-3.5" />
                      Generate bill
                    </Button>
                  </div>
                );
              })}
            </section>
          )}

          <section className="rounded-xl border bg-card p-5 space-y-3">
            <h2 className="text-base font-semibold">Bills ({state.bills.length})</h2>
            {state.bills.length === 0 ? (
              <p className="text-xs text-muted-foreground">No bills generated yet.</p>
            ) : (
              <div className="space-y-2">
                {state.bills.map((bill) => {
                  const active = selectedBill?.id === bill.id;
                  const balance = Math.max(0, bill.totalDue - bill.paidAmount);
                  return (
                    <button
                      key={bill.id}
                      type="button"
                      onClick={() => setSelectedBillId(bill.id)}
                      className={`w-full rounded-lg border p-3 text-left text-xs transition-colors ${
                        active ? "border-primary bg-cream/60" : "hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{bill.label}</span>
                        <span className="rounded bg-muted px-1.5 py-0.5 uppercase">
                          {bill.status.replace("_", " ")}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between font-mono text-muted-foreground">
                        <span>
                          Total {formatMoney(bill.totalDue, state.meta.currency, { decimals: false })}
                        </span>
                        <span className={balance > 0 ? "text-primary font-semibold" : "text-credit"}>
                          Due {formatMoney(balance, state.meta.currency, { decimals: false })}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-xl border bg-card p-5 space-y-3">
            <h2 className="text-sm font-semibold">Combined guest obligations (multi-tab view)</h2>
            <p className="text-xs text-muted-foreground">
              Shows each guest's separate personal tabs and VIP split shares without double-charging.
            </p>
            <div className="divide-y text-xs">
              {guestObligations.map((row) => (
                <div key={row.guestName} className="py-2.5">
                  <div className="flex items-center justify-between font-semibold">
                    <span>
                      {row.guestName} ({row.obligations.length} obligation
                      {row.obligations.length === 1 ? "" : "s"})
                    </span>
                    <span className="font-mono">
                      Owes {formatMoney(row.totalOutstanding, state.meta.currency, { decimals: false })} /{" "}
                      {formatMoney(row.totalDue, state.meta.currency, { decimals: false })}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {row.obligations
                      .map(
                        (o) =>
                          `${o.billLabel}: ${formatMoney(o.amountDue, state.meta.currency, { decimals: false })}`,
                      )
                      .join(" + ")}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section className="rounded-xl border bg-card p-5 space-y-5">
          {!selectedBill ? (
            <p className="text-sm text-muted-foreground">Select a bill to split or collect payment.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
                <div>
                  <h2 className="text-lg font-semibold">{selectedBill.label}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Subtotal {formatMoney(selectedBill.subtotal, state.meta.currency, { decimals: false })}
                    {selectedBill.discountAmount > 0
                      ? ` · Discount -${formatMoney(selectedBill.discountAmount, state.meta.currency, { decimals: false })}`
                      : ""}{" "}
                    · Paid {formatMoney(selectedBill.paidAmount, state.meta.currency, { decimals: false })}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Outstanding</p>
                  <p className="font-mono text-2xl font-semibold text-primary">
                    {formatMoney(
                      Math.max(0, selectedBill.totalDue - selectedBill.paidAmount),
                      state.meta.currency,
                      { decimals: false },
                    )}
                  </p>
                </div>
              </div>

              {selectedBill.status === "open" && selectedBill.paidAmount === 0 && (
                <div className="grid gap-3 rounded-lg border bg-muted/40 p-3.5 sm:grid-cols-2">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold">Equal bill split (e.g. 6-way VIP split)</p>
                    <input
                      className="field w-full text-xs"
                      value={splitNames}
                      onChange={(e) => setSplitNames(e.target.value)}
                      placeholder="Comma-separated guest names"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onMutate(
                          (s) =>
                            splitBill(s, {
                              billId: selectedBill.id,
                              mode: "equal",
                              payerNames: splitNames.split(","),
                            }).state,
                          `Split ${selectedBill.label} equally`,
                        )
                      }
                    >
                      <Split className="size-3.5" />
                      Apply equal split
                    </Button>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold">Request discount approval</p>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={1}
                        max={50}
                        className="field w-20 text-xs"
                        value={discountPct}
                        onChange={(e) => setDiscountPct(e.target.value)}
                      />
                      <input
                        className="field flex-1 text-xs"
                        value={discountReason}
                        onChange={(e) => setDiscountReason(e.target.value)}
                      />
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onMutate(
                          (s) =>
                            requestApproval(s, {
                              kind: "discount",
                              targetId: selectedBill.id,
                              amount: Math.round((selectedBill.subtotal * Number(discountPct)) / 100),
                              percent: Number(discountPct),
                              reason: discountReason,
                            }).state,
                          `Submitted ${discountPct}% discount approval request to Floor Manager`,
                        )
                      }
                    >
                      Request {discountPct}% discount
                    </Button>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">
                    Bill allocations ({billAllocs.length})
                  </h3>
                  <select
                    aria-label="Payment method"
                    className="field text-xs"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  >
                    {(!state.meta.merchant || state.registers.find(r => r.id === openShift?.registerId)?.paymentMethods?.includes("cash")) && <option value="cash">Cash (recorded)</option>}
                    {(!state.meta.merchant || state.registers.find(r => r.id === openShift?.registerId)?.paymentMethods?.includes("card_simulated")) && <option value="card_simulated">Card terminal (simulated)</option>}
                    {(!state.meta.merchant || state.registers.find(r => r.id === openShift?.registerId)?.paymentMethods?.includes("transfer_simulated")) && <option value="transfer_simulated">Bank transfer (simulated)</option>}
                  </select>
                </div>
                {billAllocs.map((alloc) => {
                  const rem = Math.max(0, alloc.amountDue - alloc.amountPaid);
                  const raw = payAmounts[alloc.id] ?? String(rem);
                  return (
                    <div
                      key={alloc.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold">
                          {alloc.payerName}{" "}
                          <span className="ml-1 rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase">
                            {alloc.status.replace("_", " ")}
                          </span>
                        </p>
                        <p className="mt-0.5 font-mono text-muted-foreground">
                          Share {formatMoney(alloc.amountDue, state.meta.currency, { decimals: false })} ·
                          Paid {formatMoney(alloc.amountPaid, state.meta.currency, { decimals: false })} ·
                          Rem {formatMoney(rem, state.meta.currency, { decimals: false })}
                        </p>
                      </div>
                      {rem > 0 ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            max={rem}
                            className="field w-28 font-mono text-xs"
                            value={raw}
                            onChange={(e) =>
                              setPayAmounts((prev) => ({ ...prev, [alloc.id]: e.target.value }))
                            }
                          />
                          <Button
                            size="sm"
                            onClick={() => {
                              const amt = Number(raw) || rem;
                              const key = `pay_${alloc.id}_${Date.now()}`;
                              onMutate(
                                (s) =>
                                  recordPayment(s, {
                                    idempotencyKey: key,
                                    billId: selectedBill.id,
                                    allocationId: alloc.id,
                                    method: payMethod,
                                    amount: amt,
                                  }).state,
                                `Recorded ${payMethod === "cash" ? "cash" : "simulated electronic"} payment of ${formatMoney(amt, state.meta.currency, { decimals: false })} for ${alloc.payerName}`,
                              );
                              setPayAmounts((prev) => ({ ...prev, [alloc.id]: "" }));
                            }}
                          >
                            <Banknote className="size-3.5" />
                            Collect
                          </Button>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-credit">
                          <CheckCircle2 className="size-3.5" />
                          Settled
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {selectedBill.status === "settled" && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-success/30 p-3 text-xs">
                  <span>Bill settled. You may close the linked guest session(s).</span>
                  <Button
                    size="sm"
                    onClick={() =>
                      onMutate((s) => {
                        let next = s;
                        const tabIds = new Set(selectedBill.tabIds);
                        const sesIds = new Set(
                          s.tabs.filter((t) => tabIds.has(t.id)).map((t) => t.sessionId),
                        );
                        for (const sid of sesIds) {
                          const ses = next.sessions.find((x) => x.id === sid);
                          if (ses && ses.status !== "closed") {
                            next = closeGuestSession(next, { sessionId: sid });
                          }
                        }
                        return next;
                      }, "Closed settled guest session(s)")
                    }
                  >
                    Close session
                  </Button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}