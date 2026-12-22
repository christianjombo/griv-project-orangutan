import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoneyCompact } from "@/lib/money";
import { templates, type Category } from "@/lib/sim/rebuild/model";
import type { AccountLocation } from "@/lib/account/workspace";
import type { useOperationSummaries } from "@/lib/operations/summary";
import {
  comparison,
  headline,
  rollup,
  waitingLongest,
  waitingMinutes,
  type Rollup,
} from "@/lib/operations/metrics";
import { locationKey, type ResolvedScope, type ScopeSelection } from "@/lib/operations/scope";

export type Summary = ReturnType<typeof useOperationSummaries>[number];
export type CompareView = "side" | "businesses" | "operations" | "locations";

export const needsOf = (s: Summary, canManage: (businessId: string) => boolean) =>
  s.facts.pendingApprovals + (!s.ready && canManage(s.op.business_id) ? 1 : 0);

const salesText = (roll: Rollup) =>
  !roll.recorded ? "No activity recorded yet" : roll.sales.map((s) => formatMoneyCompact(s.today, s.currency)).join(" · ");
const compareText = (roll: Rollup) => {
  const only = roll.sales.length === 1 ? roll.sales[0] : undefined;
  return only ? comparison(only) : null;
};
function Badge({ n }: { n: number }) {
  return n > 0 ? (
    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{n}</span>
  ) : null;
}
function ScopeLink({ to, children, className }: { to: ScopeSelection; children: ReactNode; className?: string }) {
  return (
    <Link to="/workspace" search={to} className={className ?? "font-semibold underline decoration-border underline-offset-4 hover:decoration-foreground"}>
      {children}
    </Link>
  );
}

export function OwnerOverview({
  scope,
  selection,
  summaries,
  locations,
  businesses,
  canManage,
  view,
}: {
  scope: ResolvedScope;
  selection: ScopeSelection;
  summaries: Summary[];
  locations: AccountLocation[];
  businesses: { id: string; name: string }[];
  canManage: (businessId: string) => boolean;
  view: string | undefined;
}) {
  const now = new Date();
  const ids = new Set(scope.operations.map((o) => o.id));
  const inScope = summaries.filter((s) => ids.has(s.op.id));
  const roll = rollup(inScope.map((s) => s.facts), now);
  const head = headline(scope.title, roll, now);
  const placeOf = (s: Summary) => locations.find((l) => l.id === s.op.location_id)?.name ?? "No location yet";
  const where = (s: Summary) => `${s.op.name}, ${placeOf(s)}`;
  const byId = new Map(inScope.map((s) => [s.op.id, s]));
  const base: ScopeSelection = scope.businessId ? { biz: scope.businessId } : {};
  const tabs: { id: CompareView; label: string }[] =
    scope.level === "organisation"
      ? [{ id: "businesses", label: "Businesses" }, { id: "operations", label: "Operations" }, { id: "locations", label: "Locations" }]
      : [{ id: "side", label: "Side by side" }, { id: "operations", label: "Operations" }, { id: "locations", label: "Locations" }];
  const current = tabs.find((t) => t.id === view)?.id ?? tabs[0]?.id ?? "side";
  const waiting = waitingLongest(inScope.map((s) => s.facts));

  const groups =
    current === "businesses"
      ? businesses.map((b) => ({ key: b.id, label: b.name, to: { biz: b.id } as ScopeSelection, rows: inScope.filter((s) => s.op.business_id === b.id) }))
      : current === "operations"
        ? [...new Set(inScope.map((s) => s.op.category))].map((c) => {
            const rows = inScope.filter((s) => s.op.category === c);
            const first = rows[0];
            return { key: c, label: rows.length === 1 && first ? first.op.name : templates[c].label, to: { ...selection, op: c }, rows };
          })
        : [...new Set(inScope.map(placeOf))].map((name) => ({
            key: name,
            label: name,
            to: name === "No location yet" ? selection : { ...selection, loc: locationKey(name) },
            rows: inScope.filter((s) => placeOf(s) === name),
          }));

  return (
    <>
      <header className="mb-8">
        <h1 className="text-3xl font-semibold md:text-4xl">{head.title}</h1>
        <p className="mt-2 text-muted-foreground">{head.summary}</p>
      </header>
      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-10">
          {scope.level === "operation" ? (
            <OperationFocus rows={inScope} now={now} where={where} canManage={canManage} />
          ) : (
            <section aria-label="Compare">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">Compare</h2>
                <div className="flex rounded-xl bg-cream p-1 text-sm" role="tablist">
                  {tabs.map((t) => (
                    <Link
                      key={t.id}
                      to="/workspace"
                      search={{ ...selection, view: t.id }}
                      role="tab"
                      aria-selected={current === t.id}
                      className={`rounded-lg px-3 py-1.5 ${current === t.id ? "bg-card font-semibold shadow-xs" : "text-muted-foreground"}`}
                    >
                      {t.label}
                    </Link>
                  ))}
                </div>
              </div>
              {current === "side" ? (
                <SideBySide rows={inScope} placeOf={placeOf} base={base} canManage={canManage} now={now} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[36rem] text-sm">
                    <thead className="border-b border-foreground/60 text-left text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-3 font-normal">{tabs.find((t) => t.id === current)?.label.replace(/s$/, "")}</th>
                        <th className="py-2 pr-3 font-normal">Sales today</th>
                        <th className="py-2 pr-3 text-right font-normal">Orders open</th>
                        <th className="py-2 pr-3 text-right font-normal">On an open till</th>
                        <th className="py-2 text-right font-normal">Needs you</th>
                      </tr>
                    </thead>
                    <tbody>
                      {groups.map((g) => {
                        const r = rollup(g.rows.map((s) => s.facts), now);
                        const places = new Set(g.rows.map(placeOf)).size;
                        const cmp = compareText(r);
                        return (
                          <tr key={g.key} className="border-b">
                            <td className="py-4 pr-3">
                              <ScopeLink to={g.to}>{g.label}</ScopeLink>
                              <span className="block text-xs text-muted-foreground">
                                {current === "locations" ? `${g.rows.length} ${g.rows.length === 1 ? "operation" : "operations"}` : `${places} ${places === 1 ? "location" : "locations"}, ${g.rows.length} ${g.rows.length === 1 ? "operation" : "operations"}`}
                              </span>
                            </td>
                            <td className="py-4 pr-3">
                              <span className={r.recorded ? "font-mono font-semibold" : "text-muted-foreground"}>{salesText(r)}</span>
                              {cmp && <span className="block text-xs text-muted-foreground">{cmp}</span>}
                            </td>
                            <td className="py-4 pr-3 text-right">{r.recorded ? r.openOrders : "—"}</td>
                            <td className="py-4 pr-3 text-right">{r.recorded ? r.onTill : "—"}</td>
                            <td className="py-4"><span className="flex justify-end"><Badge n={g.rows.reduce((n, s) => n + needsOf(s, canManage), 0)} /></span></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {groups.length === 0 && <p className="py-6 text-sm text-muted-foreground">No operations here yet.</p>}
                </div>
              )}
            </section>
          )}
          {scope.level !== "operation" && (
            <section aria-label="Waiting longest">
              <h2 className="mb-3 text-xl font-semibold">Waiting longest</h2>
              {waiting.length === 0 ? (
                <p className="text-sm text-muted-foreground">No open orders right now.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[36rem] text-sm">
                    <thead className="border-b border-foreground/60 text-left text-muted-foreground">
                      <tr><th className="py-2 pr-3 font-normal">Order</th><th className="py-2 pr-3 font-normal">What</th><th className="py-2 pr-3 font-normal">Where</th><th className="py-2 pr-3 font-normal">With</th><th className="py-2 text-right font-normal">Waiting</th></tr>
                    </thead>
                    <tbody>
                      {waiting.slice(0, 8).map((w) => {
                        const s = byId.get(w.operationId);
                        return (
                          <tr key={w.id} className="border-b">
                            <td className="py-3 pr-3 font-semibold">{w.label}</td>
                            <td className="py-3 pr-3">{w.what}</td>
                            <td className="py-3 pr-3">{s ? where(s) : ""}</td>
                            <td className="py-3 pr-3">{w.by}</td>
                            <td className="py-3 text-right font-mono">{waitingMinutes(w.since, now)} min</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
        <NeedsYou rows={inScope} where={where} canManage={canManage} />
      </div>
    </>
  );
}

function SideBySide({ rows, placeOf, base, canManage, now }: { rows: Summary[]; placeOf: (s: Summary) => string; base: ScopeSelection; canManage: (id: string) => boolean; now: Date }) {
  const places = [...new Set(rows.map(placeOf))];
  const categories = [...new Set(rows.map((s) => s.op.category))];
  const label = (c: Category) => {
    const of = rows.filter((s) => s.op.category === c);
    const first = of[0];
    return of.length === 1 && first ? first.op.name : templates[c].label;
  };
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">No operations here yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[30rem] border-separate border-spacing-x-1 border-spacing-y-1 text-sm">
        <thead>
          <tr className="text-left">
            <th />
            {places.map((p) => (
              <th key={p} className="px-3 py-2 font-semibold">
                {p === "No location yet" ? p : <ScopeLink to={{ ...base, loc: locationKey(p) }}>{p}</ScopeLink>}
              </th>
            ))}
            <th className="px-3 py-2 font-semibold">All</th>
          </tr>
        </thead>
        <tbody>
          {categories.map((c) => {
            const all = rollup(rows.filter((s) => s.op.category === c).map((s) => s.facts), now);
            return (
              <tr key={c}>
                <th className="py-3 pr-3 text-left"><ScopeLink to={{ ...base, op: c }}>{label(c)}</ScopeLink></th>
                {places.map((p) => {
                  const cell = rows.filter((s) => s.op.category === c && placeOf(s) === p);
                  if (cell.length === 0) return <td key={p} className="px-3 py-3 text-muted-foreground">Not here</td>;
                  const r = rollup(cell.map((s) => s.facts), now);
                  const needs = cell.reduce((n, s) => n + needsOf(s, canManage), 0);
                  const first = cell[0];
                  return (
                    <td key={p} className="p-0">
                      <Link
                        to="/workspace"
                        search={p === "No location yet" ? { ...base, op: c } : { ...base, loc: locationKey(p), op: c }}
                        aria-label={`${label(c)} in ${p}`}
                        className={`flex items-center justify-between gap-2 rounded-lg px-3 py-3 hover:bg-primary/15 ${needs ? "bg-primary/10" : "bg-cream"}`}
                      >
                        <span>
                          <span className={r.recorded ? "block font-mono font-semibold" : "block text-muted-foreground"}>{salesText(r)}</span>
                          <span className="block text-xs text-muted-foreground">{compareText(r) ?? (r.recorded ? `${r.openOrders} open` : (first?.status ?? ""))}</span>
                        </span>
                        <Badge n={needs} />
                      </Link>
                    </td>
                  );
                })}
                <td className="px-3 py-3 font-mono font-semibold">{all.recorded ? salesText(all) : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function OperationFocus({ rows, now, where, canManage }: { rows: Summary[]; now: Date; where: (s: Summary) => string; canManage: (id: string) => boolean }) {
  const stages = [{ id: "new", label: "New" }, { id: "in_progress", label: "In progress" }, { id: "ready", label: "Ready" }] as const;
  const waiting = waitingLongest(rows.map((s) => s.facts));
  const tills = rows.flatMap((s) => s.facts.tills);
  const anyServe = rows.some((s) => s.serve);
  const anyRetail = rows.some((s) => s.retail);
  const roll = rollup(rows.map((s) => s.facts), now);
  return (
    <>
      <div className="flex flex-wrap gap-3">
        {rows.map((s) => (
          <Button key={s.op.id} asChild variant={s.ready ? "default" : "outline"}>
            <Link to="/operations/$operationId" params={{ operationId: s.op.id }} search={{ section: s.ready || !canManage(s.op.business_id) ? "operations" : "setup" }}>
              {s.ready || !canManage(s.op.business_id) ? `Open ${s.op.name}` : `Continue setting up ${s.op.name}`}
              <ArrowRight />
            </Link>
          </Button>
        ))}
      </div>
      {anyServe && (
        <section aria-label="Orders right now">
          <h2 className="mb-3 text-xl font-semibold">Orders right now</h2>
          <div className="grid gap-3 md:grid-cols-3">
            {stages.map((st) => {
              const list = waiting.filter((w) => w.stage === st.id);
              return (
                <div key={st.id} className="rounded-xl bg-cream p-3">
                  <p className="flex justify-between px-1 pb-3 text-sm font-semibold"><span>{st.label}</span><span className="text-muted-foreground">{list.length}</span></p>
                  <ul className="space-y-2">
                    {list.map((w) => (
                      <li key={w.id} className="rounded-lg border bg-card p-3 text-sm">
                        <p className="flex justify-between gap-2 font-semibold"><span>{w.label}</span><span className="font-mono">{waitingMinutes(w.since, now)} min</span></p>
                        <p className="mt-1">{w.what}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{w.by}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>
      )}
      {anyRetail && (
        <section aria-label="Today at the tills" className="grid gap-6 border-y py-6 sm:grid-cols-3">
          <div><p className="text-sm text-muted-foreground">Sales today</p><p className="mt-2 font-mono text-2xl">{salesText(roll)}</p></div>
          <div><p className="text-sm text-muted-foreground">Sales recorded today</p><p className="mt-2 text-2xl font-semibold">{rows.reduce((n, s) => n + s.facts.entries.filter((e) => new Date(e.at).toDateString() === now.toDateString()).length, 0)}</p></div>
          <div><p className="text-sm text-muted-foreground">Open tills</p><p className="mt-2 text-2xl font-semibold">{tills.length}</p></div>
        </section>
      )}
      {!anyServe && !anyRetail && (
        <p className="rounded-xl bg-cream p-5 text-sm text-muted-foreground">
          {rows.some((s) => templates[s.op.category].product === "serve" || templates[s.op.category].product === "retail")
            ? "Nothing has been set up or recorded here yet."
            : "Live activity is not available for this kind of operation yet."}
        </p>
      )}
      {(anyServe || anyRetail) && (
        <section aria-label="People on an open till">
          <h2 className="mb-1 text-xl font-semibold">People on an open till</h2>
          <p className="mb-3 text-xs text-muted-foreground">Counted from open till shifts. Staff clock-in is not recorded yet.</p>
          {tills.length === 0 ? (
            <p className="text-sm text-muted-foreground">No till is open right now.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b border-foreground/60 text-left text-muted-foreground"><tr><th className="py-2 font-normal">Person</th><th className="py-2 font-normal">Till</th><th className="py-2 font-normal">Where</th><th className="py-2 text-right font-normal">Handled today</th></tr></thead>
              <tbody>
                {tills.map((t) => {
                  const s = rows.find((r) => r.op.id === t.operationId);
                  return <tr key={t.id} className="border-b"><td className="py-3 font-semibold">{t.name}</td><td className="py-3">{t.register}</td><td className="py-3">{s ? where(s) : ""}</td><td className="py-3 text-right font-mono">{t.handledToday}</td></tr>;
                })}
              </tbody>
            </table>
          )}
        </section>
      )}
    </>
  );
}

function NeedsYou({ rows, where, canManage }: { rows: Summary[]; where: (s: Summary) => string; canManage: (id: string) => boolean }) {
  const [all, setAll] = useState(false);
  const items = rows.flatMap((s) => [
    ...(s.facts.pendingApprovals > 0
      ? [{ key: `${s.op.id}-approvals`, title: `${s.facts.pendingApprovals} ${s.facts.pendingApprovals === 1 ? "approval is" : "approvals are"} waiting`, detail: where(s), id: s.op.id, section: "operations" as const, action: "Go there" }]
      : []),
    ...(!s.ready && canManage(s.op.business_id)
      ? [{ key: `${s.op.id}-setup`, title: `${s.op.name} is not ready to trade yet`, detail: `${where(s)} · Next: ${s.next?.label ?? "Assign a location"}`, id: s.op.id, section: "setup" as const, action: "Continue setup" }]
      : []),
  ]);
  const shown = all ? items : items.slice(0, 4);
  return (
    <aside id="needs-you" aria-label="Needs you" className="min-w-0">
      <h2 className="mb-4 text-xl font-semibold">Needs you</h2>
      {items.length === 0 && <p className="text-sm text-muted-foreground">Nothing is waiting for you.</p>}
      <ul className="space-y-3">
        {shown.map((i) => (
          <li key={i.key} className="rounded-xl bg-primary/10 p-4">
            <p className="font-semibold">{i.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">{i.detail}</p>
            <Button asChild size="sm" className="mt-3 bg-blackwood text-blackwood-foreground hover:bg-blackwood/90">
              <Link to="/operations/$operationId" params={{ operationId: i.id }} search={{ section: i.section }}>{i.action}</Link>
            </Button>
          </li>
        ))}
      </ul>
      {items.length > 4 && (
        <button type="button" className="mt-4 text-sm font-semibold underline underline-offset-4" onClick={() => setAll((v) => !v)}>
          {all ? "Show fewer" : `See ${items.length - 4} more`}
        </button>
      )}
    </aside>
  );
}
