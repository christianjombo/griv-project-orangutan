import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  filterOptions,
  pickScope,
  type ResolvedScope,
  type ScopeOption,
  type ScopeSelection,
} from "@/lib/operations/scope";

export interface OptionNote { needs: number; sales: string | null }

export function ScopeBar({
  scope,
  selection,
  describe,
  onSelect,
}: {
  scope: ResolvedScope;
  selection: ScopeSelection;
  describe: (operationIds: string[]) => OptionNote;
  onSelect: (next: ScopeSelection) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const active = scope.category ? "op" : scope.locationKey ? "loc" : scope.businessId && scope.businessOptions.length > 1 ? "biz" : scope.organisationName ? "org" : "biz";
  const chip = (on: boolean) =>
    `flex min-w-0 items-center gap-2 rounded-lg px-3 py-1.5 text-left transition-colors ${on ? "bg-success text-success-foreground" : "text-blackwood-foreground hover:bg-blackwood-foreground/10"}`;
  const columns: { key: "biz" | "loc" | "op"; heading: string; options: ScopeOption[] }[] = [
    { key: "biz", heading: "Business", options: scope.businessOptions },
    { key: "loc", heading: "Location", options: scope.locationOptions },
    { key: "op", heading: "Operation", options: scope.operationOptions },
  ];
  const choose = (next: ScopeSelection) => {
    onSelect(next);
    setOpen(false);
    setQuery("");
  };
  const applySearch = () => {
    let next = selection;
    for (const col of columns) {
      const hits = filterOptions(col.options, query);
      const hit = hits.length === 1 ? hits[0] : undefined;
      if (hit && hit.value !== null) next = pickScope(next, col.key, hit);
    }
    choose(next);
  };
  const values = [
    { key: "biz" as const, label: "Business", value: scope.businessName ?? "All businesses" },
    { key: "loc" as const, label: "Location", value: scope.locationName ?? "All locations" },
    { key: "op" as const, label: "Operation", value: scope.operationLabel ?? "All operations" },
  ];
  return (
    <>
      <div className="hidden min-w-0 items-center gap-1 rounded-xl bg-blackwood-foreground/10 p-1 md:flex" aria-label="Switch business, location or operation">
        {scope.organisationName && (
          <button
            type="button"
            className={chip(active === "org")}
            onClick={() => (scope.businessOptions.length > 1 ? onSelect({}) : setOpen(true))}
          >
            <span className="min-w-0">
              <span className="block text-[11px] opacity-70">Organisation</span>
              <span className="block truncate text-sm font-semibold">{scope.organisationName}</span>
            </span>
          </button>
        )}
        {values.map((v) => (
          <button key={v.key} type="button" className={chip(active === v.key)} onClick={() => setOpen(true)} aria-label={`${v.label}: ${v.value}`}>
            <span className="min-w-0">
              <span className="block text-[11px] opacity-70">{v.label}</span>
              <span className="block max-w-40 truncate text-sm font-semibold">{v.value}</span>
            </span>
            <ChevronDown className="size-4 shrink-0 opacity-70" />
          </button>
        ))}
      </div>
      <button
        type="button"
        className="flex min-w-0 flex-1 items-center gap-2 rounded-lg bg-success px-3 py-2 text-left text-success-foreground md:hidden"
        onClick={() => setOpen(true)}
        aria-label="Switch business, location or operation"
      >
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{scope.title}</span>
        <ChevronDown className="size-4 shrink-0" />
      </button>
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setQuery(""); }}>
        <DialogContent className="top-0 max-h-dvh w-full max-w-5xl translate-y-0 overflow-y-auto rounded-none p-5 sm:top-20 sm:max-h-[calc(100dvh-6rem)] sm:rounded-2xl sm:p-7">
          <DialogTitle className="sr-only">Switch business, location or operation</DialogTitle>
          <form onSubmit={(e) => { e.preventDefault(); applySearch(); }} className="pr-8">
            <input
              aria-label="Search businesses, locations and operations"
              className="field"
              placeholder={'Try "restaurant uyo"'}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </form>
          <div className="grid gap-6 md:grid-cols-3">
            {columns.map((col) => (
              <section key={col.key} aria-label={col.heading}>
                <h3 className="px-3 pb-2 text-sm text-muted-foreground">{col.heading}</h3>
                <ul className="space-y-1">
                  {filterOptions(col.options, query).map((o) => {
                    const note = describe(o.operationIds);
                    return (
                      <li key={o.value ?? "all"}>
                        <button
                          type="button"
                          aria-pressed={o.selected}
                          onClick={() => choose(pickScope(selection, col.key, o))}
                          className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left ${o.selected ? "bg-success text-success-foreground" : "hover:bg-cream"} ${o.available ? "" : "text-muted-foreground"}`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate font-semibold">{o.label}</span>
                            <span className="block truncate text-sm opacity-75">
                              {o.available && note.sales ? `${note.sales} today` : o.detail}
                            </span>
                          </span>
                          {note.needs > 0 && (
                            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground" title="Waiting for you">
                              {note.needs}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
          <DialogDescription className="border-t pt-4 text-sm text-muted-foreground">
            Pick from any column. Location and operation work together, so you can hold one and change the other. Orange counts are things waiting for you.{" "}
            <Link to="/workspace/structure" className="font-semibold text-foreground underline" onClick={() => setOpen(false)}>
              Add or edit places
            </Link>
          </DialogDescription>
        </DialogContent>
      </Dialog>
    </>
  );
}
