import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormDialog } from "@/components/griv/kit";
import { useMembers } from "@/lib/demo/settings/access";
import { logAudit } from "@/lib/demo/settings/activity";
import { formatMoney } from "@/lib/money";

export type TillStaff = { id: string; name: string; role: "Sales rep" | "Supervisor"; till: string };
export function StaffControls({ staff, onStaff, salesTotal }: { staff: TillStaff | null; onStaff: (s: TillStaff | null) => void; salesTotal: number }) {
  const members = useMembers().filter((m) => m.status === "Active");
  const [open, setOpen] = useState(false);
  const [id, setId] = useState(members[0]?.id ?? "");
  const [role, setRole] = useState<TillStaff["role"]>("Sales rep");
  const [till, setTill] = useState("Till 1");
  const [starting, setStarting] = useState("");
  const [counted, setCounted] = useState("");
  const [shift, setShift] = useState<number | null>(null);
  return <><div className="flex flex-wrap items-center gap-2">
    <Button variant="outline" size="sm" onClick={() => setOpen(true)}>{staff ? `${staff.name} · ${staff.role}` : "Choose staff preview"}</Button>
    {staff && <Button variant="ghost" size="sm" onClick={() => onStaff(null)}>Lock till</Button>}
    <span className="text-xs text-muted-foreground">{shift === null ? "Shift closed" : `${till} · Shift open`}</span>
  </div>
  <FormDialog open={open} onOpenChange={setOpen} title="Staff & shift preview" description="Prototype only: no staff PIN is collected or authenticated. Griv’s backend must verify staff codes, PINs and approvals.">
    <div className="space-y-4">
      <Field label="Staff member" htmlFor="pos-staff"><select id="pos-staff" className="field" value={id} onChange={(e) => setId(e.target.value)}>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
      <Field label="Till role" htmlFor="pos-role"><select id="pos-role" className="field" value={role} onChange={(e) => setRole(e.target.value as TillStaff["role"])}><option>Sales rep</option><option>Supervisor</option></select></Field>
      <Field label="Till" htmlFor="pos-till"><input id="pos-till" className="field" value={till} onChange={(e) => setTill(e.target.value)} /></Field>
      <Button onClick={() => { const m = members.find((x) => x.id === id); if (!m) return; onStaff({ id: m.id, name: m.name, role, till }); logAudit("POS staff preview selected", "POS", till, { after: { Staff: m.name, Role: role } }); setOpen(false); }}>Open staff preview</Button>
      <div className="space-y-3 border-t pt-4">
        {shift === null ? <><Field label="Starting cash" htmlFor="pos-starting"><input id="pos-starting" className="field" inputMode="decimal" value={starting} onChange={(e) => setStarting(e.target.value)} /></Field><Button variant="outline" disabled={!staff || !starting || Number(starting) < 0 || !Number.isFinite(Number(starting))} onClick={() => { setShift(Number(starting)); logAudit("POS shift opened", "POS", till); }}>Open shift</Button></>
          : <><p className="text-sm">Expected cash: {formatMoney(shift + salesTotal)}</p><Field label="Closing cash count" htmlFor="pos-counted"><input id="pos-counted" className="field" inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value)} /></Field><p className="text-sm">Variance: {formatMoney((Number(counted) || 0) - shift - salesTotal)}</p><Button variant="outline" disabled={!counted || !Number.isFinite(Number(counted))} onClick={() => { logAudit("POS shift closed", "POS", till, { after: { Variance: formatMoney(Number(counted) - shift - salesTotal) } }); setShift(null); }}>Close shift</Button></>}
      </div>
    </div>
  </FormDialog></>;
}