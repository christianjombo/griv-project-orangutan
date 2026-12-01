import { useMemo, useRef, useState } from "react";
import { Barcode, PauseCircle, PlayCircle, Printer, RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import {
  closeRetailShift,
  completeRetailSale,
  effectivePriceForLocation,
  makeId,
  markBasketResumed,
  openRetailShift,
  processRetailReturn,
  requestRetailApproval,
  resolveProductByBarcode,
  suspendOrAssistBasket,
  type BasketLine,
  type RetailPaymentMethod,
  type RetailSale,
  type RetailState,
} from "@/lib/retail";

export function RetailCashierWorkspace({
  state,
  onMutate,
}: {
  state: RetailState;
  onMutate: (fn: (s: RetailState) => RetailState, okMsg: string) => void;
}) {
  const [selectedRegisterId, setSelectedRegisterId] = useState(state.registers[0]?.id ?? "");
  const [openingFloat, setOpeningFloat] = useState("10000");
  const [countedCash, setCountedCash] = useState("");
  const [closeNotes, setCloseNotes] = useState("");

  const [barcodeInput, setBarcodeInput] = useState("");
  const [scanError, setScanError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [basket, setBasket] = useState<BasketLine[]>([]);
  const [resumedBasketId, setResumedBasketId] = useState<string | null>(null);
  const [assistedByStaffId, setAssistedByStaffId] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [discountPct, setDiscountPct] = useState("0");
  const [discountReason, setDiscountReason] = useState("");
  const [promoId, setPromoId] = useState("");

  const [cashTender, setCashTender] = useState("");
  const [elecMethod, setElecMethod] = useState<Exclude<RetailPaymentMethod, "cash">>("card_simulated");
  const [elecTender, setElecTender] = useState("");
  const [lastReceipt, setLastReceipt] = useState<RetailSale | null>(state.sales[0] ?? null);
  const [pendingClientReqId, setPendingClientReqId] = useState(() => makeId("req"));

  // Returns & Exchanges
  const [retReceiptSearch, setRetReceiptSearch] = useState("");
  const [retProductId, setRetProductId] = useState("");
  const [retQty, setRetQty] = useState("1");
  const [retDisp, setRetDisp] = useState<"sellable" | "damaged" | "exchange">("sellable");
  const [retExProductId, setRetExProductId] = useState("");
  const [retReason, setRetReason] = useState("");
  const [retRefundMethod, setRetRefundMethod] = useState<RetailPaymentMethod>("cash");
  const scanRef = useRef<HTMLInputElement>(null);

  const register = state.registers.find((r) => r.id === selectedRegisterId) ?? state.registers[0];
  const activeShift = register?.activeShiftId
    ? state.shifts.find((s) => s.id === register.activeShiftId && s.status === "open") ?? null
    : null;

  const addProduct = (productId: string, barcodeUsed?: string, qtyDelta = 1) => {
    const prod = state.products.find((p) => p.id === productId);
    if (!prod || !register) return;
    const unitPrice = effectivePriceForLocation(prod, register.locationId);
    setBasket((prev) => {
      const existing = prev.find((l) => l.productId === prod.id);
      if (existing) {
        const nextQty = prod.weighable
          ? Math.round((existing.quantity + qtyDelta) * 100) / 100
          : existing.quantity + qtyDelta;
        return prev.map((l) =>
          l.productId === prod.id
            ? { ...l, quantity: nextQty, lineTotal: Math.round(nextQty * l.effectiveUnitPrice) }
            : l,
        );
      }
      return [
        ...prev,
        {
          lineId: makeId("bl"),
          productId: prod.id,
          sku: prod.sku,
          name: prod.name,
          barcodeScanned: barcodeUsed ?? prod.primaryBarcode,
          quantity: qtyDelta,
          unitLabel: prod.sellingUnit,
          originalUnitPrice: unitPrice,
          effectiveUnitPrice: unitPrice,
          lineDiscount: 0,
          taxRatePct: prod.taxRatePct,
          lineTotal: Math.round(unitPrice * qtyDelta),
        },
      ];
    });
    setPendingClientReqId(makeId("req"));
  };

  const handleScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setScanError(null);
    const prod = resolveProductByBarcode(state.products, barcodeInput);
    if (!prod) {
      setScanError(`Unknown barcode "${barcodeInput.trim()}" — use search fallback below.`);
      return;
    }
    addProduct(prod.id, barcodeInput.trim(), 1);
    setBarcodeInput("");
    scanRef.current?.focus();
  };

  const subtotal = basket.reduce((s, l) => s + l.lineTotal, 0);
  const discPctNum = Math.max(0, Math.min(100, Number(discountPct) || 0));
  const discAmt = Math.round((subtotal * discPctNum) / 100);
  const totalDue = Math.max(0, subtotal - discAmt);
  const cashNum = Math.max(0, Number(cashTender) || 0);
  const elecNum = Math.max(0, Number(elecTender) || 0);
  const tendered = cashNum + elecNum;
  const changeDue = Math.max(0, tendered - totalDue);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.products
      .filter(
        (p) =>
          p.active &&
          (!q ||
            p.name.toLowerCase().includes(q) ||
            p.primaryBarcode.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q)),
      )
      .slice(0, 12);
  }, [state.products, searchQuery]);

  const heldBaskets = state.suspendedBaskets.filter((b) => b.status === "held");
  const matchedReturnSale = useMemo(() => {
    const q = retReceiptSearch.trim().toLowerCase();
    if (!q) return state.sales.find((s) => s.status !== "voided") ?? null;
    return (
      state.sales.find(
        (s) =>
          s.status !== "voided" &&
          (s.receiptNumber.toLowerCase().includes(q) || s.id.toLowerCase().includes(q)),
      ) ?? null
    );
  }, [state.sales, retReceiptSearch]);

  const handleCompleteSale = () => {
    if (!register) return;
    const tenders: { method: RetailPaymentMethod; amount: number }[] = [];
    if (cashNum > 0) tenders.push({ method: "cash", amount: cashNum });
    if (elecNum > 0) tenders.push({ method: elecMethod, amount: elecNum });
    let completed: RetailSale | null = null;
    onMutate((s) => {
      const res = completeRetailSale(s, {
        clientRequestId: pendingClientReqId,
        registerId: register.id,
        lines: basket.map((l) => ({ productId: l.productId, quantity: l.quantity })),
        discountPct: discPctNum,
        discountReason,
        promotionId: promoId || null,
        tenders,
        customerName,
        assistedByStaffId,
        resumedBasketId,
      });
      completed = res.sale;
      return res.state;
    }, `Sale completed on ${register.name}.`);
    if (completed) {
      setLastReceipt(completed);
      setBasket([]);
      setCashTender("");
      setElecTender("");
      setDiscountPct("0");
      setDiscountReason("");
      setCustomerName("");
      setResumedBasketId(null);
      setAssistedByStaffId(null);
      setPendingClientReqId(makeId("req"));
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border bg-cream/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="pos-reg">
              Register
            </label>
            <select
              id="pos-reg"
              className="field max-w-xs py-1.5 text-sm"
              value={register?.id ?? ""}
              onChange={(e) => setSelectedRegisterId(e.target.value)}
            >
              {state.registers.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.activeShiftId ? "Open" : "Closed"})
                </option>
              ))}
            </select>
            {activeShift && (
              <div className="flex flex-wrap gap-3 text-xs">
                <span>
                  Expected drawer cash:{" "}
                  <strong className="font-mono">
                    {formatMoney(activeShift.expectedCash, state.meta.currency, { decimals: false })}
                  </strong>
                </span>
                <span>
                  Simulated electronic:{" "}
                  <strong className="font-mono">
                    {formatMoney(activeShift.electronicSalesTotal, state.meta.currency, { decimals: false })}
                  </strong>
                </span>
              </div>
            )}
          </div>
          {!activeShift && register ? (
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                onMutate(
                  (s) =>
                    openRetailShift(s, {
                      registerId: register.id,
                      openingFloat: Number(openingFloat) || 0,
                    }).state,
                  `Opened register shift on ${register.name}.`,
                );
              }}
            >
              <input
                type="number"
                min={0}
                className="field w-36 py-1.5 text-sm"
                value={openingFloat}
                onChange={(e) => setOpeningFloat(e.target.value)}
                placeholder="Opening float"
              />
              <Button type="submit" size="sm">
                Open Shift
              </Button>
            </form>
          ) : activeShift ? (
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                onMutate(
                  (s) =>
                    closeRetailShift(s, {
                      shiftId: activeShift.id,
                      countedCash: Number(countedCash),
                      notes: closeNotes,
                    }),
                  `Closed shift on ${activeShift.registerName}.`,
                );
                setCountedCash("");
                setCloseNotes("");
              }}
            >
              <input
                type="number"
                required
                min={0}
                className="field w-36 py-1.5 text-sm"
                value={countedCash}
                onChange={(e) => setCountedCash(e.target.value)}
                placeholder="Counted cash (₦)"
              />
              <input
                className="field w-40 py-1.5 text-sm"
                value={closeNotes}
                onChange={(e) => setCloseNotes(e.target.value)}
                placeholder="Shift close note"
              />
              <Button type="submit" size="sm" variant="outline">
                Close Shift
              </Button>
            </form>
          ) : null}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.25fr_1fr]">
        <div className="space-y-4">
          <section className="rounded-xl border bg-card p-5">
            <form onSubmit={handleScanSubmit} className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Barcode className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
                <input
                  ref={scanRef}
                  aria-label="Scan barcode"
                  className="field pl-9 font-mono text-sm"
                  placeholder="Scan barcode or SKU and press Enter (e.g. 615100001001)…"
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                />
              </div>
              <Button type="submit">Scan / Add</Button>
            </form>
            {scanError && <p className="mt-2 text-xs text-destructive">{scanError}</p>}

            <div className="mt-4 flex items-center gap-2">
              <Search className="size-4 text-muted-foreground" />
              <input
                className="field py-1.5 text-sm"
                placeholder="Search fallback by product name, category, or SKU…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-2 md:grid-cols-3">
              {filteredProducts.map((p) => {
                const price = register
                  ? effectivePriceForLocation(p, register.locationId)
                  : p.sellingPrice;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addProduct(p.id, p.primaryBarcode, p.weighable ? 0.5 : 1)}
                    className="rounded-lg border bg-card p-2.5 text-left transition-colors hover:border-primary/50 hover:bg-cream/50"
                  >
                    <p className="truncate text-xs font-semibold">{p.name}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                      {p.primaryBarcode}
                    </p>
                    <p className="mt-1 font-mono text-xs font-semibold text-primary">
                      {formatMoney(price, state.meta.currency, { decimals: false })} / {p.sellingUnit}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {heldBaskets.length > 0 && (
            <section className="rounded-xl border bg-card p-4">
              <h2 className="text-sm font-semibold">Suspended &amp; Assisted Baskets ({heldBaskets.length})</h2>
              <div className="mt-2 space-y-2">
                {heldBaskets.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold">
                        {b.label} · {b.customerName}
                      </p>
                      <p className="text-muted-foreground">
                        {b.source === "sales_associate_assisted" ? "Sales Floor handoff" : "Held at register"} ·{" "}
                        {b.lines.length} line(s)
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setBasket(b.lines);
                          setCustomerName(b.customerName);
                          setResumedBasketId(b.id);
                          setAssistedByStaffId(
                            b.source === "sales_associate_assisted" ? b.createdByStaffId : null,
                          );
                        }}
                      >
                        <PlayCircle className="size-3.5" />
                        Resume
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          onMutate(
                            (s) => markBasketResumed(s, { basketId: b.id, discard: true }),
                            "Discarded held basket.",
                          )
                        }
                      >
                        Discard
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <section className="rounded-xl border bg-card p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Active Basket ({basket.length})</h2>
            <div className="flex gap-1.5">
              <Button
                size="sm"
                variant="outline"
                disabled={basket.length === 0}
                onClick={() => {
                  onMutate(
                    (s) =>
                      suspendOrAssistBasket(s, {
                        label: `Held ${register?.name ?? "Lane"}`,
                        customerName,
                        source: "cashier_suspended",
                        lines: basket,
                        discountPct: discPctNum,
                        discountReason,
                      }).state,
                    "Basket suspended.",
                  );
                  setBasket([]);
                }}
              >
                <PauseCircle className="size-3.5" />
                Suspend
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setBasket([])}>
                Clear
              </Button>
            </div>
          </div>

          <div className="mt-3 divide-y text-sm">
            {basket.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                Scan a barcode or tap a product to build a customer basket.
              </p>
            ) : (
              basket.map((l) => {
                const prod = state.products.find((p) => p.id === l.productId);
                return (
                  <div key={l.lineId} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{l.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {formatMoney(l.effectiveUnitPrice, state.meta.currency, { decimals: false })} / {l.unitLabel}
                      </p>
                    </div>
                    <input
                      type="number"
                      step={prod?.weighable ? "0.1" : "1"}
                      min={prod?.weighable ? "0.1" : "1"}
                      aria-label={`Quantity for ${l.name}`}
                      className="field w-16 py-1 text-center font-mono text-xs"
                      value={l.quantity}
                      onChange={(e) => {
                        const q = Math.max(prod?.weighable ? 0.1 : 1, Number(e.target.value) || 1);
                        setBasket((prev) =>
                          prev.map((x) =>
                            x.lineId === l.lineId
                              ? { ...x, quantity: q, lineTotal: Math.round(q * x.effectiveUnitPrice) }
                              : x,
                          ),
                        );
                      }}
                    />
                    <span className="w-24 text-right font-mono text-xs font-semibold">
                      {formatMoney(l.lineTotal, state.meta.currency, { decimals: false })}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setBasket((prev) => prev.filter((x) => x.lineId !== l.lineId))}
                    >
                      ×
                    </Button>
                  </div>
                );
              })
            )}
          </div>

          <div className="mt-4 grid gap-2 border-t pt-4 sm:grid-cols-2">
            <input
              className="field text-xs"
              placeholder="Customer name (optional)"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
            />
            <select
              className="field text-xs"
              value={promoId}
              onChange={(e) => setPromoId(e.target.value)}
            >
              <option value="">No promotion</option>
              {state.promotions
                .filter((p) => p.active)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
            <input
              type="number"
              min={0}
              max={100}
              className="field text-xs"
              placeholder="Discount %"
              value={discountPct}
              onChange={(e) => setDiscountPct(e.target.value)}
            />
            <input
              className="field text-xs"
              placeholder="Discount reason"
              value={discountReason}
              onChange={(e) => setDiscountReason(e.target.value)}
            />
          </div>
          {discPctNum > state.policy.maxCashierDiscountPct && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded bg-highlight/60 px-3 py-2 text-xs">
              <span>Exceeds cashier {state.policy.maxCashierDiscountPct}% cap.</span>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  onMutate(
                    (s) =>
                      requestRetailApproval(s, {
                        kind: "discount",
                        targetId: register?.id ?? "basket",
                        amount: discAmt,
                        percent: discPctNum,
                        reason: discountReason || `${discPctNum}% checkout discount`,
                      }).state,
                    "Sent discount approval request to Retail Supervisor.",
                  )
                }
              >
                Request Supervisor Approval
              </Button>
            </div>
          )}

          <div className="mt-4 space-y-1 border-t pt-3 text-sm">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Subtotal</span>
              <span className="font-mono">{formatMoney(subtotal, state.meta.currency, { decimals: false })}</span>
            </div>
            {discAmt > 0 && (
              <div className="flex justify-between text-xs text-credit">
                <span>Discount ({discPctNum}%)</span>
                <span className="font-mono">-{formatMoney(discAmt, state.meta.currency, { decimals: false })}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-semibold">
              <span>Total Due</span>
              <span className="font-mono">{formatMoney(totalDue, state.meta.currency, { decimals: false })}</span>
            </div>
          </div>

          <div className="mt-4 space-y-2 border-t pt-4">
            <p className="text-xs font-semibold">Split / Multi-Tender Payment</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="number"
                min={0}
                className="field font-mono text-sm"
                placeholder="Cash tendered (₦)"
                value={cashTender}
                onChange={(e) => setCashTender(e.target.value)}
              />
              <div className="flex gap-1.5">
                <select
                  className="field w-36 text-xs"
                  value={elecMethod}
                  onChange={(e) => setElecMethod(e.target.value as Exclude<RetailPaymentMethod, "cash">)}
                >
                  <option value="card_simulated">Card (Sim)</option>
                  <option value="transfer_simulated">Transfer (Sim)</option>
                  <option value="pos_simulated">POS (Sim)</option>
                </select>
                <input
                  type="number"
                  min={0}
                  className="field flex-1 font-mono text-sm"
                  placeholder="Electronic (₦)"
                  value={elecTender}
                  onChange={(e) => setElecTender(e.target.value)}
                />
              </div>
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Tendered: <strong className="font-mono">{formatMoney(tendered, state.meta.currency, { decimals: false })}</strong>
              </span>
              <span>
                Change due: <strong className="font-mono text-foreground">{formatMoney(changeDue, state.meta.currency, { decimals: false })}</strong>
              </span>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={totalDue <= 0}
                onClick={() => {
                  setCashTender(String(totalDue));
                  setElecTender("");
                }}
              >
                Exact Cash
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={totalDue <= 0}
                onClick={() => {
                  setCashTender("");
                  setElecTender(String(totalDue));
                }}
              >
                Full Electronic (Sim)
              </Button>
              <Button
                type="button"
                className="ml-auto"
                disabled={basket.length === 0 || !activeShift}
                onClick={handleCompleteSale}
              >
                Complete Sale
              </Button>
            </div>
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border bg-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Latest Receipt</h2>
            {lastReceipt && (
              <Button size="sm" variant="outline" onClick={() => window.print()}>
                <Printer className="size-3.5" />
                Print receipt
              </Button>
            )}
          </div>
          {lastReceipt ? (
            <div className="mt-3 space-y-2 rounded-lg border bg-cream/40 p-4 font-mono text-xs">
              <div className="flex justify-between font-semibold">
                <span>{state.meta.businessName} · {state.meta.operationName}</span>
                <span>{lastReceipt.receiptNumber}</span>
              </div>
              <div className="divide-y border-y py-2">
                {lastReceipt.lines.map((l) => (
                  <div key={l.id} className="flex justify-between py-1">
                    <span>{l.quantity}× {l.name}</span>
                    <span>{formatMoney(l.lineTotal, state.meta.currency, { decimals: false })}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-semibold">
                <span>TOTAL</span>
                <span>{formatMoney(lastReceipt.totalDue, state.meta.currency, { decimals: false })}</span>
              </div>
              {lastReceipt.tenders.map((t) => (
                <div key={t.id} className="flex justify-between text-muted-foreground">
                  <span>{t.method.replace(/_/g, " ")}{t.isSimulated ? " [SIMULATED]" : ""}</span>
                  <span>{formatMoney(t.amount, state.meta.currency, { decimals: false })}</span>
                </div>
              ))}
              {lastReceipt.changeDue > 0 && (
                <div className="flex justify-between">
                  <span>Change returned</span>
                  <span>{formatMoney(lastReceipt.changeDue, state.meta.currency, { decimals: false })}</span>
                </div>
              )}
            </div>
          ) : (
            <p className="mt-3 text-xs text-muted-foreground">
              Complete a checkout to preview and print its receipt.
            </p>
          )}
        </section>

        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-base font-semibold">Returns &amp; Exchanges</h2>
          <div className="mt-3 space-y-3">
            <input
              className="field text-xs"
              placeholder="Lookup receipt number (e.g. RCP-1001)…"
              value={retReceiptSearch}
              onChange={(e) => setRetReceiptSearch(e.target.value)}
            />
            {matchedReturnSale ? (
              <form
                className="space-y-2.5 text-xs"
                onSubmit={(e) => {
                  e.preventDefault();
                  const pid = retProductId || matchedReturnSale.lines[0]?.productId || "";
                  onMutate(
                    (s) =>
                      processRetailReturn(s, {
                        idempotencyKey: makeId("retkey"),
                        saleId: matchedReturnSale.id,
                        productId: pid,
                        quantity: Number(retQty) || 1,
                        disposition: retDisp,
                        refundMethod: retRefundMethod,
                        ...(retDisp === "exchange" && retExProductId
                          ? { exchangeProductId: retExProductId, exchangeQuantity: 1, additionalPaymentMethod: "cash" }
                          : {}),
                        reason: retReason || "Customer return",
                      }).state,
                    `Processed ${retDisp} return for ${matchedReturnSale.receiptNumber}.`,
                  );
                  setRetReason("");
                }}
              >
                <p className="text-muted-foreground">
                  Receipt <strong>{matchedReturnSale.receiptNumber}</strong> ·{" "}
                  {formatMoney(matchedReturnSale.totalDue, state.meta.currency, { decimals: false })}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <select
                    className="field text-xs"
                    value={retProductId || matchedReturnSale.lines[0]?.productId || ""}
                    onChange={(e) => setRetProductId(e.target.value)}
                  >
                    {matchedReturnSale.lines.map((l) => (
                      <option key={l.id} value={l.productId}>
                        {l.name} (avail: {l.quantity - l.returnedQty})
                      </option>
                    ))}
                  </select>
                  <select
                    className="field text-xs"
                    value={retDisp}
                    onChange={(e) => setRetDisp(e.target.value as "sellable" | "damaged" | "exchange")}
                  >
                    <option value="sellable">Sellable return (restock floor)</option>
                    <option value="damaged">Damaged return (quarantine)</option>
                    <option value="exchange">Exchange for another item</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    className="field text-xs"
                    value={retQty}
                    onChange={(e) => setRetQty(e.target.value)}
                    placeholder="Qty"
                  />
                  <select
                    className="field text-xs"
                    value={retRefundMethod}
                    onChange={(e) => setRetRefundMethod(e.target.value as RetailPaymentMethod)}
                  >
                    <option value="cash">Cash refund</option>
                    <option value="card_simulated">Card refund (Sim)</option>
                    <option value="transfer_simulated">Transfer refund (Sim)</option>
                  </select>
                </div>
                {retDisp === "exchange" && (
                  <select
                    className="field text-xs"
                    value={retExProductId}
                    onChange={(e) => setRetExProductId(e.target.value)}
                  >
                    <option value="">Select replacement item…</option>
                    {state.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({formatMoney(p.sellingPrice, state.meta.currency, { decimals: false })})
                      </option>
                    ))}
                  </select>
                )}
                <input
                  required
                  className="field text-xs"
                  placeholder="Reason for return/exchange"
                  value={retReason}
                  onChange={(e) => setRetReason(e.target.value)}
                />
                <Button type="submit" size="sm" variant="outline">
                  <RotateCcw className="size-3.5" />
                  Process {retDisp}
                </Button>
              </form>
            ) : (
              <p className="text-xs text-muted-foreground">No completed sales available to return yet.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}