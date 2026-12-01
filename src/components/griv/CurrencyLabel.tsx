import { NG, US, GH, KE, ZA } from "country-flag-icons/react/3x2";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Currency } from "@/lib/money";
import { formatMoney } from "@/lib/money";
import type { BalanceAccount } from "@/lib/demo/accounts";

const FLAGS = { NGN: NG, USD: US, GHS: GH, KES: KE, ZAR: ZA };
const NAMES = { NGN: "Nigerian naira", USD: "US dollar", GHS: "Ghanaian cedi", KES: "Kenyan shilling", ZAR: "South African rand" };

export function CurrencyLabel({ currency, full = false }: { currency: Currency; full?: boolean }) {
  const Flag = FLAGS[currency];
  return <span className="inline-flex items-center gap-2 whitespace-nowrap"><Flag className="h-3.5 w-5 shrink-0 rounded-sm" aria-label={NAMES[currency]} />{currency}{full ? ` · ${NAMES[currency]}` : ""}</span>;
}

export function AccountSelect({ id, value, onChange, accounts, placeholder, available = false }: {
  id: string; value: string; onChange: (value: string) => void; accounts: BalanceAccount[]; placeholder: string; available?: boolean;
}) {
  return <Select value={value} onValueChange={onChange}>
    <SelectTrigger id={id} className="h-11 bg-card shadow-none"><SelectValue placeholder={placeholder} /></SelectTrigger>
    <SelectContent>{accounts.map((a) => <SelectItem key={a.id} value={a.id} textValue={`${a.name} ${a.currency}`} className="py-3">
      <span className="inline-flex flex-wrap items-center gap-2"><CurrencyLabel currency={a.currency} /><span>{a.name}</span>{available && <span className="text-xs text-muted-foreground">{formatMoney(a.available, a.currency)} available</span>}</span>
    </SelectItem>)}</SelectContent>
  </Select>;
}