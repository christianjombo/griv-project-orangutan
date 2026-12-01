import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeftRight, Plus } from "lucide-react";
import {
  DashboardPage,
  MetricGrid,
  MetricCard,
  Toolbar,
  SearchInput,
  DateRangeSelect,
  FilterSelect,
  ClearFilters,
  ExportButton,
  DataTable,
  StatusBadge,
  EmptyState,
  DetailDrawer,
  DetailList,
  Timeline,
  CopyButton,
  useDemoLoading,
  type Column,
} from "@/components/griv/kit";
import { useAccounts } from "@/lib/demo/accounts";
import { transfersStore, type Transfer } from "@/lib/demo/transfers";
import { formatMoney, formatMoneyCompact } from "@/lib/money";
import { fmtDate, fmtDateTime, inRange, type DateRange } from "@/lib/dates";
import { exportCsv } from "@/lib/csv";
import { TransferFlow } from "./TransferFlow";
export function TransfersPage() {
  const rows = transfersStore.use();
  const accounts = useAccounts();
  const loading = useDemoLoading();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [currency, setCurrency] = useState("All");
  const [date, setDate] = useState<DateRange>("All time");
  const [selected, setSelected] = useState<Transfer | null>(null);
  const [creating, setCreating] = useState(false);
  const name = (id: string) => accounts.find((a) => a.id === id)?.name ?? id;
  const filtered = rows.filter(
    (r) =>
      (status === "All" || r.status === status) &&
      (currency === "All" || r.currency === currency) &&
      inRange(r.date, date) &&
      `${r.id} ${r.reference} ${name(r.source)} ${name(r.destination)}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const clear = () => {
    setSearch("");
    setStatus("All");
    setCurrency("All");
    setDate("All time");
  };
  const columns: Column<Transfer>[] = [
    {
      key: "reference",
      header: "Reference",
      sort: (r) => r.id,
      cell: (r) => (
        <button
          className="text-left font-semibold hover:text-primary"
          onClick={() => setSelected(r)}
        >
          {r.id}
          <span className="mt-1 block max-w-48 truncate text-xs font-normal text-muted-foreground">
            {r.reference}
          </span>
        </button>
      ),
    },
    {
      key: "source",
      header: "From / to",
      hideBelow: "sm",
      cell: (r) => (
        <div>
          {name(r.source)}
          <span className="block text-xs text-muted-foreground">→ {r.counterparty ?? name(r.destination)} · {r.transferType ?? "Own accounts"}</span>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      sort: (r) => r.amount,
      cell: (r) => <span className="whitespace-nowrap text-right tnum">{formatMoney(r.amount, r.currency)}</span>,
    },
    { key: "currency", header: "Currency", hideBelow: "lg", cell: (r) => r.currency },
    { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
    {
      key: "date",
      header: "Initiated",
      hideBelow: "md",
      sort: (r) => r.date,
      cell: (r) => fmtDate(r.date),
    },
    {
      key: "completed",
      header: "Completed",
      hideBelow: "lg",
      cell: (r) => (r.completed ? fmtDate(r.completed) : "—"),
    },
  ];
  return (
    <DashboardPage
      crumbs={[{ label: "Money" }, { label: "Transfers" }]}
      title="Transfers"
      description="Move money between your accounts, send to a Griv user, or pay an external recipient."
      actions={
        <button className="btn btn-primary" onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" />
          Initiate transfer
        </button>
      }
    >
      <MetricGrid cols={3}>
        <MetricCard
          dark
          label="Transferred · NGN"
          value={formatMoneyCompact(
            rows
              .filter((r) => r.currency === "NGN" && r.status === "Successful")
              .reduce((a, r) => a + r.amount, 0),
          )}
          sub="Successful internal transfers"
          icon={ArrowLeftRight}
        />
        <MetricCard
          label="Awaiting confirmation"
          value={rows.filter((r) => r.status === "Pending").length}
          sub="Pending internal movements"
        />
        <MetricCard
          label="Successful transfers"
          value={rows.filter((r) => r.status === "Successful").length}
          sub={`${rows.length} transfers in your history`}
        />
      </MetricGrid>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-5 py-4">
        <div>
          <p className="font-medium">Paying someone outside your business?</p>
          <p className="text-sm text-muted-foreground">
            Choose an external transfer or open Payouts.
          </p>
        </div>
        <Link to="/payouts" className="text-sm font-semibold text-primary hover:underline">
          Go to Payouts →
        </Link>
      </div>
      <section className="panel overflow-hidden">
        <h2 className="px-5 pt-5 font-semibold">Transfer history</h2>
        <Toolbar
          right={
            <ExportButton
              disabled={!filtered.length}
              onClick={() =>
                exportCsv(
                  "griv-transfers",
                  filtered.map((r) => ({
                    reference: r.id,
                    description: r.reference,
                    source: name(r.source),
                    destination: name(r.destination),
                    amount: r.amount,
                    currency: r.currency,
                    status: r.status,
                    initiated: r.date,
                    completed: r.completed ?? "",
                  })),
                )
              }
            />
          }
        >
          <SearchInput value={search} onChange={setSearch} placeholder="Search transfers…" />
          <DateRangeSelect value={date} onChange={setDate} />
          <FilterSelect
            label="Status"
            value={status}
            onChange={setStatus}
            options={["All", "Successful", "Pending", "Failed"]}
          />
          <FilterSelect
            label="Currency"
            value={currency}
            onChange={setCurrency}
            options={["All", "NGN", "USD", "GHS", "KES"]}
          />
          <ClearFilters
            show={!!search || status !== "All" || currency !== "All" || date !== "All time"}
            onClear={clear}
          />
        </Toolbar>
        <DataTable
          columns={columns}
          rows={filtered}
          rowKey={(r) => r.id}
          loading={loading}
          onRowClick={setSelected}
          empty={
            <EmptyState
              title={rows.length ? "No matching transfers" : "No transfers yet"}
              description="Move funds between your own accounts or adjust your filters."
              action={
                <button
                  className="btn btn-outline"
                  onClick={rows.length ? clear : () => setCreating(true)}
                >
                  {rows.length ? "Clear filters" : "Initiate transfer"}
                </button>
              }
            />
          }
        />
      </section>
      <DetailDrawer
        open={!!selected}
        onOpenChange={(o) => {
          if (!o) setSelected(null);
        }}
        title="Transfer details"
        subtitle={selected?.id}
        badge={selected && <StatusBadge status={selected.status} />}
      >
        {selected && (
          <>
            <p className="text-3xl font-semibold tnum">
              {formatMoney(selected.amount, selected.currency)}
            </p>
            <DetailList
              items={[
                [
                  "Reference",
                  <span className="flex gap-2">
                    {selected.id}
                    <CopyButton value={selected.id} iconOnly />
                  </span>,
                ],
                ["Description", selected.reference],
                ["Source", name(selected.source)],
                ["Destination", name(selected.destination)],
                ["Currency", selected.currency],
                ["Initiated", fmtDateTime(selected.date)],
                [
                  "Completed",
                  selected.completed ? fmtDateTime(selected.completed) : "Not completed",
                ],
              ]}
            />
            {selected.reason && (
              <p className="rounded-lg bg-destructive/10 p-4 text-sm text-destructive">
                {selected.reason}
              </p>
            )}
            <h3 className="font-semibold">Event timeline</h3>
            <Timeline
              events={[
                { label: "Transfer initiated", time: fmtDateTime(selected.date), tone: "info" },
                { label: "Source balance checked", time: fmtDateTime(selected.date), tone: "info" },
                selected.status === "Pending"
                  ? {
                      label: "Awaiting confirmation (demo — no money moved)",
                      time: fmtDateTime(selected.date),
                      tone: "pending",
                    }
                  : selected.status === "Failed"
                    ? { label: "Transfer failed", time: fmtDateTime(selected.date), tone: "danger" }
                    : {
                        label: "Transfer completed (sample)",
                        time: fmtDateTime(selected.completed ?? selected.date),
                        tone: "success",
                      },
              ]}
            />
          </>
        )}
      </DetailDrawer>
      {creating && <TransferFlow onClose={() => setCreating(false)} />}
    </DashboardPage>
  );
}
