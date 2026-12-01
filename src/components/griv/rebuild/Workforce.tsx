import { useState } from "react";
import { UserPlus, Check, Pause, Play, Users, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePlatform } from "@/lib/sim/rebuild/store";
import { canManage, type Role } from "@/lib/sim/rebuild/model";
import { PageTitle, Restricted } from "./Shell";
import { Field } from "./Register";
export function Workforce() {
  const [state, update] = usePlatform();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("employee");
  const [operationIds, setOperations] = useState<string[]>([]);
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
