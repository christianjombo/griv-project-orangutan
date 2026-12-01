import { useState } from "react";
import { ArrowRightLeft, PackageCheck, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import {
  advanceCrossOperationTransfer,
  makeId,
  putAwayGoodsReceipt,
  receivePurchaseOrder,
  requestCrossOperationStockTransfer,
  type RetailState,
} from "@/lib/retail";

export function ReceivingWorkspace({
  state,
  onMutate,
}: {
  state: RetailState;
  onMutate: (fn: (s: RetailState) => RetailState, okMsg: string) => void;
}) {
  const openPos = state.purchaseOrders.filter(
    (p) => p.status === "approved" || p.status === "partially_received",
  );
  const [selectedPoId, setSelectedPoId] = useState(openPos[0]?.id ?? "");
  const activePo = openPos.find((p) => p.id === selectedPoId) ?? openPos[0] ?? null;
  const firstLine = activePo?.lines[0] ?? null;
  const remaining = firstLine
    ? Math.max(0, firstLine.orderedPurchaseQty - firstLine.receivedPurchaseQty)
    : 0;

  const [deliveredQty, setDeliveredQty] = useState(String(remaining || 10));
  const [acceptedQty, setAcceptedQty] = useState(String(remaining || 10));
  const [rejectedQty, setRejectedQty] = useState("0");
  const [damagedQty, setDamagedQty] = useState("0");
  const [batchCode, setBatchCode] = useState("BATCH-2026-01");
  const [expiryDate, setExpiryDate] = useState("2027-06-30");

  const stockroomLoc =
    state.inventory.locations.find((l) => l.kind === "central_stockroom")?.id ?? "sloc_mkt_stockroom";
  const [putawayDest, setPutawayDest] = useState("");
  const effectivePutawayDest =
    putawayDest && state.inventory.locations.some((l) => l.id === putawayDest)
      ? putawayDest
      : stockroomLoc;

  // Cross-product shared inventory transfer
  const defaultBarLoc =
    state.inventory.locations.find((l) => l.id === "sloc_bar")?.id ??
    state.inventory.locations.find((l) => l.kind === "bar_store")?.id ??
    state.inventory.locations.find((l) => l.id !== stockroomLoc)?.id ??
    "";
  const [trfItem, setTrfItem] = useState("");
  const [trfSource, setTrfSource] = useState("");
  const [trfDest, setTrfDest] = useState("");
  const [trfQty, setTrfQty] = useState("24");
  const [trfNote, setTrfNote] = useState("Bar & Lounge replenishment from Supermarket Stockroom");

  const sharedItems = state.inventory.items;
  const effectiveTrfItem =
    trfItem && sharedItems.some((i) => i.id === trfItem)
      ? trfItem
      : sharedItems.find((i) => i.id === "stk_eni_drink")?.id ?? sharedItems[0]?.id ?? "";
  const effectiveTrfSource =
    trfSource && state.inventory.locations.some((l) => l.id === trfSource)
      ? trfSource
      : stockroomLoc;
  const effectiveTrfDest =
    trfDest && state.inventory.locations.some((l) => l.id === trfDest)
      ? trfDest
      : defaultBarLoc;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-xl border bg-card p-5">
          <div className="flex items-center gap-2">
            <Truck className="size-4 text-primary" />
            <h2 className="text-base font-semibold">Receive Approved Purchase Order</h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Receiving converts purchase cartons/crates into base selling units. Goods receipt never
            marks a supplier invoice paid.
          </p>
          {activePo && firstLine ? (
            <form
              className="mt-4 space-y-3 text-xs"
              onSubmit={(e) => {
                e.preventDefault();
                onMutate(
                  (s) =>
                    receivePurchaseOrder(s, {
                      idempotencyKey: makeId("grnkey"),
                      poId: activePo.id,
                      lines: [
                        {
                          productId: firstLine.productId,
                          deliveredPurchaseQty: Number(deliveredQty),
                          acceptedPurchaseQty: Number(acceptedQty),
                          rejectedPurchaseQty: Number(rejectedQty) || 0,
                          damagedPurchaseQty: Number(damagedQty) || 0,
                          batchCode,
                          expiryDate: expiryDate || null,
                        },
                      ],
                    }).state,
                  `Received ${acceptedQty} ${firstLine.purchaseUnit} (${Number(acceptedQty) * firstLine.packSize} base units) against ${activePo.poNumber}.`,
                );
              }}
            >
              <select
                className="field text-xs"
                value={activePo.id}
                onChange={(e) => setSelectedPoId(e.target.value)}
              >
                {openPos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.poNumber} · {p.supplierName} ({p.lines[0]?.productName})
                  </option>
                ))}
              </select>
              <div className="rounded-lg border bg-cream/50 p-3">
                <p className="font-semibold">{firstLine.productName}</p>
                <p className="mt-0.5 text-muted-foreground">
                  Ordered: {firstLine.orderedPurchaseQty} {firstLine.purchaseUnit} · Already received:{" "}
                  {firstLine.receivedPurchaseQty} · Pack size: {firstLine.packSize} base units /{" "}
                  {firstLine.purchaseUnit}
                </p>
                <p className="mt-1 font-mono font-semibold text-primary">
                  Will add {(Number(acceptedQty) || 0) * firstLine.packSize} base units to Receiving
                  Bay
                </p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-muted-foreground">Delivered ({firstLine.purchaseUnit})</span>
                  <input
                    type="number"
                    min={0}
                    className="field text-xs"
                    value={deliveredQty}
                    onChange={(e) => setDeliveredQty(e.target.value)}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-muted-foreground">Accepted ({firstLine.purchaseUnit})</span>
                  <input
                    type="number"
                    min={0}
                    className="field text-xs"
                    value={acceptedQty}
                    onChange={(e) => setAcceptedQty(e.target.value)}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-muted-foreground">Rejected ({firstLine.purchaseUnit})</span>
                  <input
                    type="number"
                    min={0}
                    className="field text-xs"
                    value={rejectedQty}
                    onChange={(e) => setRejectedQty(e.target.value)}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-muted-foreground">Damaged ({firstLine.purchaseUnit})</span>
                  <input
                    type="number"
                    min={0}
                    className="field text-xs"
                    value={damagedQty}
                    onChange={(e) => setDamagedQty(e.target.value)}
                  />
                </label>
                <input
                  className="field text-xs"
                  value={batchCode}
                  onChange={(e) => setBatchCode(e.target.value)}
                  placeholder="Batch code"
                />
                <input
                  type="date"
                  className="field text-xs"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                />
              </div>
              <Button type="submit" size="sm">
                Post Goods Receipt (Invoice Unpaid)
              </Button>
            </form>
          ) : (
            <p className="mt-4 text-xs text-muted-foreground">
              No open approved Purchase Orders. Create and approve a PO in Procurement first.
            </p>
          )}
        </section>

        <section className="rounded-xl border bg-card p-5">
          <div className="flex items-center gap-2">
            <PackageCheck className="size-4 text-primary" />
            <h2 className="text-base font-semibold">Put-Away Queue (Receiving → Stockroom)</h2>
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs">
            <span className="text-muted-foreground">Put-away destination:</span>
            <select
              className="field max-w-xs py-1 text-xs"
              value={effectivePutawayDest}
              onChange={(e) => setPutawayDest(e.target.value)}
            >
              {state.inventory.locations
                .filter((l) => l.kind !== "receiving_area" && l.kind !== "damaged_quarantine")
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
            </select>
          </div>
          <div className="mt-3 space-y-2 text-xs">
            {state.goodsReceipts.length === 0 ? (
              <p className="text-muted-foreground">No goods receipts posted yet.</p>
            ) : (
              state.goodsReceipts.map((grn) => (
                <div key={grn.id} className="rounded-lg border p-3">
                  <div className="flex justify-between font-semibold">
                    <span>
                      {grn.receiptNumber} · {grn.poNumber}
                    </span>
                    <span className="text-amber-700">Invoice unpaid</span>
                  </div>
                  <p className="text-muted-foreground">
                    {grn.supplierName} · Accepted value{" "}
                    {formatMoney(grn.totalAcceptedCost, state.meta.currency, { decimals: false })}
                  </p>
                  {grn.lines.map((line) => {
                    const rem = line.acceptedBaseQty - line.putAwayQty;
                    return (
                      <div
                        key={line.productId}
                        className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t pt-2"
                      >
                        <span>
                          {line.productName}: {line.putAwayQty}/{line.acceptedBaseQty} put away (
                          {line.discrepancyNote})
                        </span>
                        {rem > 0 ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              onMutate(
                                (s) =>
                                  putAwayGoodsReceipt(s, {
                                    receiptId: grn.id,
                                    productId: line.productId,
                                    baseQty: rem,
                                    destinationLocationId: effectivePutawayDest,
                                  }),
                                `Put away ${rem} units of ${line.productName}.`,
                              )
                            }
                          >
                            Put away {rem}
                          </Button>
                        ) : (
                          <span className="font-medium text-credit">Put away complete</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <section className="rounded-xl border bg-card p-5">
        <div className="flex items-center gap-2">
          <ArrowRightLeft className="size-4 text-primary" />
          <h2 className="text-base font-semibold">
            Cross-Product Shared Stock Transfers (Supermarket ↔ Eni Bar &amp; Lounge / Branches)
          </h2>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Uses Griv&apos;s one shared location inventory ledger. Same-owner transfers create paired
          transfer_out/transfer_in movements with ₦0 customer revenue; different legal owners are
          flagged for intercompany billing.
        </p>
        <form
          className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            onMutate(
              (s) =>
                requestCrossOperationStockTransfer(s, {
                  sourceLocationId: effectiveTrfSource,
                  destinationLocationId: effectiveTrfDest,
                  stockItemId: effectiveTrfItem,
                  quantity: Number(trfQty),
                  note: trfNote,
                }).state,
              "Created inter-operation stock requisition.",
            );
          }}
        >
          <select className="field text-xs" value={effectiveTrfItem} onChange={(e) => setTrfItem(e.target.value)}>
            {sharedItems.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} (Stockroom: {i.balances[stockroomLoc] ?? 0})
              </option>
            ))}
          </select>
          <select className="field text-xs" value={effectiveTrfSource} onChange={(e) => setTrfSource(e.target.value)}>
            {state.inventory.locations.map((l) => (
              <option key={l.id} value={l.id}>
                From: {l.name}
              </option>
            ))}
          </select>
          <select className="field text-xs" value={effectiveTrfDest} onChange={(e) => setTrfDest(e.target.value)}>
            {state.inventory.locations.map((l) => (
              <option key={l.id} value={l.id}>
                To: {l.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            className="field text-xs"
            value={trfQty}
            onChange={(e) => setTrfQty(e.target.value)}
            placeholder="Quantity"
          />
          <Button type="submit" size="sm">
            Request Transfer
          </Button>
          <input
            className="field text-xs sm:col-span-2 lg:col-span-5"
            value={trfNote}
            onChange={(e) => setTrfNote(e.target.value)}
            placeholder="Transfer note"
          />
        </form>

        <div className="mt-4 space-y-2 text-xs">
          {state.inventory.requisitions.map((req) => {
            const src = state.inventory.locations.find((l) => l.id === req.sourceLocationId)?.name ?? req.sourceLocationId;
            const dst = state.inventory.locations.find((l) => l.id === req.destinationLocationId)?.name ?? req.destinationLocationId;
            const itemNames = req.items
              .map((li) => `${li.quantity}× ${sharedItems.find((i) => i.id === li.stockItemId)?.name ?? li.stockItemId}`)
              .join(", ");
            return (
              <div key={req.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
                <div>
                  <p className="font-semibold">
                    {itemNames} · {src} → {dst}
                  </p>
                  <p className="text-muted-foreground">
                    Status: <strong>{req.status}</strong> · Policy:{" "}
                    {req.isCrossLegalEntity
                      ? "Intercompany billing required (different legal owners)"
                      : "Internal transfer (₦0 customer revenue)"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {req.status === "requested" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onMutate(
                          (s) => advanceCrossOperationTransfer(s, { requisitionId: req.id, step: "approve" }),
                          "Approved stock transfer requisition.",
                        )
                      }
                    >
                      Approve
                    </Button>
                  )}
                  {req.status === "approved" && (
                    <Button
                      size="sm"
                      onClick={() =>
                        onMutate(
                          (s) => advanceCrossOperationTransfer(s, { requisitionId: req.id, step: "dispatch" }),
                          "Dispatched stock from source location.",
                        )
                      }
                    >
                      Dispatch
                    </Button>
                  )}
                  {req.status === "dispatched" && (
                    <Button
                      size="sm"
                      onClick={() =>
                        onMutate(
                          (s) => advanceCrossOperationTransfer(s, { requisitionId: req.id, step: "receive" }),
                          "Received stock at destination location.",
                        )
                      }
                    >
                      Confirm Receipt
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}