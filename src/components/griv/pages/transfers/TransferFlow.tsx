import { useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Landmark, Users, ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccountSelect } from "@/components/griv/CurrencyLabel";
import { PayoutFlow } from "../payouts/PayoutFlow";
import { useCustomers } from "@/lib/demo/customers";
import { displayFundingInput, parseFundingInput } from "@/lib/funding-input";
import { DetailList, Field, FormDialog } from "@/components/griv/kit";
import { getAccount, holdFunds, useAccounts } from "@/lib/demo/accounts";
import { makeRef } from "@/lib/demo-store";
import { nowIso } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { transfersStore } from "@/lib/demo/transfers";
export function TransferFlow({ onClose }: { onClose: () => void }) {
  const accounts = useAccounts();
  const customers = useCustomers();
  const [transferType, setTransferType] = useState<"own" | "griv" | "external" | null>(null);
  const [tag, setTag] = useState("");
  const tagFor = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const grivUser = customers.find((c) => tagFor(c.name) === tag.trim().toLowerCase().replace(/^@/, ""));
  const [step, setStep] = useState(0);
  const [source, setSource] = useState("");
  const [destination, setDestination] = useState("");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const from = accounts.find((a) => a.id === source),
    to = accounts.find((a) => a.id === destination);
  const n = Number(amount);
  const destinationError =
    source === destination && destination
      ? "Choose a different account. Source and destination cannot be the same."
      : from && to && from.currency !== to.currency
        ? "Cross-currency transfers are not supported. Choose an account in the same currency."
        : "";
  const amountError =
    !Number.isFinite(n) || n <= 0
      ? "Enter an amount greater than zero."
      : n > (from?.available ?? 0)
        ? "Insufficient available balance."
        : Math.round(n * 100) !== n * 100 && Math.abs(Math.round(n * 100) - n * 100) > 0.00001
          ? "Use at most two decimal places."
          : "";
  const valid = transferType === "griv" ? !!from && !!grivUser && !amountError && !!reference.trim() :
    step === 0
      ? !!from
      : step === 1
        ? !!to && !destinationError
        : !amountError && !!reference.trim() && !destinationError;
  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError("");
    await new Promise((r) => setTimeout(r, 700));
    const current = getAccount(source);
    if (!current || current.available < n || !valid) {
      setError("The available balance changed. Check your amount and try again.");
      setBusy(false);
      return;
    }
    holdFunds(source, n);
    transfersStore.set((rows) => [
      {
        id: makeRef("TRF"),
        source,
        destination: transferType === "griv" ? `griv:${grivUser?.id}` : destination,
        ...(transferType === "griv" && grivUser ? { transferType: "Griv user" as const, counterparty: grivUser.name } : {}),
        amount: n,
        currency: current.currency,
        reference: reference.trim(),
        status: "Pending",
        date: nowIso(),
      },
      ...rows,
    ]);
    toast("Awaiting confirmation (demo — no money moved)");
    onClose();
  }
  if (transferType === "external") return <PayoutFlow onClose={onClose} />;
  if (!transferType) return <FormDialog open onOpenChange={(o) => { if (!o) onClose(); }} title="New transfer" description="Choose where to send money.">
    <div className="space-y-3">{([
      ["own", "Between my accounts", "Move money between your Griv balances.", ArrowLeftRight],
      ["griv", "To a Griv user", "Look up a business or person by Griv Tag.", Users],
      ["external", "To an external account", "Send to a bank or mobile-money recipient.", Landmark],
    ] as const).map(([id, title, note, Icon]) => <Button key={id} variant="outline" className="h-auto w-full justify-start whitespace-normal p-4 text-left" onClick={() => setTransferType(id)}><Icon /><span><span className="block font-semibold">{title}</span><span className="block text-xs font-normal text-muted-foreground">{note}</span></span></Button>)}</div>
  </FormDialog>;
  return (
    <FormDialog
      open
      onOpenChange={(o) => {
        if (!o && !busy) onClose();
      }}
      title="Initiate transfer"
      description={transferType === "griv" ? "Send to a Griv user. Tag lookup uses sample customers only." : "Move funds between Nova Retail’s own Griv accounts."}
      footer={
        <>
          <button
            className="btn btn-outline"
            disabled={busy}
            onClick={() => (step ? setStep(step - 1) : onClose())}
          >
            {step ? "Back" : "Cancel"}
          </button>
          <button
            className="btn btn-primary"
            disabled={!valid || busy}
            onClick={() => (step < 3 ? setStep(transferType === "griv" ? 3 : step + 1) : void confirm())}
          >
            {busy ? "Holding funds…" : step === 3 ? "Confirm transfer" : "Continue"}
            {step < 3 && <ArrowRight className="h-4 w-4" />}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex gap-2 text-xs text-muted-foreground">
          {["Source", "Destination", "Amount", "Review"].map((s, i) => (
            <span
              key={s}
              className={`flex-1 border-t-2 pt-2 ${i === step ? "border-primary font-semibold text-foreground" : "border-border"}`}
            >
              {i + 1}. {s}
            </span>
          ))}
        </div>
        {step === 0 && (
          <Field
            label="Source account"
            htmlFor="transfer-source"
            hint="Only available funds can be transferred."
          >
            <AccountSelect id="transfer-source" value={source} onChange={setSource} accounts={accounts} placeholder="Select source account" available />
          </Field>
        )}
        {step === 1 && (
          <Field
            label="Destination account"
            htmlFor="transfer-destination"
            {...(destinationError
              ? { error: destinationError }
              : { hint: "Internal Griv accounts only. External recipients belong in Payouts." })}
          >
            <AccountSelect id="transfer-destination" value={destination} onChange={setDestination} accounts={accounts} placeholder="Select destination account" />
          </Field>
        )}
        {(step === 2 || (transferType === "griv" && step === 0)) && (
          <>
            {transferType === "griv" && <Field label="Griv Tag" htmlFor="transfer-tag" hint={`Sample: @${tagFor(customers[0]?.name ?? "")}`}>
              <input id="transfer-tag" className="field" value={tag} onChange={(e) => setTag(e.target.value)} />
              {tag && <p className={grivUser ? "mt-2 text-sm text-credit" : "mt-2 text-sm text-destructive"}>{grivUser ? `✓ ${grivUser.name} · Verified (simulated)` : "No Griv account found"}</p>}
            </Field>}
            <Field
              label={`Amount (${from?.currency})`}
              htmlFor="transfer-amount"
              {...(amount
                ? { error: amountError }
                : { hint: "Enter an amount greater than zero." })}
            >
              <input
                id="transfer-amount"
                className="field"
                inputMode="decimal"
                value={displayFundingInput(amount)}
                onChange={(e) => setAmount(parseFundingInput(e.target.value))}
              />
            </Field>
            <Field
              label="Reference"
              htmlFor="transfer-reference"
              {...(!reference.trim() ? { error: "A reference is required." } : {})}
            >
              <input
                id="transfer-reference"
                className="field"
                maxLength={120}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="e.g. October payroll funding"
              />
            </Field>
          </>
        )}
        {step === 3 && (
          <>
            <DetailList
              items={[
                ["From", from?.name],
                ["To", transferType === "griv" ? grivUser?.name : to?.name],
                ["Amount", formatMoney(n, from?.currency)],
                ["Reference", reference],
                ["Fee", formatMoney(0, from?.currency)],
              ]}
            />
            <p className="rounded-lg bg-highlight p-3 text-sm text-highlight-foreground">
              Confirmation places a demo hold on your source balance. Awaiting provider confirmation
              — no money will be moved.
            </p>
          </>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </FormDialog>
  );
}
