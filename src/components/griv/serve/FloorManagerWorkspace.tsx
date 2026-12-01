import { useState } from "react";
import { Check, MessageSquareWarning, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import {
  decideApproval,
  logComplaint,
  mergeTabsAuthorized,
  resolveComplaint,
  SERVE_ROLES,
  type GuestComplaint,
  type ServeState,
} from "@/lib/serve";

export function FloorManagerWorkspace({
  state,
  onMutate,
}: {
  state: ServeState;
  onMutate: (fn: (s: ServeState) => ServeState, okMsg: string) => void;
}) {
  const [guestName, setGuestName] = useState("");
  const [category, setCategory] = useState<GuestComplaint["category"]>("charge_dispute");
  const [summary, setSummary] = useState("");
  const [srcTabId, setSrcTabId] = useState("");
  const [dstTabId, setDstTabId] = useState("");

  const pending = state.approvals.filter((a) => a.status === "pending");
  const decided = state.approvals.filter((a) => a.status !== "pending").slice(0, 8);
  const openTabs = state.tabs.filter((t) => t.status === "open");
  const activeSessions = state.sessions.filter((s) => s.status !== "closed");

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Active tables / sessions</p>
          <p className="mt-1 font-mono text-2xl font-semibold">{activeSessions.length}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Pending approvals</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-primary">{pending.length}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Open disputes / complaints</p>
          <p className="mt-1 font-mono text-2xl font-semibold">
            {state.complaints.filter((c) => c.status !== "resolved").length}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Shift handovers</p>
          <p className="mt-1 font-mono text-2xl font-semibold">{state.handovers.length}</p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-xl border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Approval queue ({pending.length})</h2>
            <ShieldCheck className="size-4 text-primary" />
          </div>
          {pending.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No pending approval requests. Discounts, post-prep cancellations and refunds submitted
              by staff appear here.
            </p>
          ) : (
            <div className="space-y-3">
              {pending.map((apr) => {
                const reqBy = state.staff.find((s) => s.id === apr.requestedByStaffId);
                return (
                  <div key={apr.id} className="rounded-lg border bg-cream/50 p-3.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold uppercase">
                        {apr.kind.replace("_", " ")}
                        {apr.percent ? ` (${apr.percent}%)` : ""}
                      </span>
                      <span className="font-mono font-semibold">
                        {formatMoney(apr.amount, state.meta.currency, { decimals: false })}
                      </span>
                    </div>
                    <p className="text-muted-foreground">
                      Requested by {reqBy?.name ?? "Staff"}: {apr.reason}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() =>
                          onMutate(
                            (s) =>
                              decideApproval(s, {
                                approvalId: apr.id,
                                decision: "approved",
                                note: "Approved within delegated floor authority",
                              }),
                            `Approved ${apr.kind} request`,
                          )
                        }
                      >
                        <Check className="size-3.5" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          onMutate(
                            (s) =>
                              decideApproval(s, {
                                approvalId: apr.id,
                                decision: "rejected",
                                note: "Rejected by manager",
                              }),
                            `Rejected ${apr.kind} request`,
                          )
                        }
                      >
                        <X className="size-3.5" />
                        Reject
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {decided.length > 0 && (
            <div className="border-t pt-3 space-y-1.5 text-xs">
              <p className="font-semibold text-muted-foreground">Recent decisions</p>
              {decided.map((a) => (
                <div key={a.id} className="flex items-center justify-between py-1">
                  <span>
                    {a.kind} · {a.reason}
                  </span>
                  <span className="uppercase font-mono">{a.status}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="space-y-6">
          <section className="rounded-xl border bg-card p-5 space-y-3">
            <h2 className="text-base font-semibold">Authorized tab transfer / merge</h2>
            <p className="text-xs text-muted-foreground">
              Deliberate, audited merge of an unpaid personal tab into another open tab without
              duplicating charges.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <select
                className="field text-xs"
                value={srcTabId}
                onChange={(e) => setSrcTabId(e.target.value)}
              >
                <option value="">Source tab…</option>
                {openTabs.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <select
                className="field text-xs"
                value={dstTabId}
                onChange={(e) => setDstTabId(e.target.value)}
              >
                <option value="">Destination tab…</option>
                {openTabs.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={!srcTabId || !dstTabId || srcTabId === dstTabId}
              onClick={() => {
                onMutate(
                  (s) =>
                    mergeTabsAuthorized(s, {
                      sourceTabId: srcTabId,
                      targetTabId: dstTabId,
                      reason: "Manager-authorized tab transfer",
                    }),
                  "Merged open tabs without duplicating charges",
                );
                setSrcTabId("");
                setDstTabId("");
              }}
            >
              Authorize merge
            </Button>
          </section>

          <section className="rounded-xl border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Guest disputes & complaints</h2>
              <MessageSquareWarning className="size-4 text-muted-foreground" />
            </div>
            <form
              className="grid gap-2 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                onMutate(
                  (s) =>
                    logComplaint(s, {
                      sessionId: activeSessions[0]?.id ?? null,
                      guestName: guestName || "Guest",
                      category,
                      summary,
                    }),
                  "Logged guest dispute",
                );
                setGuestName("");
                setSummary("");
              }}
            >
              <input
                className="field text-xs"
                placeholder="Guest name"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
              />
              <select
                className="field text-xs"
                value={category}
                onChange={(e) => setCategory(e.target.value as GuestComplaint["category"])}
              >
                <option value="charge_dispute">Charge dispute</option>
                <option value="service_delay">Service delay</option>
                <option value="quality">Food / drink quality</option>
                <option value="other">Other</option>
              </select>
              <input
                className="field text-xs sm:col-span-2"
                placeholder="Describe issue or disputed charge"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
              />
              <Button type="submit" size="sm" className="w-fit">
                Log dispute
              </Button>
            </form>
            <div className="divide-y text-xs">
              {state.complaints.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-semibold">
                      {c.guestName} · {c.category.replace("_", " ")}
                    </p>
                    <p className="text-muted-foreground">{c.summary}</p>
                  </div>
                  {c.status !== "resolved" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onMutate(
                          (s) =>
                            resolveComplaint(s, {
                              complaintId: c.id,
                              resolutionNote: "Reviewed and resolved on floor",
                            }),
                          `Resolved dispute for ${c.guestName}`,
                        )
                      }
                    >
                      Resolve
                    </Button>
                  ) : (
                    <span className="text-credit font-medium">Resolved</span>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border bg-card p-5 space-y-2 text-xs">
            <h2 className="text-sm font-semibold">Floor team on roster</h2>
            {state.staff.map((st) => (
              <div key={st.id} className="flex items-center justify-between border-t py-1.5">
                <span className="font-medium">{st.name}</span>
                <span className="text-muted-foreground">{SERVE_ROLES[st.role].label}</span>
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}