import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CopyButton, DetailList, Field, FormDialog, StatusBadge } from "@/components/griv/kit";
import { AccountSelect } from "@/components/griv/CurrencyLabel";
import { currencySymbol } from "@/lib/money";
import { displayFundingInput, parseFundingInput } from "@/lib/funding-input";
import { getAccount, holdFunds, useAccounts } from "@/lib/demo/accounts";
import { BANKS, payoutFee, payoutsStore, recipientStore, type Recipient } from "@/lib/demo/payouts";
import { makeRef } from "@/lib/demo-store";
import { DEMO_TODAY, nowIso } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { Plus, Landmark } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";

const bankLogos: Record<string, string> = {
  "Access Bank": "/brand/banks/access.png",
  GTBank: "/brand/banks/gtbank.png",
  "Zenith Bank": "/brand/banks/zenith.png",
  "First Bank": "/brand/banks/firstbank.png",
  UBA: "/brand/banks/uba.png",
  Moniepoint: "/brand/banks/moniepoint.png",
};

function BankLogo({ bank }: { bank: string }) {
  const logo = bankLogos[bank];
  return logo ? (
    <img src={logo} alt="" className="h-7 w-7 shrink-0 rounded-sm object-contain" />
  ) : (
    <Landmark className="h-7 w-7 shrink-0 text-muted-foreground" aria-hidden="true" />
  );
}

export function PayoutFlow({ onClose }: { onClose: () => void }) {
  const recipients = recipientStore.use(),
    accounts = useAccounts();
  const [step, setStep] = useState(0),
    [recipientId, setRecipientId] = useState(""),
    [bank, setBank] = useState(""),
    [account, setAccount] = useState(""),
    [resolved, setResolved] = useState(""),
    [lookup, setLookup] = useState(false),
    [lookupError, setLookupError] = useState(""),
    [saveRecipient, setSaveRecipient] = useState(true),
    [source, setSource] = useState(""),
    [amount, setAmount] = useState(""),
    [narration, setNarration] = useState(""),
    [schedule, setSchedule] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [requestId, setRequestId] = useState(() => makeRef("PAY"));
  const [restored, setRestored] = useState(false);
  const isNew = recipientId === "new";
  const recipient: Recipient | undefined =
    isNew && resolved
      ? { id: "new", name: resolved, bank, account, currency: "NGN", channel: "Bank transfer" }
      : recipients.find((r) => r.id === recipientId);
  const from = accounts.find((a) => a.id === source);
  const n = Number(amount),
    fee = payoutFee(n, recipient?.currency),
    total = Math.round((n + fee) * 100) / 100;
  const amountError =
    !Number.isFinite(n) || n <= 0
      ? "Enter an amount greater than zero."
      : !/^[0-9]+(\.[0-9]{1,2})?$/.test(amount)
        ? "Use at most two decimal places."
        : from && total > from.available
          ? "Insufficient available balance, including fees."
          : "";
  const scheduleError =
    schedule && schedule <= DEMO_TODAY.toISOString().slice(0, 10)
      ? "Choose a date after 22 October 2026 (demo today)."
      : "";
  const valid =
       !!recipient &&
        !!from &&
        from.currency === recipient.currency &&
        !amountError &&
        !!narration.trim() &&
        !scheduleError;
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("griv-payout-draft");
      if (raw) {
        const d = JSON.parse(raw);
        setRecipientId(d.recipientId ?? ""); setBank(d.bank ?? ""); setAccount(d.account ?? "");
        setSource(d.source ?? ""); setAmount(d.amount ?? ""); setNarration(d.narration ?? "");
        setSchedule(d.schedule ?? ""); setSaveRecipient(d.saveRecipient !== false);
        if (typeof d.requestId === "string") setRequestId(d.requestId);
      }
    } catch { /* Ignore invalid prototype drafts. */ }
    setRestored(true);
  }, []);
  useEffect(() => {
    if (!restored || step === 2) return;
    sessionStorage.setItem("griv-payout-draft", JSON.stringify({ recipientId, bank, account, source, amount, narration, schedule, saveRecipient, requestId }));
  }, [restored, step, recipientId, bank, account, source, amount, narration, schedule, saveRecipient, requestId]);
  // Simulated name enquiry: runs automatically once bank + 10 digits are present.
  useEffect(() => {
    if (!isNew || !bank || !/^\d{10}$/.test(account)) return;
    let cancelled = false;
    setLookup(true);
    setResolved("");
    setLookupError("");
    const t = setTimeout(() => {
      if (cancelled) return;
      if (account.startsWith("000") || account.endsWith("0000")) {
        setLookupError("Account not found");
      } else {
        const names = ["TOLU ADEYEMI", "CHIOMA OKAFOR", "IBRAHIM BELLO", "NGOZI EZE", "EMEKA NWOSU", "AMINA YUSUF", "SEUN BALOGUN", "FUNKE ADEBAYO"];
        const sum = account.split("").reduce((a, d) => a + Number(d), 0);
        setResolved(names[sum % names.length] ?? "TOLU ADEYEMI");
      }
      setLookup(false);
    }, 700);
    return () => {
      cancelled = true;
      clearTimeout(t);
      setLookup(false);
    };
  }, [isNew, bank, account]);
  async function confirm() {
    if (busy || !valid || !recipient) return;
    if (payoutsStore.get().some((p) => p.id === requestId)) { setStep(2); return; }
    setBusy(true);
    setError("");
    await new Promise((r) => setTimeout(r, 700));
    const current = getAccount(source);
    if (!current || current.currency !== recipient.currency || current.available < total) {
      setError("Insufficient available funds. Go back and choose a funded account.");
      setBusy(false);
      return;
    }
    let target = recipient;
    if (isNew) {
      target = { ...recipient, id: makeRef("REC") };
      if (saveRecipient) recipientStore.set((r) => [...r, target]);
    }
    holdFunds(source, total);
    payoutsStore.set((rows) => [
      {
        id: requestId,
        recipient: target,
        source,
        amount: n,
        fee,
        currency: target.currency,
        status: "Pending",
        date: nowIso(),
        narration: narration.trim(),
        ...(schedule ? { schedule } : {}),
      },
      ...rows,
    ]);
    toast("Awaiting provider confirmation (demo — nothing was sent)");
    sessionStorage.removeItem("griv-payout-draft");
    setStep(2);
    setBusy(false);
  }
  return (
    <FormDialog
      open
      onOpenChange={(o) => {
        if (!o && !busy && !lookup) onClose();
      }}
      title="Create payout"
      description="Pay an external recipient. All verification and payments are simulated."
      footer={step === 2 ? <button className="btn btn-primary" onClick={onClose}>Done</button> :
        <>
          <button
            className="btn btn-outline"
            disabled={busy || lookup}
            onClick={() => (step ? setStep(step - 1) : onClose())}
          >
            {step ? "Back" : "Cancel"}
          </button>
          <button
            className="btn btn-primary"
            disabled={!valid || busy || lookup}
            onClick={() => (step === 0 ? setStep(1) : void confirm())}
          >
            {busy ? "Holding funds…" : step === 1 ? "Confirm payout" : "Review payout"}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <p className="label-caps">
          Step {step + 1} of 3 · {["Details", "Review & confirm", "Pending receipt"][step]}
        </p>
        {step === 0 && (
          <>
            <Field label="Recipient" htmlFor="payout-recipient">
              <Select
                value={recipientId}
                onValueChange={(value) => {
                  setRecipientId(value);
                  setSource("");
                }}
              >
                <SelectTrigger id="payout-recipient" className="h-11 bg-card text-[0.9375rem] shadow-none focus:border-primary">
                  <SelectValue placeholder="Choose recipient" />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  <SelectItem value="new" className="py-3 font-semibold text-primary focus:text-primary">
                    <span className="flex items-center gap-2"><Plus className="h-4 w-4" />Add new recipient</span>
                  </SelectItem>
                  <SelectSeparator />
                  {recipients.map((r) => (
                    <SelectItem key={r.id} value={r.id} textValue={`${r.name} ${r.bank}`} className="border-b border-border py-3 last:border-0">
                      <span className="flex items-center gap-3">
                        <BankLogo bank={r.bank} />
                        <span className="whitespace-normal">{r.name} · {r.bank}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            {isNew && (
              <>
                <Field label="Bank" htmlFor="recipient-bank">
                  <Select
                    value={bank}
                    onValueChange={(value) => {
                      setBank(value);
                      setResolved("");
                      setLookupError("");
                    }}
                  >
                    <SelectTrigger id="recipient-bank" className="h-11 bg-card text-[0.9375rem] shadow-none">
                      <SelectValue placeholder="Select bank" />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {BANKS.map((b) => (
                        <SelectItem key={b} value={b} textValue={b} className="py-3">
                          <span className="flex items-center gap-3"><BankLogo bank={b} />{b}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field
                  label="Account number (NUBAN)"
                  htmlFor="recipient-account"
                  {...(account && !/^\d{10}$/.test(account)
                    ? { error: "Enter exactly 10 digits." }
                    : { hint: "Fictional details only. Name lookup is simulated." })}
                >
                  <input
                    id="recipient-account"
                    className="field"
                    inputMode="numeric"
                    maxLength={10}
                    value={account}
                    onChange={(e) => {
                      setAccount(e.target.value.replace(/\D/g, "").slice(0, 10));
                      setResolved("");
                      setLookupError("");
                    }}
                  />
                </Field>
                {lookup && (
                  <p className="text-sm text-muted-foreground">Verifying account…</p>
                )}
                {resolved && !lookup && (
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-success p-4 text-success-foreground">
                    <div>
                      <p className="font-semibold">{resolved}</p>
                      <p className="text-xs">
                        {bank} · {account}
                      </p>
                    </div>
                    <span className="text-xs font-semibold">✓ Verified</span>
                  </div>
                )}
                {lookupError && !lookup && (
                  <div role="alert" className="rounded-lg bg-destructive/10 p-4 text-destructive">
                    <p className="font-semibold">Account not found</p>
                    <p className="text-xs">Check the bank and account number and try again.</p>
                  </div>
                )}
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={saveRecipient}
                    onChange={(e) => setSaveRecipient(e.target.checked)}
                  />
                  Save this recipient for next time
                </label>
              </>
            )}
            {!isNew && recipient && (
              <DetailList
                items={[
                  ["Recipient", recipient.name],
                  ["Bank / channel", `${recipient.bank} · ${recipient.channel}`],
                  ["Account", recipient.account],
                  ["Currency", recipient.currency],
                ]}
              />
            )}
          </>
        )}
        {step === 0 && (
          <>
            <Field label="Pay from" htmlFor="payout-source">
              <AccountSelect id="payout-source" value={source} onChange={setSource} accounts={accounts.filter((a) => a.currency === (recipient?.currency ?? "NGN"))} placeholder="Select funding account" available />
            </Field>
            <Field
              label={`Amount (${recipient?.currency})`}
              htmlFor="payout-amount"
              {...(amountError && amount
                ? { error: amountError }
                : { hint: "Fees are added to the payout amount." })}
            >
              <div className="relative"><span className="absolute inset-y-0 left-3 flex items-center">{currencySymbol(from?.currency ?? recipient?.currency ?? "NGN")}</span><input
                id="payout-amount"
                className="field pl-12 tnum"
                inputMode="decimal"
                value={displayFundingInput(amount)}
                onChange={(e) => setAmount(parseFundingInput(e.target.value))}
              /></div>
            </Field>
            <div className="flex flex-wrap justify-between gap-2 text-sm tnum"><span>Fee {formatMoney(fee, from?.currency)}</span><span className="font-semibold">Total {formatMoney(total, from?.currency)}</span></div>
            <Field
              label="Narration"
              htmlFor="payout-narration"
              {...(!narration.trim() ? { error: "Narration is required." } : {})}
            >
              <input
                id="payout-narration"
                className="field"
                value={narration}
                maxLength={120}
                onChange={(e) => setNarration(e.target.value)}
                placeholder="e.g. Delivery partner settlement"
              />
            </Field>
            <Field
              label="Schedule date"
              optional
              htmlFor="payout-schedule"
              {...(scheduleError
                ? { error: scheduleError }
                : {
                    hint: "Demo today is 22 Oct 2026. Scheduled requests remain Pending until confirmed.",
                  })}
            >
              <input
                id="payout-schedule"
                className="field"
                type="date"
                min="2026-10-23"
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
              />
            </Field>
          </>
        )}
        {step === 1 && (
          <>
            <DetailList
              items={[
                ["Recipient", recipient?.name],
                ["Bank / channel", recipient?.bank],
                ["Account", recipient?.account],
                ["From", from?.name],
                ["Amount", formatMoney(n, recipient?.currency)],
                ["Fee", formatMoney(fee, recipient?.currency)],
                ["Total hold", formatMoney(total, recipient?.currency)],
                ["Narration", narration],
                ["Schedule", schedule || "Immediately after confirmation"],
              ]}
            />
            <p className="rounded-lg bg-highlight p-3 text-sm text-highlight-foreground">
              A demo hold will reserve the total. This request stays Pending — no payment is sent to
              a bank or mobile money provider.
            </p>
          </>
        )}
        {step === 2 && <div className="space-y-4"><StatusBadge status="Pending" /><p className="text-3xl font-semibold tnum">{formatMoney(n, recipient?.currency)}</p><p className="text-sm">Payout to {recipient?.name} is awaiting provider confirmation. No real payment was sent.</p><div className="flex items-center justify-between gap-3"><span className="font-medium">{requestId}</span><CopyButton value={requestId} /></div><button className="btn btn-outline" onClick={() => window.print()}>Print receipt</button></div>}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </FormDialog>
  );
}
