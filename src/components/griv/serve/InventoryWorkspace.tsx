import { useState } from "react";
import { ArrowRightLeft, ClipboardList, PackagePlus, ShoppingCart, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import {
  createProcurementRequest,
  createStockTransfer,
  formatStockQuantity,
  receiveStock,
  recordStockCount,
  recordWaste,
  type ServeState,
} from "@/lib/serve";

export function InventoryWorkspace({
  state,
  onMutate,
}: {
  state: ServeState;
  onMutate: (fn: (s: ServeState) => ServeState, okMsg: string) => void;
}) {
  const firstItem = state.stockItems[0]?.id ?? "";
  const firstLoc = state.stockLocations[0]?.id ?? "";
  const secondLoc = state.stockLocations[1]?.id ?? firstLoc;

  const [trfItemId, setTrfItemId] = useState(firstItem);
  const [trfSrc, setTrfSrc] = useState(firstLoc);
  const [trfDst, setTrfDst] = useState(secondLoc);
  const [trfQty, setTrfQty] = useState("4500");
  const [rcpItemId, setRcpItemId] = useState(firstItem);
  const [rcpLocId, setRcpLocId] = useState(firstLoc);
  const [rcpRef, setRcpRef] = useState("PO-2026-104");
  const [rcpQty, setRcpQty] = useState("24");
  const [wasteItemId, setWasteItemId] = useState(firstItem);
  const [wasteLocId, setWasteLocId] = useState(secondLoc);
  const [wasteQty, setWasteQty] = useState("2");
  const [wasteReason, setWasteReason] = useState("Broken bottle during stock move");
  const [countItemId, setCountItemId] = useState(firstItem);
  const [countLocId, setCountLocId] = useState(secondLoc);
  const [countedQty, setCountedQty] = useState("20");
  const [procSupplier, setProcSupplier] = useState("Akwa Beverage Distributors");

  const resolvedTrfItem = trfItemId || firstItem;
  const resolvedSrc = trfSrc || firstLoc;
  const resolvedDst = trfDst || secondLoc;

  return (
    <div className="space-y-6">
      <section className="rounded-xl border bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Stock balances by location</h2>
            <p className="text-xs text-muted-foreground">
              Internal transfers move stock between locations with zero customer revenue.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b text-muted-foreground">
                <th className="py-2 pr-4 font-medium">SKU / Item</th>
                {state.stockLocations.map((loc) => (
                  <th key={loc.id} className="py-2 pr-4 font-medium">
                    {loc.name}
                  </th>
                ))}
                <th className="py-2 font-medium">Unit cost</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {state.stockItems.map((item) => {
                const total = Object.values(item.balances).reduce((a, b) => a + b, 0);
                const low = total <= item.reorderLevel;
                return (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-4">
                      <p className="font-semibold">
                        {item.name}{" "}
                        {low && (
                          <span className="ml-1 rounded bg-warning/20 px-1.5 py-0.5 text-[10px] text-warning-foreground">
                            Low
                          </span>
                        )}
                      </p>
                      <p className="font-mono text-[11px] text-muted-foreground">{item.sku}</p>
                    </td>
                    {state.stockLocations.map((loc) => (
                      <td key={loc.id} className="py-2.5 pr-4 font-mono">
                        {formatStockQuantity(item.balances[loc.id] ?? 0, item.unit, item.bottleSizeMl)}
                      </td>
                    ))}
                    <td className="py-2.5 font-mono">
                      {formatMoney(item.unitCost, state.meta.currency, { decimals: false })}/{item.unit}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border bg-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Inter-location transfer (non-revenue)</h2>
            <ArrowRightLeft className="size-4 text-primary" />
          </div>
          <form
            className="grid gap-2 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              onMutate(
                (s) =>
                  createStockTransfer(s, {
                    sourceLocationId: resolvedSrc,
                    destinationLocationId: resolvedDst,
                    stockItemId: resolvedTrfItem,
                    quantity: Number(trfQty),
                    autoComplete: true,
                  }).state,
                "Completed internal stock transfer (zero customer revenue recorded)",
              );
            }}
          >
            <select className="field text-xs sm:col-span-2" value={resolvedTrfItem} onChange={(e) => setTrfItemId(e.target.value)}>
              {state.stockItems.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.unit})
                </option>
              ))}
            </select>
            <select className="field text-xs" value={resolvedSrc} onChange={(e) => setTrfSrc(e.target.value)}>
              {state.stockLocations.map((l) => (
                <option key={l.id} value={l.id}>
                  From: {l.name}
                </option>
              ))}
            </select>
            <select className="field text-xs" value={resolvedDst} onChange={(e) => setTrfDst(e.target.value)}>
              {state.stockLocations.map((l) => (
                <option key={l.id} value={l.id}>
                  To: {l.name}
                </option>
              ))}
            </select>
            <input type="number" min={1} className="field text-xs" value={trfQty} onChange={(e) => setTrfQty(e.target.value)} />
            <Button type="submit" size="sm" disabled={state.stockItems.length === 0}>
              Transfer stock
            </Button>
          </form>
        </section>

        <section className="rounded-xl border bg-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Goods receipt (does not pay supplier invoice)</h2>
            <PackagePlus className="size-4 text-primary" />
          </div>
          <form
            className="grid gap-2 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              const q = Number(rcpQty);
              onMutate(
                (s) =>
                  receiveStock(s, {
                    supplierReference: rcpRef,
                    stockLocationId: rcpLocId || firstLoc,
                    stockItemId: rcpItemId || firstItem,
                    expectedQty: q,
                    deliveredQty: q,
                    acceptedQty: q,
                    rejectedQty: 0,
                  }),
                `Received ${q} into stock (supplier invoice remains separate)`,
              );
            }}
          >
            <select className="field text-xs" value={rcpItemId || firstItem} onChange={(e) => setRcpItemId(e.target.value)}>
              {state.stockItems.map((i) => (
                <option key={i.id} value={i.id}>{i.name}</option>
              ))}
            </select>
            <select className="field text-xs" value={rcpLocId || firstLoc} onChange={(e) => setRcpLocId(e.target.value)}>
              {state.stockLocations.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
            <input className="field text-xs" value={rcpRef} onChange={(e) => setRcpRef(e.target.value)} placeholder="Supplier / PO ref" />
            <input type="number" min={1} className="field text-xs" value={rcpQty} onChange={(e) => setRcpQty(e.target.value)} />
            <Button type="submit" size="sm" className="w-fit" disabled={state.stockItems.length === 0}>
              Record receipt
            </Button>
          </form>
        </section>

        <section className="rounded-xl border bg-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Waste & breakage (separate from sales)</h2>
            <Trash2 className="size-4 text-destructive" />
          </div>
          <form
            className="grid gap-2 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              onMutate(
                (s) =>
                  recordWaste(s, {
                    stockLocationId: wasteLocId || secondLoc,
                    stockItemId: wasteItemId || firstItem,
                    quantity: Number(wasteQty),
                    reason: wasteReason,
                  }),
                "Recorded wastage movement with cost impact",
              );
            }}
          >
            <select className="field text-xs" value={wasteItemId || firstItem} onChange={(e) => setWasteItemId(e.target.value)}>
              {state.stockItems.map((i) => (
                <option key={i.id} value={i.id}>{i.name}</option>
              ))}
            </select>
            <select className="field text-xs" value={wasteLocId || secondLoc} onChange={(e) => setWasteLocId(e.target.value)}>
              {state.stockLocations.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
            <input type="number" min={1} className="field text-xs" value={wasteQty} onChange={(e) => setWasteQty(e.target.value)} />
            <input className="field text-xs" value={wasteReason} onChange={(e) => setWasteReason(e.target.value)} />
            <Button type="submit" size="sm" variant="outline" className="w-fit" disabled={state.stockItems.length === 0}>
              Log waste
            </Button>
          </form>
        </section>

        <section className="rounded-xl border bg-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Stock count & procurement requisition</h2>
            <ClipboardList className="size-4 text-primary" />
          </div>
          <form
            className="grid gap-2 sm:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              onMutate(
                (s) =>
                  recordStockCount(s, {
                    stockLocationId: countLocId || secondLoc,
                    stockItemId: countItemId || firstItem,
                    countedQty: Number(countedQty),
                    reason: "Physical count reconciliation",
                  }),
                "Posted stock count and recorded variance",
              );
            }}
          >
            <select className="field text-xs" value={countItemId || firstItem} onChange={(e) => setCountItemId(e.target.value)}>
              {state.stockItems.map((i) => (
                <option key={i.id} value={i.id}>{i.name}</option>
              ))}
            </select>
            <input type="number" min={0} className="field text-xs" value={countedQty} onChange={(e) => setCountedQty(e.target.value)} />
            <Button type="submit" size="sm" variant="outline" disabled={state.stockItems.length === 0}>
              Post count
            </Button>
          </form>
          <div className="flex flex-wrap gap-2 border-t pt-3">
            <input className="field flex-1 text-xs" value={procSupplier} onChange={(e) => setProcSupplier(e.target.value)} />
            <Button
              size="sm"
              disabled={state.stockItems.length === 0}
              onClick={() =>
                onMutate(
                  (s) =>
                    createProcurementRequest(s, {
                      stockLocationId: firstLoc,
                      supplierName: procSupplier,
                      stockItemId: countItemId || firstItem,
                      quantity: 24,
                      note: "Replenishment requested by Inventory Manager",
                    }),
                  "Submitted replenishment requisition (requires GM/Finance approval for payment)",
                )
              }
            >
              <ShoppingCart className="size-3.5" />
              Request reorder
            </Button>
          </div>
        </section>
      </div>

      <section className="rounded-xl border bg-card p-5 space-y-3">
        <h2 className="text-sm font-semibold">Recent stock movements ({state.stockMovements.length})</h2>
        <div className="divide-y text-xs">
          {state.stockMovements.slice(0, 12).map((m) => {
            const item = state.stockItems.find((s) => s.id === m.stockItemId);
            const loc = state.stockLocations.find((l) => l.id === m.stockLocationId);
            return (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] uppercase">
                    {m.kind}
                  </span>{" "}
                  <span className="font-medium">{item?.name}</span>{" "}
                  <span className="text-muted-foreground">· {loc?.name} · {m.reason}</span>
                </div>
                <span className="font-mono font-semibold">
                  {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta} {item?.unit}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}