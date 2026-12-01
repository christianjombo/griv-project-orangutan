import { CheckCircle2, Flame, Slash } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  markOrderItemUnavailable,
  progressTicket,
  updateMenuItemAvailability,
  type ServeState,
} from "@/lib/serve";

export function KitchenWorkspace({
  state,
  onMutate,
}: {
  state: ServeState;
  onMutate: (fn: (s: ServeState) => ServeState, okMsg: string) => void;
}) {
  const kitchenTickets = state.tickets.filter(
    (t) =>
      t.stationKind !== "bar" && t.status !== "handed_over" && t.status !== "cancelled",
  );
  const completedCount = state.tickets.filter(
    (t) => t.stationKind !== "bar" && t.status === "handed_over",
  ).length;
  const foodMenu = state.menu.filter((m) => m.category === "food" || m.category === "dessert");

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Active kitchen tickets</p>
          <p className="mt-1 font-mono text-2xl font-semibold">{kitchenTickets.length}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Ready at pass</p>
          <p className="mt-1 font-mono text-2xl font-semibold">
            {kitchenTickets.filter((t) => t.status === "ready").length}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Handed over today</p>
          <p className="mt-1 font-mono text-2xl font-semibold">{completedCount}</p>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-base font-semibold">Kitchen display queue (KDS)</h2>
        {kitchenTickets.length === 0 ? (
          <p className="rounded-xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
            Kitchen queue is clear. Food orders from dining, lounge, or VIP appear here immediately.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {kitchenTickets.map((tkt) => {
              const items = tkt.orderItemIds
                .map((id) => state.orderItems.find((i) => i.id === id))
                .filter(Boolean);
              return (
                <article
                  key={tkt.id}
                  className="flex flex-col justify-between rounded-xl border-2 border-border bg-card p-4 space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2 border-b pb-3">
                      <div>
                        <p className="text-base font-semibold">
                          {tkt.tableLabel} · {tkt.guestName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {tkt.stationName} · From {tkt.sellingOperationName}
                        </p>
                      </div>
                      <span className="rounded bg-highlight px-2 py-1 font-mono text-xs font-semibold uppercase">
                        {tkt.status}
                      </span>
                    </div>
                    <ul className="space-y-2.5 text-sm">
                      {items.map((oi) => (
                        <li key={oi!.id} className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold">
                              {oi!.quantity}x {oi!.name}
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
                                        reason: "86'd by kitchen",
                                        alsoDisableMenu: true,
                                      }),
                                    `Marked ${oi!.name} unavailable and removed from guest bill`,
                                  )
                                }
                              >
                                <Slash className="size-3.5" />
                                86
                              </Button>
                            )}
                          </div>
                          {(oi!.modifiers.length > 0 || oi!.notes) && (
                            <p className="rounded bg-highlight/40 px-2 py-1 text-xs font-medium text-highlight-foreground">
                              {[...oi!.modifiers, oi!.notes].filter(Boolean).join(" · ")}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex flex-wrap gap-2 border-t pt-3">
                    {tkt.status === "new" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          onMutate(
                            (s) => progressTicket(s, { ticketId: tkt.id, nextStatus: "preparing" }),
                            `Started cooking ${tkt.tableLabel}`,
                          )
                        }
                      >
                        <Flame className="size-3.5" />
                        Start prep
                      </Button>
                    )}
                    {tkt.status !== "ready" && (
                      <Button
                        size="sm"
                        onClick={() =>
                          onMutate(
                            (s) => progressTicket(s, { ticketId: tkt.id, nextStatus: "ready" }),
                            `${tkt.tableLabel} is ready at the pass`,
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
                          `Handed over ${tkt.tableLabel} to server (recipe stock deducted once)`,
                        )
                      }
                    >
                      <CheckCircle2 className="size-3.5" />
                      Hand over
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-xl border bg-card p-5 space-y-3">
        <h2 className="text-sm font-semibold">Dish availability (86 toggle)</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {foodMenu.map((dish) => (
            <div
              key={dish.id}
              className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs"
            >
              <span className="font-medium">{dish.name}</span>
              <Button
                size="sm"
                variant={dish.available ? "outline" : "destructive"}
                onClick={() =>
                  onMutate(
                    (s) =>
                      updateMenuItemAvailability(s, {
                        menuItemId: dish.id,
                        available: !dish.available,
                        reason: dish.available ? "Kitchen out of stock" : "Restocked",
                      }),
                    `${dish.name} is now ${dish.available ? "unavailable (86'd)" : "available"}`,
                  )
                }
              >
                {dish.available ? "Available" : "86 / Out"}
              </Button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}