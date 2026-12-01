import { useState } from "react";
import { ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import {
  addAlternateBarcode,
  approvePurchaseOrder,
  createPurchaseOrder,
  createPurchaseRequisition,
  productTotalStock,
  proposePriceChange,
  type RetailState,
} from "@/lib/retail";

export function ProcurementWorkspace({
  state,
  onMutate,
}: {
  state: RetailState;
  onMutate: (fn: (s: RetailState) => RetailState, okMsg: string) => void;
}) {
  const [poSupplierId, setPoSupplierId] = useState(state.suppliers[0]?.id ?? "");
  const [poProductId, setPoProductId] = useState(state.products[0]?.id ?? "");
  const [poQty, setPoQty] = useState("10");
  const [poNote, setPoNote] = useState("Category replenishment order");

  const [priceProductId, setPriceProductId] = useState(state.products[0]?.id ?? "");
  const [proposedPrice, setProposedPrice] = useState("");
  const [proposedCost, setProposedCost] = useState("");
  const [priceReason, setPriceReason] = useState("Supplier wholesale update");

  const [barcodeProductId, setBarcodeProductId] = useState(state.products[0]?.id ?? "");
  const [altBarcode, setAltBarcode] = useState("");

  const firstSupId = state.suppliers[0]?.id ?? "";
  const firstProdId = state.products[0]?.id ?? "";
  const effPoSup = poSupplierId || firstSupId;
  const effPoProd = poProductId || firstProdId;
  const effPriceProd = priceProductId || firstProdId;
  const effBarcodeProd = barcodeProductId || firstProdId;
  const selectedProd = state.products.find((p) => p.id === effPoProd) ?? state.products[0];
  const reorderList = state.products.filter((p) => {
    const total = productTotalStock(state, p);
    const item = state.inventory.items.find((i) => i.id === p.stockItemId);
    return total <= (item?.reorderLevel ?? p.shelfMinQty * 2);
  });

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-xl border bg-card p-5">
          <div className="flex items-center gap-2">
            <ShoppingCart className="size-4 text-primary" />
            <h2 className="text-base font-semibold">Create Purchase Order</h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Orders are placed in supplier purchase units (cartons/crates) and converted to base
            selling units at receiving. A PO is not a supplier payment.
          </p>
          <form
            className="mt-4 space-y-2.5 text-xs"
            onSubmit={(e) => {
              e.preventDefault();
              onMutate(
                (s) =>
                  createPurchaseOrder(s, {
                    supplierId: effPoSup,
                    lines: [{ productId: effPoProd, orderedPurchaseQty: Number(poQty) }],
                    note: poNote,
                  }).state,
                "Created draft Purchase Order.",
              );
            }}
          >
            <select
              className="field text-xs"
              value={effPoSup}
              onChange={(e) => setPoSupplierId(e.target.value)}
            >
              {state.suppliers.map((sup) => (
                <option key={sup.id} value={sup.id}>
                  {sup.name} ({sup.paymentTerms} · {sup.leadTimeDays}d lead)
                </option>
              ))}
            </select>
            <select
              className="field text-xs"
              value={effPoProd}
              onChange={(e) => setPoProductId(e.target.value)}
            >
              {state.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (1 {p.purchaseUnit} = {p.packSize} {p.sellingUnit})
                </option>
              ))}
            </select>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="number"
                min={1}
                className="field text-xs"
                value={poQty}
                onChange={(e) => setPoQty(e.target.value)}
                placeholder="Order qty (purchase units)"
              />
              <input
                className="field text-xs"
                value={poNote}
                onChange={(e) => setPoNote(e.target.value)}
                placeholder="PO note"
              />
            </div>
            {selectedProd && (
              <p className="font-mono text-muted-foreground">
                {Number(poQty) || 0} {selectedProd.purchaseUnit} ={" "}
                <strong>{(Number(poQty) || 0) * selectedProd.packSize}</strong> {selectedProd.sellingUnit} · Est.{" "}
                {formatMoney(
                  (Number(poQty) || 0) * selectedProd.packSize * selectedProd.costPrice,
                  state.meta.currency,
                  { decimals: false },
                )}
              </p>
            )}
            <div className="flex gap-2">
              <Button type="submit" size="sm">
                Create Draft PO
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  onMutate(
                    (s) =>
                      createPurchaseRequisition(s, {
                        supplierId: effPoSup,
                        productId: effPoProd,
                        purchaseQty: Number(poQty),
                        note: poNote,
                      }).state,
                    "Submitted purchase requisition.",
                  )
                }
              >
                Submit Requisition
              </Button>
            </div>
          </form>
        </section>

        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-base font-semibold">Purchase Orders ({state.purchaseOrders.length})</h2>
          <div className="mt-3 space-y-2 text-xs">
            {state.purchaseOrders.map((po) => (
              <div key={po.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
                <div>
                  <p className="font-semibold">
                    {po.poNumber} · {po.supplierName}
                  </p>
                  <p className="text-muted-foreground">
                    {po.lines.map((l) => `${l.orderedPurchaseQty} ${l.purchaseUnit} ${l.productName}`).join(", ")} ·{" "}
                    <strong>{po.status}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold">
                    {formatMoney(po.totalEstimatedCost, state.meta.currency, { decimals: false })}
                  </span>
                  {po.status === "draft" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onMutate((s) => approvePurchaseOrder(s, { poId: po.id }), `Approved ${po.poNumber}.`)
                      }
                    >
                      Approve
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-sm font-semibold">Propose Price / Cost Change</h2>
          <form
            className="mt-3 space-y-2 text-xs"
            onSubmit={(e) => {
              e.preventDefault();
              onMutate(
                (s) =>
                  proposePriceChange(s, {
                    productId: effPriceProd,
                    proposedPrice: Number(proposedPrice),
                    ...(proposedCost ? { proposedCost: Number(proposedCost) } : {}),
                    reason: priceReason,
                  }).state,
                "Submitted price change proposal for Store Manager approval.",
              );
              setProposedPrice("");
              setProposedCost("");
            }}
          >
            <select
              className="field text-xs"
              value={effPriceProd}
              onChange={(e) => setPriceProductId(e.target.value)}
            >
              {state.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Now ₦{p.sellingPrice.toLocaleString("en-NG")})
                </option>
              ))}
            </select>
            <input
              type="number"
              required
              min={1}
              className="field text-xs"
              placeholder="Proposed selling price (₦)"
              value={proposedPrice}
              onChange={(e) => setProposedPrice(e.target.value)}
            />
            <input
              type="number"
              min={0}
              className="field text-xs"
              placeholder="New unit cost (optional)"
              value={proposedCost}
              onChange={(e) => setProposedCost(e.target.value)}
            />
            <input
              className="field text-xs"
              value={priceReason}
              onChange={(e) => setPriceReason(e.target.value)}
              placeholder="Reason"
            />
            <Button type="submit" size="sm" variant="outline">
              Submit for Approval
            </Button>
          </form>
        </section>

        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-sm font-semibold">Map Alternate Barcode</h2>
          <form
            className="mt-3 space-y-2 text-xs"
            onSubmit={(e) => {
              e.preventDefault();
              onMutate(
                (s) => addAlternateBarcode(s, { productId: effBarcodeProd, barcode: altBarcode }),
                `Mapped alternate barcode ${altBarcode}.`,
              );
              setAltBarcode("");
            }}
          >
            <select
              className="field text-xs"
              value={effBarcodeProd}
              onChange={(e) => setBarcodeProductId(e.target.value)}
            >
              {state.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.primaryBarcode})
                </option>
              ))}
            </select>
            <input
              required
              className="field font-mono text-xs"
              placeholder="Alternate barcode / pack EAN"
              value={altBarcode}
              onChange={(e) => setAltBarcode(e.target.value)}
            />
            <Button type="submit" size="sm" variant="outline">
              Add Alternate Barcode
            </Button>
          </form>
        </section>

        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-sm font-semibold">Reorder Alerts &amp; Supplier Scorecard</h2>
          <div className="mt-3 space-y-2 text-xs">
            {reorderList.length === 0 ? (
              <p className="text-muted-foreground">All SKUs currently above reorder threshold.</p>
            ) : (
              reorderList.slice(0, 4).map((p) => (
                <div key={p.id} className="flex justify-between rounded border px-2.5 py-1.5">
                  <span>{p.name}</span>
                  <span className="font-mono text-destructive">
                    On hand: {productTotalStock(state, p)}
                  </span>
                </div>
              ))
            )}
            <div className="border-t pt-2 space-y-1.5">
              {state.suppliers.map((sup) => (
                <div key={sup.id} className="flex justify-between text-muted-foreground">
                  <span className="font-medium text-foreground">{sup.name}</span>
                  <span>
                    {sup.onTimeRatePct}% on-time · {sup.qualityRatePct}% quality
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}