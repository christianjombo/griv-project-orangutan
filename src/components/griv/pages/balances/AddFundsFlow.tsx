import { useState } from "react";
import { CreditCard, Landmark, Wallet, Clock3 } from "lucide-react";
import { CopyButton, Field, FormDialog, StatusBadge } from "@/components/griv/kit";
import { Button } from "@/components/ui/button";
import { VIRTUAL_ACCOUNTS } from "@/lib/demo/virtual-accounts";
import { makeRef } from "@/lib/demo-store";
import { currencySymbol, formatMoney, type Currency } from "@/lib/money";
import { displayFundingInput, parseFundingInput } from "@/lib/funding-input";

type Method = "Bank transfer" | "Card" | "Crypto";

export function AddFundsFlow({ currency, walletName, onClose, onSent }: {
  currency: Currency;
  walletName: string;
  onClose: () => void;
  onSent: (amount: number) => void;
}) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<Method>("Bank transfer");
  const [step, setStep] = useState<"details" | "payment" | "pending">("details");
  const [reference] = useState(() => makeRef("GRV-FUND"));
  const receiving = VIRTUAL_ACCOUNTS.find((a) => a.type === "Dedicated" && a.status === "Active" && a.currency === currency);
  const n = Number(amount);
  const valid = Number.isFinite(n) && n > 0 && (method !== "Bank transfer" || !!receiving);
  const exactAmount = formatMoney(n || 0, currency);

  function sent() {
    if (!valid || step === "pending") return;
    onSent(n);
    setStep("pending");
  }

  const copyRows = receiving ? [
    ["Bank", receiving.bank],
    ["Account name", `Griv / ${receiving.assignment}`],
    ["Account number", receiving.number],
    ["Exact amount", exactAmount],
    ["Payment reference", reference],
  ] : [];

  return (
    <FormDialog open onOpenChange={(open) => { if (!open) onClose(); }} title="Add Funds"
      description={step === "pending" ? "Awaiting payment confirmation." : `Fund your ${currency} balance by ${method.toLowerCase()}.`}
      footer={step === "pending" ? <Button onClick={onClose}>Done</Button> : <>
        <Button variant="outline" onClick={() => step === "payment" ? setStep("details") : onClose()}>{step === "payment" ? "Back" : "Cancel"}</Button>
        <Button disabled={!valid} onClick={() => method === "Bank transfer" || step === "payment" ? sent() : setStep("payment")}>
          {method === "Bank transfer" ? "I’ve sent the money" : step === "payment" ? "Simulate payment submission" : "Continue to payment"}
        </Button>
      </>}
    >
      <div className="space-y-5">
        {step === "details" && <>
          <Field label="Amount" htmlFor="funding-amount">
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-medium">{currencySymbol(currency)}</span>
              <input id="funding-amount" className="field pl-12 tnum" inputMode="decimal" autoComplete="off" placeholder="0.00"
                value={displayFundingInput(amount)} onChange={(e) => setAmount(parseFundingInput(e.target.value))} />
            </div>
          </Field>
          <Field label="Funding method" htmlFor="funding-method">
            <select id="funding-method" className="field" value={method} onChange={(e) => setMethod(e.target.value as Method)}>
              {(["Bank transfer", "Card", "Crypto"] as const).map((m) => <option key={m}>{m}</option>)}
            </select>
          </Field>
          {method === "Bank transfer" && (receiving ? <>
            <p className="text-sm">Transfer exactly this amount from your banking app using the payment reference below.</p>
            <p className="text-xs text-muted-foreground">Fictional receiving account — do not send real money.</p>
            <dl className="divide-y rounded-md border px-3">
              {copyRows.map(([label, value]) => <div key={label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-3">
                <div className="min-w-0 sm:flex sm:items-center sm:justify-between sm:gap-3">
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="break-words text-sm font-semibold tnum sm:text-right">{value}</dd>
                </div>
                <CopyButton value={value ?? ""} label={`Copy ${label?.toLowerCase()}`} iconOnly />
              </div>)}
            </dl>
          </> : <p role="alert" className="text-sm text-muted-foreground">No receiving account is available for {currency}. Choose another funding method.</p>)}
          {method !== "Bank transfer" && <div className="flex items-center gap-3 border-t pt-4">
            {method === "Card" ? <CreditCard className="h-5 w-5 text-primary" /> : <Wallet className="h-5 w-5 text-primary" />}
            <span className="text-sm">{method === "Card" ? "Card payment" : "Crypto payment"} · {walletName}</span>
          </div>}
        </>}
        {step === "payment" && <>
          <div className="flex items-center gap-3">
            {method === "Card" ? <CreditCard className="h-6 w-6 text-primary" /> : <Wallet className="h-6 w-6 text-primary" />}
            <h2 className="font-semibold">{method === "Card" ? "Card payment" : "Crypto payment"}</h2>
          </div>
          <p className="text-3xl font-semibold tnum">{exactAmount}</p>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Receiving balance</dt><dd>{walletName}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Reference</dt><dd className="break-all text-right">{reference}</dd></div>
          </dl>
          {method === "Card" ? <p className="rounded-md bg-muted p-4 text-sm">Simulated card checkout. No card details are collected or charged; a connected payment provider will handle card entry and verification.</p>
            : <p className="rounded-md bg-muted p-4 text-sm">Simulated crypto checkout. No wallet address or exchange quote is issued; a connected provider will supply the asset, network, exact crypto amount and payment address.</p>}
        </>}
        {step === "pending" && <>
          <div className="flex items-center gap-3"><Clock3 className="h-6 w-6 text-muted-foreground" /><StatusBadge status="Pending" /></div>
          <p className="text-3xl font-semibold tnum">{exactAmount}</p>
          <p className="text-sm">{method === "Bank transfer" ? "You’ve marked this transfer as sent. Awaiting bank confirmation." : "Payment submitted in the simulator. Awaiting provider confirmation."}</p>
          <div className="flex items-center justify-between gap-3 text-sm"><span className="break-all font-medium">{reference}</span><CopyButton value={reference} iconOnly label="Copy payment reference" /></div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><Landmark className="h-4 w-4" />{walletName}</div>
          <p className="text-xs text-muted-foreground">Simulated funding only. Available funds are unchanged; no real payment was received.</p>
        </>}
      </div>
    </FormDialog>
  );
}