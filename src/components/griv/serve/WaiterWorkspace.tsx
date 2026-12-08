import { useState } from "react";
import { ArrowRightLeft, CheckCircle2, Plus, Send, Sparkles, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import {
  cancelOrderItem,
  linkGuestToVipSession,
  moveGuestTable,
  openGuestSession,
  progressTicket,
  recordShiftHandover,
  requestApproval,
  requestSessionCheckout,
  submitOrder,
  type ServeState,
} from "@/lib/serve";

export function WaiterWorkspace({
  state,
  onMutate,
}: {
  state: ServeState;
  onMutate: (fn: (s: ServeState) => ServeState, okMsg: string) => void;
}) {
  const activeSessions = state.sessions.filter((s) => s.status !== "closed");
  const [selectedSessionId, setSelectedSessionId] = useState<string>(activeSessions[0]?.id ?? "");
  const [selectedTableId, setSelectedTableId] = useState<string>(
    state.tables.find((t) => t.status === "available")?.id ?? "",
  );
  const [guestName, setGuestName] = useState("");
  const [partySize, setPartySize] = useState("2");
  const [cart, setCart] = useState<{ menuItemId: string; quantity: number; note: string; mod: string }[]>([]);
  const [search, setSearch] = useState("");
  const [moveTargetTableId, setMoveTargetTableId] = useState("");
  const [linkVipSessionId, setLinkVipSessionId] = useState("");
  const [handoverToId, setHandoverToId] = useState("");
  const [handoverNote, setHandoverNote] = useState("");

  const session =
    activeSessions.find((s) => s.id === selectedSessionId) ?? activeSessions[0] ?? null;
  const tab = session
    ? state.tabs.find((t) => t.sessionId === session.id && t.status !== "merged") ?? null
    : null;
  const tabItems = tab ? state.orderItems.filter((i) => i.tabId === tab.id) : [];
  const tabTotal = tabItems
    .filter((i) => i.status !== "cancelled" && i.status !== "unavailable")
    .reduce((s, i) => s + i.lineTotal, 0);

  const readyTickets = state.tickets.filter((t) => t.status === "ready");
  const filteredMenu = state.menu.filter(
    (m) => !search.trim() || m.name.toLowerCase().includes(search.toLowerCase()),
  );

  const addToCart = (menuItemId: string) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.menuItemId === menuItemId);
      if (idx >= 0) {
        return prev.map((c, i) => (i === idx ? { ...c, quantity: c.quantity + 1 } : c));
      }
      const item = state.menu.find((m) => m.id === menuItemId);
      return [...prev, { menuItemId, quantity: 1, note: "", mod: item?.modifiers[0] ?? "" }];
    });
  };

  const submitCart = () => {
    if (!tab || cart.length === 0) return;
    const key = `ord_${tab.id}_${Date.now()}`;
    onMutate(
      (s) =>
        submitOrder(s, {
          idempotencyKey: key,
          tabId: tab.id,
          items: cart.map((c) => ({
            menuItemId: c.menuItemId,
            quantity: c.quantity,
            modifiers: c.mod ? [c.mod] : [],
            notes: c.note,
          })),
        }).state,
      `Order sent to stations for ${tab.label}`,
    );
    setCart([]);
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[1.05fr_1.35fr]">
      <div className="space-y-6">
        {readyTickets.length > 0 && (
          <section className="rounded-xl border border-credit/40 bg-success/25 p-4 space-y-2.5">
            <h2 className="text-sm font-semibold">Ready for pickup ({readyTickets.length})</h2>
            {readyTickets.map((tkt) => (
              <div
                key={tkt.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-card px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold">
                    {tkt.tableLabel} · {tkt.stationName}
                  </p>
                  <p className="text-muted-foreground">
                    {tkt.orderItemIds
                      .map((id) => state.orderItems.find((i) => i.id === id))
                      .filter(Boolean)
                      .map((i) => `${i!.quantity}x ${i!.name}`)
                      .join(", ")}
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() =>
                    onMutate(
                      (s) => progressTicket(s, { ticketId: tkt.id, nextStatus: "handed_over" }),
                      `Served ${tkt.stationName} items to ${tkt.tableLabel} (stock deducted once)`,
                    )
                  }
                >
                  <CheckCircle2 className="size-3.5" />
                  Mark served
                </Button>
              </div>
            ))}
          </section>
        )}

        <section className="rounded-xl border bg-card p-5 space-y-4">
          <h2 className="text-base font-semibold">Floor & VIP tables</h2>
          {state.zones.map((zone) => {
            const zTables = state.tables.filter((t) => t.zoneId === zone.id);
            if (zTables.length === 0) return null;
            return (
              <div key={zone.id} className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {zone.name} {zone.kind === "vip" ? "· VIP" : ""}
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {zTables.map((tbl) => {
                    const ses = tbl.activeSessionId
                      ? state.sessions.find((s) => s.id === tbl.activeSessionId)
                      : null;
                    const isSelected = Boolean(ses && ses.id === session?.id);
                    return (
                      <button
                        key={tbl.id}
                        type="button"
                        onClick={() => {
                          if (ses) setSelectedSessionId(ses.id);
                          else setSelectedTableId(tbl.id);
                        }}
                        className={`rounded-lg border p-3 text-left transition-colors ${
                          isSelected
                            ? "border-primary bg-cream"
                            : ses
                              ? "border-primary/40 bg-highlight/25 hover:bg-highlight/40"
                              : selectedTableId === tbl.id
                                ? "border-foreground bg-muted"
                                : "bg-card hover:bg-muted/50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-sm font-semibold">{tbl.name}</span>
                          <span className="font-mono text-[10px] uppercase text-muted-foreground">
                            {ses ? ses.status.replace("_", " ") : "open"}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {ses ? `${ses.guestName} (${ses.partySize})` : `${tbl.seats} seats · Available`}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <form
            className="grid gap-2 border-t pt-4 sm:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              const tbl = state.tables.find((t) => t.id === selectedTableId);
              const zone = tbl ? state.zones.find((z) => z.id === tbl.zoneId) : null;
              onMutate((s) => {
                const opened = openGuestSession(s, {
                  guestName: guestName || "Guest",
                  partySize: Number(partySize) || 1,
                  tableId: tbl ? tbl.id : null,
                  serviceMode: zone?.kind === "vip" ? "vip" : tbl ? "table" : s.serviceConfiguration?.modes.find(m => !["table","vip"].includes(m)) ?? "open_tab",
                });
                setSelectedSessionId(opened.session.id);
                return opened.state;
              }, `Opened guest session for ${guestName || "Guest"}`);
              setGuestName("");
            }}
          >
            <input
              className="field"
              placeholder="Guest / party name"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
            />
            <input
              type="number"
              min={1}
              max={30}
              className="field"
              value={partySize}
              onChange={(e) => setPartySize(e.target.value)}
            />
            <Button type="submit" size="sm">
              <UserPlus className="size-4" />
              Start session
            </Button>
          </form>
        </section>

        <section className="rounded-xl border bg-card p-5 space-y-3">
          <h2 className="text-sm font-semibold">Shift handover</h2>
          <div className="flex flex-wrap gap-2">
            <select
              className="field flex-1"
              value={handoverToId}
              onChange={(e) => setHandoverToId(e.target.value)}
            >
              <option value="">Select incoming server…</option>
              {state.staff
                .filter((st) => st.id !== state.activeStaffId)
                .map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
            </select>
            <input
              className="field flex-1"
              placeholder="Handover note"
              value={handoverNote}
              onChange={(e) => setHandoverNote(e.target.value)}
            />
            <Button
              size="sm"
              variant="outline"
              disabled={!handoverToId}
              onClick={() => {
                onMutate(
                  (s) =>
                    recordShiftHandover(s, {
                      toStaffId: handoverToId,
                      zoneId: session?.zoneId ?? null,
                      notes: handoverNote,
                    }),
                  "Recorded shift handover",
                );
                setHandoverNote("");
              }}
            >
              Hand over
            </Button>
          </div>
        </section>
      </div>

      <div className="space-y-6">
        <section className="rounded-xl border bg-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">
                {session ? `${session.guestName} · ${tab?.label ?? "Tab"}` : "Select or start a session"}
              </h2>
              {session && (
                <p className="text-xs text-muted-foreground">
                  Party of {session.partySize} · {session.serviceMode.toUpperCase()} · Current tab:{" "}
                  <span className="font-mono font-semibold text-foreground">
                    {formatMoney(tabTotal, state.meta.currency, { decimals: false })}
                  </span>
                </p>
              )}
            </div>
            {session && (
              <div className="flex flex-wrap gap-2">
                <select
                  aria-label="Active guest sessions"
                  className="field text-xs"
                  value={session.id}
                  onChange={(e) => setSelectedSessionId(e.target.value)}
                >
                  {activeSessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.guestName} ({s.serviceMode})
                    </option>
                  ))}
                </select>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    onMutate(
                      (s) => requestSessionCheckout(s, { sessionId: session.id }),
                      `Requested checkout for ${session.guestName}`,
                    )
                  }
                >
                  Request bill
                </Button>
              </div>
            )}
          </div>

          {session && tab && (
            <>
              <div className="grid gap-3 sm:grid-cols-2 border-y py-3">
                <div className="flex gap-2">
                  <select
                    className="field flex-1 text-xs"
                    value={moveTargetTableId}
                    onChange={(e) => setMoveTargetTableId(e.target.value)}
                  >
                    <option value="">Move to available table…</option>
                    {state.tables
                      .filter((t) => t.status === "available")
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                  </select>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!moveTargetTableId}
                    onClick={() => {
                      onMutate(
                        (s) =>
                          moveGuestTable(s, {
                            sessionId: session.id,
                            toTableId: moveTargetTableId,
                          }),
                        "Moved guest table without duplicating tab charges",
                      );
                      setMoveTargetTableId("");
                    }}
                  >
                    <ArrowRightLeft className="size-3.5" />
                    Move
                  </Button>
                </div>

                <div className="flex gap-2">
                  <select
                    className="field flex-1 text-xs"
                    value={linkVipSessionId}
                    onChange={(e) => setLinkVipSessionId(e.target.value)}
                  >
                    <option value="">Link into VIP session (keep tab separate)…</option>
                    {activeSessions
                      .filter((s) => s.id !== session.id)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.guestName}
                        </option>
                      ))}
                  </select>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!linkVipSessionId}
                    onClick={() => {
                      onMutate(
                        (s) =>
                          linkGuestToVipSession(s, {
                            originalSessionId: session.id,
                            vipSessionId: linkVipSessionId,
                          }),
                        "Linked guest to VIP session while preserving personal tab separately",
                      );
                      setLinkVipSessionId("");
                    }}
                  >
                    <Sparkles className="size-3.5" />
                    VIP Link
                  </Button>
                </div>
              </div>

              <div className="space-y-3">
                <input
                  className="field w-full"
                  placeholder="Search menu items to add…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <div className="grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2">
                  {filteredMenu.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!item.available}
                      onClick={() => addToCart(item.id)}
                      className={`flex items-center justify-between rounded-lg border p-2.5 text-left text-xs ${
                        item.available
                          ? "bg-card hover:border-primary hover:bg-cream/50"
                          : "opacity-50 cursor-not-allowed bg-muted"
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <p className="truncate font-semibold">{item.name}</p>
                        <p className="truncate text-muted-foreground">
                          {state.stations.find((st) => st.id === item.stationId)?.name}
                          {!item.available ? " · Unavailable" : ""}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono font-semibold">
                        {formatMoney(item.price, state.meta.currency, { decimals: false })}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {cart.length > 0 && (
                <div className="rounded-lg border bg-cream/50 p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wide">Draft order</p>
                  {cart.map((c, idx) => {
                    const m = state.menu.find((x) => x.id === c.menuItemId);
                    return (
                      <div key={c.menuItemId} className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-medium flex-1">
                          {c.quantity}x {m?.name}
                        </span>
                        {m && m.modifiers.length > 0 && (
                          <select
                            className="field h-8 text-xs"
                            value={c.mod}
                            onChange={(e) =>
                              setCart((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, mod: e.target.value } : row)),
                              )
                            }
                          >
                            {m.modifiers.map((mod) => (
                              <option key={mod} value={mod}>
                                {mod}
                              </option>
                            ))}
                          </select>
                        )}
                        <input
                          className="field h-8 w-36 text-xs"
                          placeholder="Prep note"
                          value={c.note}
                          onChange={(e) =>
                            setCart((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, note: e.target.value } : row)),
                            )
                          }
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setCart((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          Remove
                        </Button>
                      </div>
                    );
                  })}
                  <Button size="sm" onClick={submitCart}>
                    <Send className="size-3.5" />
                    Submit order to stations
                  </Button>
                </div>
              )}

              <div className="space-y-2 border-t pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Current tab items ({tabItems.length})
                </h3>
                {tabItems.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No items submitted yet.</p>
                ) : (
                  <div className="divide-y text-xs">
                    {tabItems.map((oi) => (
                      <div key={oi.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <div>
                          <p className="font-medium">
                            {oi.quantity}x {oi.name}{" "}
                            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase">
                              {oi.status}
                            </span>
                          </p>
                          <p className="text-muted-foreground">
                            {oi.stationName} · {oi.fulfillingOperationName}
                            {oi.modifiers.length > 0 ? ` · ${oi.modifiers.join(", ")}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold">
                            {formatMoney(oi.lineTotal, state.meta.currency, { decimals: false })}
                          </span>
                          {oi.status === "queued" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                onMutate(
                                  (s) =>
                                    cancelOrderItem(s, {
                                      orderItemId: oi.id,
                                      reason: "Cancelled before preparation",
                                    }),
                                  `Cancelled ${oi.name}`,
                                )
                              }
                            >
                              Cancel
                            </Button>
                          )}
                          {(oi.status === "preparing" || oi.status === "ready") && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                onMutate(
                                  (s) =>
                                    requestApproval(s, {
                                      kind: "post_prep_cancel",
                                      targetId: oi.id,
                                      amount: oi.lineTotal,
                                      reason: `Post-prep cancel requested for ${oi.name}`,
                                    }).state,
                                  `Submitted post-prep cancel approval request for ${oi.name}`,
                                )
                              }
                            >
                              <Plus className="size-3" />
                              Req. cancel
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}