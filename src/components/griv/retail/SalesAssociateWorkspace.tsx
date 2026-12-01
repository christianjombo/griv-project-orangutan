import { useMemo, useState } from "react";
import { AlertTriangle, Search, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import {
  findStockLocationId,
  makeId,
  productStockAt,
  reportFloorIssue,
  suspendOrAssistBasket,
  type BasketLine,
  type RetailState,
} from "@/lib/retail";

export function SalesAssociateWorkspace({
  state,
  onMutate,
}: {
  state: RetailState;
  onMutate: (fn: (s: RetailState) => RetailState, okMsg: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [assistedLines, setAssistedLines] = useState<BasketLine[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [issueProductId, setIssueProductId] = useState(state.products[0]?.id ?? "");
  const [issueKind, setIssueKind] = useState<"out_of_stock" | "price_discrepancy">("price_discrepancy");
  const [shelfPrice, setShelfPrice] = useState("");
  const [issueNote, setIssueNote] = useState("");

  const floorLoc = findStockLocationId(state, "sales_floor");
  const backLoc = findStockLocationId(state, "central_stockroom");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.products.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.primaryBarcode.toLowerCase().includes(q) ||
        p.aisleLocation.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q),
    );
  }, [state.products, query]);

  const addToAssisted = (productId: string) => {
    const prod = state.products.find((p) => p.id === productId);
    if (!prod) return;
    setAssistedLines((prev) => {
      const ex = prev.find((l) => l.productId === prod.id);
      if (ex) {
        const q = ex.quantity + 1;
        return prev.map((l) =>
          l.productId === prod.id ? { ...l, quantity: q, lineTotal: q * l.effectiveUnitPrice } : l,
        );
      }
      return [
        ...prev,
        {
          lineId: makeId("abl"),
          productId: prod.id,
          sku: prod.sku,
          name: prod.name,
          barcodeScanned: prod.primaryBarcode,
          quantity: 1,
          unitLabel: prod.sellingUnit,
          originalUnitPrice: prod.sellingPrice,
          effectiveUnitPrice: prod.sellingPrice,
          lineDiscount: 0,
          taxRatePct: prod.taxRatePct,
          lineTotal: prod.sellingPrice,
        },
      ];
    });
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
      <section className="rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Floor Product &amp; Stock Lookup</h2>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <input
              className="field pl-9 text-sm"
              placeholder="Search name, barcode, aisle…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b text-muted-foreground">
              <tr>
                <th className="py-2 pr-3">Product &amp; Aisle</th>
                <th className="py-2 pr-3">Price</th>
                <th className="py-2 pr-3">Floor</th>
                <th className="py-2 pr-3">Stockroom</th>
                <th className="py-2 text-right">Assist</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((p) => {
                const floorQty = productStockAt(state, p, floorLoc);
                const backQty = productStockAt(state, p, backLoc);
                return (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium">{p.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {p.aisleLocation} · {p.primaryBarcode}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-semibold">
                      {formatMoney(p.sellingPrice, state.meta.currency, { decimals: false })}
                    </td>
                    <td className={`py-2.5 pr-3 font-mono ${floorQty < p.shelfMinQty ? "text-destructive font-semibold" : ""}`}>
                      {floorQty}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-muted-foreground">{backQty}</td>
                    <td className="py-2.5 text-right">
                      <Button size="sm" variant="outline" onClick={() => addToAssisted(p.id)}>
                        Add to basket
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="space-y-6">
        <section className="rounded-xl border bg-card p-5">
          <div className="flex items-center gap-2">
            <ShoppingBag className="size-4 text-primary" />
            <h2 className="text-base font-semibold">Assisted Basket Handoff</h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Build a basket for a customer and send it to the Cashier queue. Sales associates cannot
            collect payment directly.
          </p>
          <div className="mt-3 space-y-2 text-xs">
            {assistedLines.length === 0 ? (
              <p className="py-3 text-muted-foreground">Add products from lookup to start an assisted basket.</p>
            ) : (
              assistedLines.map((l) => (
                <div key={l.lineId} className="flex items-center justify-between rounded border px-3 py-2">
                  <span>{l.quantity}× {l.name}</span>
                  <span className="font-mono font-semibold">
                    {formatMoney(l.lineTotal, state.meta.currency, { decimals: false })}
                  </span>
                </div>
              ))
            )}
            <input
              className="field text-xs"
              placeholder="Customer name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
            />
            <Button
              size="sm"
              disabled={assistedLines.length === 0}
              onClick={() => {
                onMutate(
                  (s) =>
                    suspendOrAssistBasket(s, {
                      label: "Sales Floor Assisted Basket",
                      customerName: customerName || "Assisted Customer",
                      source: "sales_associate_assisted",
                      lines: assistedLines,
                    }).state,
                  "Handed off assisted basket to Cashier workspace.",
                );
                setAssistedLines([]);
                setCustomerName("");
              }}
            >
              Send Basket to Cashier
            </Button>
          </div>
        </section>

        <section className="rounded-xl border bg-card p-5">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 text-amber-600" />
            <h2 className="text-base font-semibold">Report Out-of-Stock or Price Mismatch</h2>
          </div>
          <form
            className="mt-3 space-y-2.5 text-xs"
            onSubmit={(e) => {
              e.preventDefault();
              onMutate(
                (s) =>
                  reportFloorIssue(s, {
                    kind: issueKind,
                    productId: issueProductId || s.products[0]?.id || "",
                    ...(issueKind === "price_discrepancy" && shelfPrice
                      ? { shelfPriceFound: Number(shelfPrice) }
                      : {}),
                    note: issueNote,
                  }),
                "Reported floor issue to Supervisor & Replenishment.",
              );
              setIssueNote("");
              setShelfPrice("");
            }}
          >
            <select
              className="field text-xs"
              value={issueKind}
              onChange={(e) => setIssueKind(e.target.value as "out_of_stock" | "price_discrepancy")}
            >
              <option value="price_discrepancy">Price discrepancy (shelf tag vs POS)</option>
              <option value="out_of_stock">Out-of-stock shelf alert</option>
            </select>
            <select
              className="field text-xs"
              value={issueProductId}
              onChange={(e) => setIssueProductId(e.target.value)}
            >
              {state.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatMoney(p.sellingPrice, state.meta.currency, { decimals: false })})
                </option>
              ))}
            </select>
            {issueKind === "price_discrepancy" && (
              <input
                type="number"
                min={1}
                className="field text-xs"
                placeholder="Shelf tag price found (₦)"
                value={shelfPrice}
                onChange={(e) => setShelfPrice(e.target.value)}
              />
            )}
            <input
              required
              className="field text-xs"
              placeholder="Details (e.g. shelf empty, wrong tag in Aisle 04)…"
              value={issueNote}
              onChange={(e) => setIssueNote(e.target.value)}
            />
            <Button type="submit" size="sm" variant="outline">
              Submit Floor Report
            </Button>
          </form>
        </section>
      </div>
    </div>
  );
}