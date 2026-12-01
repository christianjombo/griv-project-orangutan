import { useState } from "react";
import { ArrowRight, Tag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import {
  findStockLocationId,
  markShelfLabelPrinted,
  productStockAt,
  queueShelfLabel,
  recordRetailStockCount,
  recordRetailWaste,
  replenishShelf,
  reportFloorIssue,
  type RetailState,
} from "@/lib/retail";

export function ReplenishmentWorkspace({
  state,
  onMutate,
}: {
  state: RetailState;
  onMutate: (fn: (s: RetailState) => RetailState, okMsg: string) => void;
}) {
  const floorLoc = findStockLocationId(state, "sales_floor");
  const backLoc = findStockLocationId(state, "central_stockroom");

  const [moveProductId, setMoveProductId] = useState(state.products[0]?.id ?? "");
  const [moveQty, setMoveQty] = useState("24");
  const [wasteProductId, setWasteProductId] = useState(state.products[0]?.id ?? "");
  const [wasteQty, setWasteQty] = useState("2");
  const [wasteReason, setWasteReason] = useState("");
  const [countProductId, setCountProductId] = useState(state.products[0]?.id ?? "");
  const [countedQty, setCountedQty] = useState("");
  const [labelProductId, setLabelProductId] = useState(state.products[0]?.id ?? "");
  const firstProdId = state.products[0]?.id ?? "";
  const effMoveProd = moveProductId || firstProdId;
  const effWasteProd = wasteProductId || firstProdId;
  const effCountProd = countProductId || firstProdId;
  const effLabelProd = labelProductId || firstProdId;

  const restockQueue = state.products
    .map((p) => {
      const floorQty = productStockAt(state, p, floorLoc);
      const backQty = productStockAt(state, p, backLoc);
      const needed = Math.max(0, p.shelfMaxQty - floorQty);
      return { p, floorQty, backQty, needed, low: floorQty < p.shelfMinQty };
    })
    .sort((a, b) => Number(b.low) - Number(a.low) || a.floorQty - b.floorQty);

  return (
    <div className="space-y-6">
      <section className="rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Shelf Restock Queue (Backroom → Sales Floor)</h2>
            <p className="text-xs text-muted-foreground">
              Replenishment changes physical stock location only — total owned inventory is unchanged
              and zero customer revenue is created.
            </p>
          </div>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b text-muted-foreground">
              <tr>
                <th className="py-2 pr-3">Product &amp; Aisle</th>
                <th className="py-2 pr-3">Floor / Min</th>
                <th className="py-2 pr-3">Stockroom</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {restockQueue.slice(0, 10).map(({ p, floorQty, backQty, needed, low }) => {
                const moveAmt = Math.min(backQty, Math.max(1, needed));
                return (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium">{p.name}</p>
                      <p className="text-[11px] text-muted-foreground">{p.aisleLocation}</p>
                    </td>
                    <td className={`py-2.5 pr-3 font-mono ${low ? "font-semibold text-destructive" : ""}`}>
                      {floorQty} / {p.shelfMinQty}
                    </td>
                    <td className="py-2.5 pr-3 font-mono">{backQty}</td>
                    <td className="py-2.5 text-right">
                      <Button
                        size="sm"
                        variant={low ? "default" : "outline"}
                        disabled={backQty <= 0}
                        onClick={() =>
                          onMutate(
                            (s) =>
                              replenishShelf(s, {
                                productId: p.id,
                                quantity: moveAmt,
                                sourceLocationId: backLoc,
                                destinationLocationId: floorLoc,
                              }),
                            `Moved ${moveAmt} ${p.sellingUnit} of ${p.name} to Sales Floor.`,
                          )
                        }
                      >
                        Restock {moveAmt}
                        <ArrowRight className="size-3.5" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-sm font-semibold">Custom Backroom → Floor Move</h2>
          <form
            className="mt-3 space-y-2.5 text-xs"
            onSubmit={(e) => {
              e.preventDefault();
              onMutate(
                (s) =>
                  replenishShelf(s, {
                    productId: effMoveProd,
                    quantity: Number(moveQty),
                    sourceLocationId: backLoc,
                    destinationLocationId: floorLoc,
                  }),
                "Completed internal shelf replenishment move.",
              );
            }}
          >
            <select
              className="field text-xs"
              value={effMoveProd}
              onChange={(e) => setMoveProductId(e.target.value)}
            >
              {state.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              className="field text-xs"
              value={moveQty}
              onChange={(e) => setMoveQty(e.target.value)}
              placeholder="Base units to move"
            />
            <Button type="submit" size="sm">
              Move to Sales Floor
            </Button>
          </form>
        </section>

        <section className="rounded-xl border bg-card p-5">
          <div className="flex items-center gap-2">
            <Trash2 className="size-4 text-destructive" />
            <h2 className="text-sm font-semibold">Record Expiry / Damage Wastage</h2>
          </div>
          <form
            className="mt-3 space-y-2.5 text-xs"
            onSubmit={(e) => {
              e.preventDefault();
              onMutate(
                (s) =>
                  recordRetailWaste(s, {
                    productId: effWasteProd,
                    stockLocationId: floorLoc,
                    quantity: Number(wasteQty),
                    reason: wasteReason,
                  }),
                "Recorded expiry/damage wastage separately from sales.",
              );
              setWasteReason("");
            }}
          >
            <select
              className="field text-xs"
              value={effWasteProd}
              onChange={(e) => setWasteProductId(e.target.value)}
            >
              {state.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              className="field text-xs"
              value={wasteQty}
              onChange={(e) => setWasteQty(e.target.value)}
              placeholder="Damaged/expired qty"
            />
            <input
              required
              className="field text-xs"
              placeholder="Reason (e.g. expired batch, broken seal)"
              value={wasteReason}
              onChange={(e) => setWasteReason(e.target.value)}
            />
            <Button type="submit" size="sm" variant="outline">
              Log Wastage
            </Button>
          </form>
        </section>

        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-sm font-semibold">Shelf Count &amp; Discrepancy</h2>
          <form
            className="mt-3 space-y-2.5 text-xs"
            onSubmit={(e) => {
              e.preventDefault();
              const qty = Number(countedQty);
              onMutate((s) => {
                let next = recordRetailStockCount(s, {
                  productId: effCountProd,
                  stockLocationId: floorLoc,
                  countedQty: qty,
                  reason: "Shelf spot count",
                });
                next = reportFloorIssue(next, {
                  kind: "shelf_discrepancy",
                  productId: effCountProd,
                  countedShelfQty: qty,
                  note: `Shelf count recorded at ${qty} units`,
                });
                return next;
              }, "Recorded shelf count & discrepancy.");
              setCountedQty("");
            }}
          >
            <select
              className="field text-xs"
              value={effCountProd}
              onChange={(e) => setCountProductId(e.target.value)}
            >
              {state.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              required
              min={0}
              className="field text-xs"
              placeholder="Physical shelf count"
              value={countedQty}
              onChange={(e) => setCountedQty(e.target.value)}
            />
            <Button type="submit" size="sm" variant="outline">
              Submit Count
            </Button>
          </form>
        </section>
      </div>

      <section className="rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Tag className="size-4 text-primary" />
            <h2 className="text-base font-semibold">Shelf Label Reprint Queue ({state.labelTasks.filter((t) => t.status === "queued").length})</h2>
          </div>
          <div className="flex gap-2">
            <select
              className="field text-xs"
              value={effLabelProd}
              onChange={(e) => setLabelProductId(e.target.value)}
            >
              {state.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                onMutate(
                  (s) => queueShelfLabel(s, { productId: effLabelProd, reason: "Missing/faded tag" }),
                  "Queued shelf label reprint.",
                )
              }
            >
              Queue Label
            </Button>
          </div>
        </div>
        <div className="mt-3 space-y-2 text-xs">
          {state.labelTasks.length === 0 ? (
            <p className="text-muted-foreground">No shelf labels queued yet.</p>
          ) : (
            state.labelTasks.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded border px-3 py-2">
                <div>
                  <p className="font-semibold">
                    {t.productName} · {formatMoney(t.priceSnapshot, state.meta.currency, { decimals: false })}
                  </p>
                  <p className="text-muted-foreground">
                    Barcode {t.barcode} · {t.reason}
                  </p>
                </div>
                {t.status === "queued" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onMutate((s) => markShelfLabelPrinted(s, { labelTaskId: t.id }), "Marked label printed.")
                    }
                  >
                    Mark Printed
                  </Button>
                ) : (
                  <span className="font-medium text-credit">Printed</span>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}