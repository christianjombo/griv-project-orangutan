import { useState } from "react";
import { CheckCircle2, GlassWater, Wine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import {
  createDirectBarSale,
  formatStockQuantity,
  markOrderItemUnavailable,
  progressTicket,
  recordWaste,
  type PaymentMethod,
  type ServeState,
} from "@/lib/serve";

export function BarWorkspace({
  state,
  onMutate,
}: {
  state: ServeState;
  onMutate: (fn: (s: ServeState) => ServeState, okMsg: string) => void;
}) {
  const [guestName, setGuestName] = useState("Bar Walk-in");
  const [settlement, setSettlement] = useState<"open_tab" | PaymentMethod>("cash");
  const [wasteItemId, setWasteItemId] = useState(state.stockItems[0]?.id ?? "");
  const [wasteQty, setWasteQty] = useState("45");
  const [wasteReason, setWasteReason] = useState("Spillage behind bar");

  const barTickets = state.tickets.filter(
    (t) =>
      (t.stationKind === "bar" || t.stationKind === "pass") &&
      t.status !== "handed_over" &&
      t.status !== "cancelled",
  );
  const barMenu = state.menu.filter(
    (m) => m.category === "drink" || m.category === "spirit_pour" || m.category === "bottle" || m.category === "cocktail",
  );
  const barStore = state.stockLocations.find((l) => l.kind === "bar_store") ?? state.stockLocations[0];
  const spiritStock = state.stockItems.filter((s) => s.unit === "ml" || s.defaultLocationId === barStore?.id);

  const sellDirect = (menuItemId: string, itemName: string) => {
    const key = `bar_dir_${menuItemId}_${Date.now()}`;
    onMutate(
      (s) =>
        createDirectBarSale(s, {
          idempotencyKey: key,
          guestName,
          menuItemId,
          quantity: 1,
          settlement,
        }).state,
      `Served ${itemName} (${settlement === "open_tab" ? "added to open bar tab" : settlement})`,
    );
  };

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <section className="rounded-xl border bg-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Incoming bar tickets ({barTickets.length})</h2>
          <span className="text-xs text-muted-foreground">Waiter-submitted drinks & VIP bottles</span>
        </div>
        {barTickets.length === 0 ? (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            No active bar tickets right now.
          </p>
        ) : (
          <div className="space-y-3">
            {barTickets.map((tkt) => {
              const items = tkt.orderItemIds
                .map((id) => state.orderItems.find((i) => i.id === id))
                .filter(Boolean);
              return (
                <div key={tkt.id} className="rounded-lg border bg-cream/40 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">
                        {tkt.tableLabel} · {tkt.guestName}
                      </p>
                      <p className="text-xs text-muted-foreground">{tkt.stationName}</p>
                    </div>
                    <span className="rounded bg-highlight px-2 py-0.5 text-xs font-medium uppercase">
                      {tkt.status}
                    </span>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {items.map((oi) => (
                      <div key={oi!.id} className="flex items-center justify-between gap-2">
                        <span>
                          <strong>
                            {oi!.quantity}x {oi!.name}
                          </strong>
                          {oi!.modifiers.length > 0 ? ` (${oi!.modifiers.join(", ")})` : ""}
                        </span>
                        {oi!.status === "queued" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              onMutate(
                                (s) =>
                                  markOrderItemUnavailable(s, {
                                    orderItemId: oi!.id,
                                    reason: "Out of stock at bar",
                                    alsoDisableMenu: true,
                                  }),
                                `Marked ${oi!.name} unavailable and removed from tab`,
                              )
                            }
                          >
                            Mark out
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {tkt.status === "new" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          onMutate(
                            (s) => progressTicket(s, { ticketId: tkt.id, nextStatus: "preparing" }),
                            `Started preparing ${tkt.tableLabel} drinks`,
                          )
                        }
                      >
                        Start pour
                      </Button>
                    )}
                    {tkt.status !== "ready" && (
                      <Button
                        size="sm"
                        onClick={() =>
                          onMutate(
                            (s) => progressTicket(s, { ticketId: tkt.id, nextStatus: "ready" }),
                            `Marked ${tkt.tableLabel} drinks ready for pickup`,
                          )
                        }
                      >
                        Mark ready
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        onMutate(
                          (s) => progressTicket(s, { ticketId: tkt.id, nextStatus: "handed_over" }),
                          `Handed over ${tkt.tableLabel} drinks (stock deducted once)`,
                        )
                      }
                    >
                      <CheckCircle2 className="size-3.5" />
                      Hand over
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="space-y-6">
        <section className="rounded-xl border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Direct counter sale & portion pours</h2>
            <Wine className="size-4 text-primary" />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              className="field"
              placeholder="Guest name"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
            />
            <select
              className="field"
              value={settlement}
              onChange={(e) => setSettlement(e.target.value as "open_tab" | PaymentMethod)}
            >
              <option value="cash">Cash (recorded)</option>
              <option value="card_simulated">Card (simulated)</option>
              <option value="transfer_simulated">Transfer (simulated)</option>
              <option value="open_tab">Open bar tab</option>
            </select>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {barMenu.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={!item.available}
                onClick={() => sellDirect(item.id, item.name)}
                className="flex items-center justify-between rounded-lg border bg-cream/30 p-3 text-left transition-colors hover:border-primary hover:bg-cream disabled:opacity-45"
              >
                <div>
                  <p className="text-sm font-semibold">{item.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.portionMl ? `${item.portionMl} ml pour` : item.category}
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold">
                  {formatMoney(item.price, state.meta.currency, { decimals: false })}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-xl border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Bar stock & spillage log</h2>
            <GlassWater className="size-4 text-muted-foreground" />
          </div>
          <div className="divide-y text-xs">
            {spiritStock.map((s) => (
              <div key={s.id} className="flex items-center justify-between py-2">
                <span className="font-medium">{s.name}</span>
                <span className="font-mono">
                  {barStore ? formatStockQuantity(s.balances[barStore.id] ?? 0, s.unit, s.bottleSizeMl) : "0"}
                </span>
              </div>
            ))}
          </div>
          {barStore && spiritStock.length > 0 && (
            <form
              className="grid gap-2 border-t pt-3 sm:grid-cols-4"
              onSubmit={(e) => {
                e.preventDefault();
                const id = wasteItemId || spiritStock[0]!.id;
                onMutate(
                  (s) =>
                    recordWaste(s, {
                      stockLocationId: barStore.id,
                      stockItemId: id,
                      quantity: Number(wasteQty),
                      reason: wasteReason,
                    }),
                  "Recorded bar spillage / waste separately from sales",
                );
              }}
            >
              <select
                className="field sm:col-span-2"
                value={wasteItemId || spiritStock[0]!.id}
                onChange={(e) => setWasteItemId(e.target.value)}
              >
                {spiritStock.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.unit})
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                className="field"
                value={wasteQty}
                onChange={(e) => setWasteQty(e.target.value)}
              />
              <Button type="submit" size="sm" variant="outline">
                Log waste
              </Button>
              <input
                className="field sm:col-span-4"
                value={wasteReason}
                onChange={(e) => setWasteReason(e.target.value)}
                placeholder="Reason (spillage, breakage)"
              />
            </form>
          )}
        </section>
      </div>
    </div>
  );
}