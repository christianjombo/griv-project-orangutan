import { useState } from "react";
import { UserPlus, Check, Pause, Play, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePlatform } from "@/lib/sim/rebuild/store";
import { canManage, type Role } from "@/lib/sim/rebuild/model";
import { useAccountSession, useWorkspaceMode } from "@/lib/account/auth";
import {
  createAccountInvitation,
  revokeAccountInvitation,
  toggleAccountMembershipStatus,
  useAccountWorkspace,
} from "@/lib/account/workspace";
import { PageTitle, Restricted } from "./Shell";
import { Field } from "./Register";
export function Workforce() {
  const [state, update] = usePlatform();
  const { mode, isAuthenticated } = useWorkspaceMode();
  const { data: session } = useAccountSession();
  const account = useAccountWorkspace();
  const isAccount = mode === "account" && isAuthenticated;
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("employee");
  const [operationIds, setOperations] = useState<string[]>([]);
  const [error, setError] = useState("");

  if (isAccount) {
    if (!account.canManageBusiness || !account.activeBusiness || !session?.user) {
      return <Restricted />;
    }
    const biz = account.activeBusiness;
    const ops = account.operations.filter((o) => o.business_id === biz.id);
    const members = account.memberships.filter((m) => m.business_id === biz.id);
    const invites = account.invitations.filter((i) => i.business_id === biz.id);

    return (
      <>
        <PageTitle
          eyebrow="ACCOUNT WORKFORCE"
          title="People & access"
          description="Invite team members to specific operations. Invited employees sign in and accept directly without registering a business."
          action={
            <Button onClick={() => { setError(""); setOpen(true); }}>
              <UserPlus />
              Invite a person
            </Button>
          }
        />
        <div className="mb-6 flex gap-3 border-y py-4">
          <ShieldCheck className="size-5 shrink-0 text-primary" />
          <p className="text-sm text-muted-foreground">
            Invitations are saved to Lovable Cloud and enforced by scoped database permissions.
            Outbound invitation emails are not configured yet—have the invited person sign in with
            their invited email and open <strong>/invitations</strong>.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="border-b text-xs text-muted-foreground">
              <tr>
                {["Person", "Role", "Assigned operations", "Status", "Actions"].map((h) => (
                  <th key={h} className="py-3 pr-5 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id} className="border-b">
                  <td className="py-4 pr-5">
                    <p className="font-medium">{m.display_name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{m.email}</p>
                  </td>
                  <td className="pr-5 capitalize">{m.role}</td>
                  <td className="pr-5 text-xs">
                    {m.role === "owner" || m.role === "manager"
                      ? "All business operations"
                      : m.operation_ids
                          .map((id) => ops.find((o) => o.id === id)?.name)
                          .filter(Boolean)
                          .join(", ") || "No operations assigned"}
                  </td>
                  <td className="pr-5">
                    <span
                      className={`rounded-md px-2 py-1 text-xs ${m.status === "Active" ? "bg-success/40 text-success-foreground" : "bg-muted text-muted-foreground"}`}
                    >
                      {m.status}
                    </span>
                  </td>
                  <td>
                    {m.role !== "owner" && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`${m.status === "Suspended" ? "Restore" : "Suspend"} ${m.display_name}`}
                        onClick={() =>
                          void toggleAccountMembershipStatus(
                            m.id,
                            m.status === "Suspended" ? "Active" : "Suspended",
                          ).then(account.refresh)
                        }
                      >
                        {m.status === "Suspended" ? <Play /> : <Pause />}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {invites
                .filter((inv) => inv.status === "Invited")
                .map((inv) => (
                  <tr key={inv.id} className="border-b">
                    <td className="py-4 pr-5">
                      <p className="font-medium">{inv.invitee_name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{inv.invitee_email}</p>
                    </td>
                    <td className="pr-5 capitalize">{inv.role}</td>
                    <td className="pr-5 text-xs">
                      {inv.operation_ids
                        .map((id) => ops.find((o) => o.id === id)?.name)
                        .filter(Boolean)
                        .join(", ") || "None"}
                    </td>
                    <td className="pr-5">
                      <span className="rounded-md bg-highlight/60 px-2 py-1 text-xs">Invited</span>
                    </td>
                    <td>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void revokeAccountInvitation(inv.id).then(account.refresh)}
                      >
                        <X className="size-3.5" />
                        Revoke
                      </Button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogTitle>Invite a person to {biz.name}</DialogTitle>
            <DialogDescription>
              Create a persisted invitation scoped to selected operations. They accept from
              /invitations after signing in with this email.
            </DialogDescription>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                setError("");
                if (!name.trim() || !/\S+@\S+\.\S+/.test(email) || !operationIds.length) {
                  setError("Enter a name, valid email, and at least one operation.");
                  return;
                }
                void createAccountInvitation({
                  businessId: biz.id,
                  invitedByUserId: session.user!.id,
                  inviteeName: name,
                  inviteeEmail: email,
                  role: role === "owner" ? "manager" : role,
                  operationIds,
                })
                  .then(async () => {
                    await account.refresh();
                    setOpen(false);
                    setName("");
                    setEmail("");
                    setOperations([]);
                  })
                  .catch((err) => setError(err instanceof Error ? err.message : "Invite failed."));
              }}
            >
              <Field label="Full name">
                <input required className="field" value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label="Email">
                <input required type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <Field label="Role">
                <select className="field" value={role} onChange={(e) => setRole(e.target.value as Role)}>
                  <option value="employee">Operational employee</option>
                  <option value="manager">Business manager</option>
                  <option value="developer">Developer</option>
                </select>
              </Field>
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Assigned operations</legend>
                {ops.map((o) => (
                  <label key={o.id} className="flex items-center gap-3 py-2 text-sm">
                    <input
                      type="checkbox"
                      checked={operationIds.includes(o.id)}
                      onChange={(e) =>
                        setOperations((ids) =>
                          e.target.checked ? [...ids, o.id] : ids.filter((id) => id !== o.id),
                        )
                      }
                    />
                    {o.name}
                  </label>
                ))}
              </fieldset>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" disabled={!operationIds.length}>
                <UserPlus />
                Create invitation
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  if (!canManage(state)) return <Restricted />;
  const assignments = state.assignments.filter((a) => a.businessId === state.activeBusinessId);
  const operations = state.operations.filter((o) => o.businessId === state.activeBusinessId);
  return (
    <>
      <PageTitle
        eyebrow="WORKFORCE"
        title="People & access"
        description="One identity. The right responsibilities, in the right operations."
        action={
          <Button onClick={() => setOpen(true)}>
            <UserPlus />
            Invite a person
          </Button>
        }
      />
      <div className="mb-6 flex gap-3 border-y py-4">
        <ShieldCheck className="size-5 shrink-0 text-primary" />
        <p className="text-sm text-muted-foreground">
          Training assignments only. Invitations are not emailed and permissions are not production
          authorization.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] text-left text-sm">
          <thead className="border-b text-xs text-muted-foreground">
            <tr>
              {["Person", "Job function", "Operations", "Status", "Actions"].map((h) => (
                <th key={h} className="py-3 pr-5 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {assignments.map((a) => (
              <tr key={a.id} className="border-b">
                <td className="py-5 pr-5">
                  <p className="font-medium">{a.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{a.email}</p>
                </td>
                <td className="pr-5 capitalize">{a.role}</td>
                <td className="pr-5 text-xs">
                  {a.operationIds
                    .map((id) => operations.find((o) => o.id === id)?.name)
                    .filter(Boolean)
                    .join(", ") || "No operations assigned"}
                </td>
                <td className="pr-5">
                  <span
                    className={`rounded-md px-2 py-1 text-xs ${a.status === "Active" ? "bg-success/40 text-success-foreground" : "bg-muted text-muted-foreground"}`}
                  >
                    {a.status}
                  </span>
                </td>
                <td>
                  <div className="flex gap-2">
                    {a.status === "Invited" ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          update((s) => ({
                            ...s,
                            assignments: s.assignments.map((p) =>
                              p.id === a.id ? { ...p, status: "Active" } : p,
                            ),
                            notices: [`${a.name} accepted the simulated invitation.`, ...s.notices],
                          }))
                        }
                      >
                        <Check />
                        Simulate acceptance
                      </Button>
                    ) : (
                      a.role !== "owner" && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`${a.status === "Suspended" ? "Restore" : "Suspend"} ${a.name}`}
                          onClick={() =>
                            update((s) => ({
                              ...s,
                              assignments: s.assignments.map((p) =>
                                p.id === a.id
                                  ? {
                                      ...p,
                                      status: a.status === "Suspended" ? "Active" : "Suspended",
                                    }
                                  : p,
                              ),
                            }))
                          }
                        >
                          {a.status === "Suspended" ? <Play /> : <Pause />}
                        </Button>
                      )
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section className="mt-9">
        <h2 className="text-xl font-semibold">Assignment permissions</h2>
        <div className="mt-5 grid gap-5 md:grid-cols-3">
          {[
            [
              "Owner",
              "Manage business structure, feature requests and team assignments. Financial controls still apply.",
            ],
            ["Manager", "Configure operations, invite staff and submit activation requests."],
            [
              "Employee",
              "Access only explicitly assigned operations. No feature activation or developer administration.",
            ],
          ].map(([title, description]) => (
            <div key={title} className="border-l-2 border-primary pl-4">
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{description}</p>
            </div>
          ))}
        </div>
      </section>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>Invite a person</DialogTitle>
          <DialogDescription>
            Create a simulated invitation with explicit operation assignments.
          </DialogDescription>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim() || !/\S+@\S+\.\S+/.test(email) || !operationIds.length) return;
              update((s) => ({
                ...s,
                assignments: [
                  ...s.assignments,
                  {
                    id: crypto.randomUUID(),
                    name,
                    email,
                    role,
                    operationIds,
                    businessId: s.activeBusinessId,
                    status: "Invited",
                  },
                ],
              }));
              setOpen(false);
              setName("");
              setEmail("");
              setOperations([]);
            }}
          >
            <Field label="Full name">
              <input
                required
                className="field"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field label="Email">
              <input
                required
                type="email"
                className="field"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field label="Job function">
              <select
                className="field"
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
              >
                <option value="employee">Operational employee</option>
                <option value="manager">Business manager</option>
                <option value="developer">Developer</option>
              </select>
            </Field>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Assigned operations</legend>
              {operations.map((o) => (
                <label key={o.id} className="flex items-center gap-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={operationIds.includes(o.id)}
                    onChange={(e) =>
                      setOperations((ids) =>
                        e.target.checked ? [...ids, o.id] : ids.filter((id) => id !== o.id),
                      )
                    }
                  />
                  {o.name}
                </label>
              ))}
            </fieldset>
            <Button type="submit" disabled={!operationIds.length}>
              <UserPlus />
              Create training invitation
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
