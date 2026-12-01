import { useState } from "react";
import { RotateCcw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  addRetailProduct,
  type RetailScenarioId,
  type RetailState,
} from "@/lib/retail";

export function RetailSetupWorkspace({
  state,
  onMutate,
  onLoadScenario,
  onReset,
}: {
  state: RetailState;
  onMutate: (fn: (s: RetailState) => RetailState, okMsg: string) => void;
  onLoadScenario: (scenario: RetailScenarioId) => void;
  onReset: () => void;
}) {
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [barcode, setBarcode] = useState("");
  const [category, setCategory] = useState("Groceries");
  const [cost, setCost] = useState("1000");
  const [price, setPrice] = useState("1500");
  const [packSize, setPackSize] = useState("12");

  const hardwareRows = [
    { label: "Keyboard-wedge USB/Bluetooth Barcode Scanner", status: "Active (focus scan box + Enter)", tone: "text-credit" },
    { label: "Camera Barcode Scanner", status: "Not connected", tone: "text-muted-foreground" },
    { label: "Thermal Receipt Printer", status: "Not connected (on-screen printable receipt)", tone: "text-muted-foreground" },
    { label: "Cash Drawer Kick", status: "Not connected", tone: "text-muted-foreground" },
    { label: "Weighing Scale Bridge", status: "Not connected (manual decimal kg entry)", tone: "text-muted-foreground" },
    { label: "Card / Transfer POS Terminal", status: "Simulated only", tone: "text-amber-700" },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-xl border bg-cream/60 p-5">
        <h2 className="text-base font-semibold">Sample retail store presets</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Load any of the three reference scenarios into this operation. Eni Stores Supermarket
          shares stock balances directly with Eni Bar &amp; Lounge (Griv Serve).
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => onLoadScenario("eni-supermarket")}>
            <Sparkles className="size-3.5" />
            Eni Stores Supermarket
          </Button>
          <Button size="sm" variant="outline" onClick={() => onLoadScenario("small-shop")}>
            Small Convenience Store (50 SKUs)
          </Button>
          <Button size="sm" variant="outline" onClick={() => onLoadScenario("multi-branch")}>
            Multi-Branch Retailer (2 Locations)
          </Button>
          <Button size="sm" variant="ghost" onClick={onReset}>
            <RotateCcw className="size-3.5" />
            Clear local Retail state
          </Button>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-base font-semibold">Hardware &amp; integration boundaries</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Honest device status — Griv never pretends disconnected peripherals are live.
          </p>
          <div className="mt-4 divide-y text-sm">
            {hardwareRows.map((h) => (
              <div key={h.label} className="flex items-center justify-between gap-3 py-2.5">
                <span>{h.label}</span>
                <span className={`text-xs font-medium ${h.tone}`}>{h.status}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-base font-semibold">Registers &amp; shared stock locations</h2>
          <div className="mt-3 space-y-3 text-xs">
            <div>
              <p className="font-semibold text-muted-foreground uppercase">Registers</p>
              <div className="mt-1.5 space-y-1">
                {state.registers.map((r) => (
                  <div key={r.id} className="flex justify-between rounded border px-3 py-2">
                    <span className="font-medium">{r.name}</span>
                    <span className="text-muted-foreground">
                      {r.locationName} · {r.activeShiftId ? "Shift open" : "Closed"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="font-semibold text-muted-foreground uppercase">Shared stock locations</p>
              <div className="mt-1.5 space-y-1">
                {state.inventory.locations.map((l) => (
                  <div key={l.id} className="flex justify-between rounded border px-3 py-2">
                    <span className="font-medium">{l.name}</span>
                    <span className="text-muted-foreground">
                      {l.ownerEntity} · {l.product}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="rounded-xl border bg-card p-5">
        <h2 className="text-base font-semibold">Quick add catalog product</h2>
        <form
          className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            onMutate(
              (s) =>
                addRetailProduct(s, {
                  sku,
                  name,
                  category,
                  primaryBarcode: barcode,
                  costPrice: Number(cost),
                  sellingPrice: Number(price),
                  packSize: Number(packSize),
                  supplierId: s.suppliers[0]?.id ?? "sup_default",
                }),
              `Added ${name} to retail catalog.`,
            );
            setName("");
            setSku("");
            setBarcode("");
          }}
        >
          <input
            required
            className="field"
            placeholder="Product name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            required
            className="field"
            placeholder="Primary barcode"
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
          />
          <input
            className="field"
            placeholder="SKU (optional)"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
          />
          <input
            className="field"
            placeholder="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
          <input
            type="number"
            min={0}
            className="field"
            placeholder="Unit cost (₦)"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
          <input
            type="number"
            min={1}
            className="field"
            placeholder="Selling price (₦)"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
          <input
            type="number"
            min={1}
            className="field"
            placeholder="Pack size (units/carton)"
            value={packSize}
            onChange={(e) => setPackSize(e.target.value)}
          />
          <Button type="submit">Add product</Button>
        </form>
      </section>
    </div>
  );
}