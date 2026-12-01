import { VIRTUAL_ACCOUNTS } from "@/lib/demo/virtual-accounts";
import { Button } from "@/components/ui/button";

export function AccountAccessPicker({ value, onChange }: { value: string[] | "all"; onChange: (v: string[] | "all") => void }) {
  return <fieldset className="space-y-2"><legend className="mb-2 text-sm font-semibold">Account access</legend>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={value === "all"} onChange={(e) => onChange(e.target.checked ? "all" : [])} />All accounts</label>
    <div className="max-h-44 space-y-2 overflow-y-auto rounded-md border p-3">{VIRTUAL_ACCOUNTS.filter((a) => a.status === "Active").map((a) => <label key={a.id} className="flex items-start gap-2 text-sm"><input type="checkbox" checked={value === "all" || value.includes(a.id)} onChange={(e) => onChange(e.target.checked ? [...(value === "all" ? [] : value), a.id] : (value === "all" ? VIRTUAL_ACCOUNTS.map((x) => x.id) : value).filter((id) => id !== a.id))} /><span>{a.name}<span className="block text-xs text-muted-foreground">{a.bank} · {a.number}</span></span></label>)}</div>
    <Button variant="ghost" size="sm" onClick={() => onChange([])}>Clear selection</Button>
  </fieldset>;
}