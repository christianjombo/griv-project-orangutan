import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowUpRight, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  DashboardPage,
  DataTable,
  DetailList,
  EmptyState,
  Field,
  FormDialog,
  StatusBadge,
  StatusTabs,
  useDemoLoading,
  type Column,
} from "@/components/griv/kit";
import { PayoutFlow } from "../payouts/PayoutFlow";
import { accountsStore, useAccounts } from "@/lib/demo/accounts";
import { balanceHistory, liensFor, type BalanceMove, type Lien } from "@/lib/demo/balance-history";
import { formatMoney, type Currency } from "@/lib/money";
import { fmtDateTime } from "@/lib/dates";
import { cn } from "@/lib/utils";


export function BalancesPage() {
  const accounts = useAccounts();
  const loading = useDemoLoading();
  const currencies = [...new Set(accounts.map((a) => a.currency))];
  const [currency, setCurrency] = useState<Currency>(currencies[0] ?? "NGN");
  const [tab, setTab] = useState("Balance History");
  const [addOpen, setAddOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("Bank transfer");

  const wallets = accounts.filter((a) => a.currency === currency);
  const available = wallets.reduce((s, a) => s + a.available, 0);
  const pending = wallets.reduce((s, a) => s + a.pending, 0);
  const history = useMemo(() => balanceHistory(currency), [currency]);
  const liens = useMemo(() => liensFor(currency), [currency]);

  const addFunds = () => {
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) return;
    const target = wallets.find((a) => a.kind === "Main") ?? wallets[0];
    if (!target) return;
    accountsStore.set((list) =>
      list.map((a) => (a.id === target.id ? { ...a, pending: a.pending + n } : a)),
    );
    setAddOpen(false);
    setAmount("");
    toast("Funding request pending — awaiting confirmation. Demo: no money moved.");
  };

  const moveColumns: Column<BalanceMove>[] = [
    { key: "date", header: "Date / Time", cell: (r) => fmtDateTime(r.date), sort: (r) => r.date },
    {
      key: "details",
      header: "Details",
      cell: (r) => (
        <div>
          <span className="block">{r.details}</span>
          <Link to="/transactions" search={{ q: r.reference }} className="text-xs text-primary hover:underline">
            {r.reference}
          </Link>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      sort: (r) => r.amount,
      cell: (r) => (
        <span className={cn("whitespace-nowrap font-medium text-right tnum", r.amount >= 0 ? "text-credit" : "text-destructive")}>
          {formatMoney(r.amount, r.currency, { signed: true })}
        </span>
      ),
    },
    {
      key: "balanceAfter",
      header: "Balance After",
      align: "right",
      sort: (r) => r.balanceAfter,
      cell: (r) => <span className="font-medium">{formatMoney(r.balanceAfter, r.currency)}</span>,
    },
  ];
  const lienColumns: Column<Lien>[] = [
    { key: "date", header: "Date / Time", cell: (r) => fmtDateTime(r.date), sort: (r) => r.date },
    { key: "reference", header: "Reference", cell: (r) => r.id },
    { key: "reason", header: "Reason", cell: (r) => r.reason },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      sort: (r) => r.amount,
      cell: (r) => formatMoney(r.amount, r.currency),
    },
    { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <DashboardPage
      title="Balances"
      crumbs={[{ label: "Money" }]}
      description="Manage your balances across supported currencies. View available funds, pending settlements, and account activity."
    >
      <StatusTabs
        value={currency}
        onChange={(v) => setCurrency(v as Currency)}
        tabs={currencies.map((c) => ({ value: c, label: c }))}
      />

      <section className="flex flex-wrap items-end justify-between gap-8 py-8">
        <div className="flex flex-wrap gap-x-14 gap-y-6">
          <div>
            <p className="text-sm text-muted-foreground">Pending Balance ({currency})</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight tnum">
              {formatMoney(pending, currency)}
            </p>
            <p className="mt-1.5 text-xs text-muted-foreground">Funds received but not yet available</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Available Balance ({currency})</p>
            <p className="mt-2 text-4xl font-semibold tracking-tight tnum">
              {formatMoney(available, currency)}
            </p>
            <p className="mt-1.5 text-xs text-muted-foreground">For withdrawals and payouts</p>
          </div>
        </div>
        <div className="flex w-full max-w-xs items-center gap-2">
          <button className="btn btn-primary flex-1" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Funds
          </button>
          <button className="btn btn-outline flex-1" onClick={() => setWithdrawOpen(true)}>
            <ArrowUpRight className="h-4 w-4" />
            Withdraw
          </button>
        </div>
      </section>

      <Link
        to="/balances"
        className="mb-4 inline-flex text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        See this page in the new style →
      </Link>

      <section className="panel overflow-hidden">
        <StatusTabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "Balance History", label: "Balance History", count: history.length },
            { value: "Lien History", label: "Lien History", count: liens.length },
          ]}
        />
        {tab === "Balance History" ? (
          <>
            <DataTable
              columns={moveColumns}
              rows={history}
              rowKey={(r) => r.id}
              pageSize={10}
              loading={loading}
              headerTone="plain"
              initialSort={{ key: "date", dir: "desc" }}
              empty={
                <EmptyState
                  title="No balance movements yet"
                  description={`Posted ${currency} movements will appear here.`}
                />
              }
            />
          </>
        ) : (
          <>
            <DataTable
              columns={lienColumns}
              rows={liens}
              rowKey={(r) => r.id}
              pageSize={10}
              loading={loading}
              headerTone="plain"
              initialSort={{ key: "date", dir: "desc" }}
              empty={
                <EmptyState
                  title="No liens for this currency"
                  description={`Held or released ${currency} funds will appear here.`}
                />
              }
            />
          </>
        )}
      </section>

      <FormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        title="Add Funds"
        description={`Fund your ${currency} balance. The amount stays pending until the provider confirms it.`}
        footer={
          <>
            <button className="btn btn-outline" onClick={() => setAddOpen(false)}>Cancel</button>
            <button className="btn btn-primary" disabled={!(Number(amount) > 0)} onClick={addFunds}>
              Request funding
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Amount" hint="Demo only — nothing is charged and no money moves.">
            <input
              type="number"
              min="0"
              className="field"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field label="Funding method">
            <select className="field" value={method} onChange={(e) => setMethod(e.target.value)}>
              {["Bank transfer", "Card", "USSD"].map((m) => <option key={m}>{m}</option>)}
            </select>
          </Field>
          <DetailList
            items={[
              ["Currency", currency],
              ["Lands in", (wallets.find((a) => a.kind === "Main") ?? wallets[0])?.name ?? "—"],
              ["Status after request", "Pending until confirmed"],
            ]}
          />
        </div>
      </FormDialog>

      {withdrawOpen && <PayoutFlow onClose={() => setWithdrawOpen(false)} />}
    </DashboardPage>
  );
}
