import { formatMoneyCompact, type Currency } from "@/lib/money";
import type { ServeState } from "@/lib/serve/types";
import type { RetailState } from "@/lib/retail/types";

/** One recorded sale amount with the moment it was recorded. */
export interface SalesEntry { at: string; amount: number }
export interface WaitingOrder {
  id: string;
  operationId: string;
  label: string;
  what: string;
  by: string;
  since: string;
  stage: "new" | "in_progress" | "ready";
}
export interface TillPerson {
  id: string;
  operationId: string;
  name: string;
  register: string;
  since: string;
  handledToday: number;
}
export interface OperationFacts {
  operationId: string;
  /** null until the operation has any Serve or Retail record. */
  currency: Currency | null;
  entries: SalesEntry[];
  waiting: WaitingOrder[];
  tills: TillPerson[];
  pendingApprovals: number;
}
export interface SalesFigure { currency: Currency; today: number; usual: number | null }
export interface Rollup {
  recorded: boolean;
  sales: SalesFigure[];
  openOrders: number;
  onTill: number;
  pendingApprovals: number;
}

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const minutesIntoDay = (d: Date) => d.getHours() * 60 + d.getMinutes();

export function operationFacts(
  operationId: string,
  serve: ServeState | null,
  retail: RetailState | null,
  now: Date,
): OperationFacts {
  if (retail) {
    const sales = retail.sales.filter((s) => s.status !== "voided");
    return {
      operationId,
      currency: retail.meta.currency,
      entries: sales.map((s) => ({ at: s.createdAt, amount: s.totalDue })),
      waiting: [],
      tills: retail.shifts
        .filter((s) => s.status === "open")
        .map((s) => ({
          id: s.id,
          operationId,
          name: s.cashierName,
          register: s.registerName,
          since: s.openedAt,
          handledToday: sales.filter((x) => x.cashierStaffId === s.cashierStaffId && sameDay(new Date(x.createdAt), now)).length,
        })),
      pendingApprovals: retail.approvals.filter((a) => a.status === "pending").length,
    };
  }
  if (serve) {
    const orderAt = new Map(serve.orders.map((o) => [o.id, o.createdAt]));
    const live = serve.orderItems.filter((i) => i.status !== "cancelled" && i.status !== "unavailable");
    const open = serve.orders.filter((o) => o.status !== "served" && o.status !== "cancelled");
    return {
      operationId,
      currency: serve.meta.currency,
      entries: live.flatMap((i) => {
        const at = orderAt.get(i.orderId);
        return at ? [{ at, amount: i.lineTotal }] : [];
      }),
      waiting: open.map((o) => {
        const ticket = serve.tickets.find((t) => t.orderId === o.id);
        const items = live.filter((i) => i.orderId === o.id);
        return {
          id: o.id,
          operationId,
          label: ticket?.tableLabel || ticket?.tabLabel || ticket?.guestName || "Order",
          what: items.map((i) => (i.quantity > 1 ? `${i.quantity} ${i.name}` : i.name)).join(", ") || "No items",
          by: serve.staff.find((s) => s.id === o.createdByStaffId)?.name ?? "Unassigned",
          since: o.createdAt,
          stage: o.status === "submitted" ? "new" : o.status === "ready" ? "ready" : "in_progress",
        };
      }),
      tills: serve.shifts
        .filter((s) => s.status === "open")
        .map((s) => ({
          id: s.id,
          operationId,
          name: s.staffName,
          register: s.registerName,
          since: s.openedAt,
          handledToday: serve.payments.filter((p) => p.recordedByStaffId === s.staffId && sameDay(new Date(p.createdAt), now)).length,
        })),
      pendingApprovals: serve.approvals.filter((a) => a.status === "pending").length,
    };
  }
  return { operationId, currency: null, entries: [], waiting: [], tills: [], pendingApprovals: 0 };
}

export function salesToday(entries: SalesEntry[], now: Date): number {
  return entries.reduce((sum, e) => (sameDay(new Date(e.at), now) ? sum + e.amount : sum), 0);
}

/**
 * Average taken by this time of day on the same weekday in earlier weeks (up to eight).
 * null when no earlier week has a recorded sale on that weekday — never guessed.
 */
export function usualByNow(entries: SalesEntry[], now: Date): number | null {
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const cutoff = minutesIntoDay(now);
  const days = new Map<string, number>();
  for (const e of entries) {
    const d = new Date(e.at);
    const age = startToday - d.getTime();
    if (age <= 0 || age > 57 * 86_400_000 || d.getDay() !== now.getDay()) continue;
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    days.set(key, (days.get(key) ?? 0) + (minutesIntoDay(d) <= cutoff ? e.amount : 0));
  }
  if (days.size === 0) return null;
  return [...days.values()].reduce((a, b) => a + b, 0) / days.size;
}

/** Totals for a set of operations. Sales stay separate per currency and are never added across currencies. */
export function rollup(facts: OperationFacts[], now: Date): Rollup {
  const currencies = [...new Set(facts.map((f) => f.currency).filter((c): c is Currency => c !== null))];
  return {
    recorded: currencies.length > 0,
    sales: currencies.map((currency) => {
      const entries = facts.filter((f) => f.currency === currency).flatMap((f) => f.entries);
      return { currency, today: salesToday(entries, now), usual: usualByNow(entries, now) };
    }),
    openOrders: facts.reduce((n, f) => n + f.waiting.length, 0),
    onTill: facts.reduce((n, f) => n + f.tills.length, 0),
    pendingApprovals: facts.reduce((n, f) => n + f.pendingApprovals, 0),
  };
}

/** "3% ahead", "12% behind", "As usual", or null when there is nothing recorded to compare with. */
export function comparison(figure: Pick<SalesFigure, "today" | "usual">): string | null {
  if (figure.usual === null || figure.usual <= 0) return null;
  const pct = Math.round(((figure.today - figure.usual) / figure.usual) * 100);
  if (pct === 0) return "As usual";
  return `${Math.abs(pct)}% ${pct > 0 ? "ahead" : "behind"}`;
}

export function waitingMinutes(since: string, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - new Date(since).getTime()) / 60_000));
}

export function waitingLongest(facts: OperationFacts[]): WaitingOrder[] {
  return facts.flatMap((f) => f.waiting).sort((a, b) => a.since.localeCompare(b.since));
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Headline and one-line summary built only from recorded figures. */
export function headline(title: string, roll: Rollup, now: Date): { title: string; summary: string } {
  const weekday = WEEKDAYS[now.getDay()] ?? "day";
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const only = roll.sales.length === 1 ? roll.sales[0] : undefined;
  const cmp = only ? comparison(only) : null;
  const head = !roll.recorded
    ? `${title} has no activity recorded yet`
    : !only
      ? `${title} today`
      : cmp === "As usual"
        ? `${title} is level with a usual ${weekday}`
        : cmp
          ? `${title} is ${cmp} of a usual ${weekday}`
          : only.today > 0
            ? `${title} has taken ${formatMoneyCompact(only.today, only.currency)} today`
            : `${title} has no sales recorded today`;
  const parts: string[] = [];
  if (roll.sales.some((s) => s.today > 0))
    parts.push(`${roll.sales.filter((s) => s.today > 0).map((s) => formatMoneyCompact(s.today, s.currency)).join(" and ")} taken by ${time}.`);
  if (roll.recorded) {
    parts.push(`${roll.openOrders} ${roll.openOrders === 1 ? "order" : "orders"} open.`);
    parts.push(`${roll.onTill} ${roll.onTill === 1 ? "person" : "people"} on an open till.`);
  } else parts.push("Figures appear here once sales or orders are recorded.");
  return { title: head, summary: parts.join(" ") };
}
