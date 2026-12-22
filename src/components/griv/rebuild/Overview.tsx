import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Plus,
  MapPin,
  ArrowRight,
  UtensilsCrossed,
  ShoppingBasket,
  Wine,
  Music2,
  BedDouble,
  Package,
  ShieldCheck,
  Users,
  Shapes,
  MailCheck,
  Building2,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { templates } from "@/lib/sim/rebuild/model";
import { workspaceCreateBusinessAction } from "@/lib/sim/rebuild/registration";
import { useAccountSession } from "@/lib/account/auth";
import { acceptPendingInvitation, useAccountWorkspace } from "@/lib/account/workspace";
import { PRODUCT_LABELS } from "@/lib/hierarchy/model";
import { PageTitle } from "./Shell";
import { useOperationSummaries } from "@/lib/operations/summary";
import { formatMoney } from "@/lib/money";
import { resolveScope, type ScopeSelection } from "@/lib/operations/scope";
import { OwnerOverview } from "./scope/OwnerOverview";
export const categoryIcons = {
  restaurant: UtensilsCrossed,
  supermarket: ShoppingBasket,
  bar: Wine,
  nightclub: Music2,
  hotel: BedDouble,
  shortlet: BedDouble,
  store: Package,
  distribution: Package,
  services: Users,
  processing: Shapes,
  pharmacy: ShieldCheck,
  property: BedDouble,
};
export function Overview({ search = {} }: { search?: ScopeSelection & { view?: string | undefined } }) {
  const { data: session } = useAccountSession();
  const account = useAccountWorkspace();
  const navigate = useNavigate();
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const createAction = workspaceCreateBusinessAction();
  const allSummaries = useOperationSummaries(account.accessibleOperations);

  if (account.isLoading) {
    return <p className="py-12 text-sm text-muted-foreground">Loading your workspace…</p>;
  }

  if (!account.activeBusiness) {
    return (
      <>
        <PageTitle
          eyebrow="GRIV ACCOUNT"
          title="Your workspace is ready."
          description="You don't have any businesses or assignments yet. Start a new business or join one you're already part of."
        />
        {account.activeDraft && (
          <section className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-primary/40 bg-cream px-5 py-4">
            <div>
              <p className="text-sm font-semibold">
                Resume business setup
                {account.activeDraft.businessName ? `: ${account.activeDraft.businessName}` : ""}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Saved at Step {account.activeDraft.currentStep + 1} of 7. Pick up right where you left off.
              </p>
            </div>
            <Button asChild>
              <Link to="/onboarding">
                Continue setup
                <ArrowRight />
              </Link>
            </Button>
          </section>
        )}
        {account.myPendingInvitations.length > 0 && (
          <section className="mb-6 rounded-xl border border-primary/40 bg-cream p-5">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <MailCheck className="size-4 text-primary" />
              Pending invitations for {session?.user?.email}
            </p>
            <div className="mt-3 space-y-2.5">
              {account.myPendingInvitations.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4"
                >
                  <div>
                    <p className="font-semibold">{inv.business_name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Role: <span className="capitalize">{inv.role}</span> ·{" "}
                      {inv.operation_names.join(", ") || "Scoped access"}
                    </p>
                  </div>
                  <Button
                    disabled={acceptingId === inv.id}
                    onClick={() => {
                      setAcceptingId(inv.id);
                      void acceptPendingInvitation(inv.id)
                        .then((res) => {
                          if (res.first_operation_id) {
                            return navigate({
                              to: "/operations/$operationId",
                              params: { operationId: res.first_operation_id },
                            });
                          }
                          return navigate({ to: "/workspace" });
                        })
                        .finally(() => setAcceptingId(null));
                    }}
                  >
                    <Check />
                    {acceptingId === inv.id ? "Joining…" : "Accept invitation"}
                  </Button>
                </div>
              ))}
            </div>
          </section>
        )}
        <div className="grid gap-6 md:grid-cols-2">
          <section className="flex flex-col rounded-lg border border-border p-6">
            <Building2 className="size-8 text-primary" />
            <h2 className="mt-4 text-xl font-semibold">Add a business</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Create and manage your first business.
            </p>
            <Button className="mt-6 w-fit" asChild>
              <Link to="/onboarding">
                <Plus />
                Add a business
              </Link>
            </Button>
          </section>
          <section className="flex flex-col rounded-lg border border-border p-6">
            <MailCheck className="size-8 text-primary" />
            <h2 className="mt-4 text-xl font-semibold">Join a business</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Accept an invitation or request access.
            </p>
            <Button variant="outline" className="mt-6 w-fit" asChild>
              <Link to="/invitations">
                Join a business
                <ArrowRight />
              </Link>
            </Button>
          </section>
        </div>
      </>
    );
  }

  const selection: ScopeSelection = {
    ...(search.biz ? { biz: search.biz } : {}),
    ...(search.loc ? { loc: search.loc } : {}),
    ...(search.op ? { op: search.op } : {}),
  };
  const scope = resolveScope(selection, { businesses: account.businesses, locations: account.locations, operations: account.accessibleOperations });
  const biz = account.businesses.find((b) => b.id === scope.businessId) ?? null;
  const summaries = allSummaries.filter((s) => s.op.business_id === biz?.id);
  const started = summaries.some((s) => s.activityCount > 0 || s.facts.entries.length > 0 || s.facts.tills.length > 0);
  if (!biz || scope.level !== "business" || started) {
    return (
      <OwnerOverview
        scope={scope}
        selection={selection}
        summaries={allSummaries}
        locations={account.locations}
        businesses={account.businesses}
        canManage={account.canManage}
        view={search.view}
      />
    );
  }
  const manage = account.canManage(biz.id);
  const readyCount = summaries.filter(s => s.ready).length;
  const memberCount = account.memberships.filter(m => m.business_id === biz.id && m.status === "Active").length;
  const active = false;
  const recordedSales = 0;
  return <>
    <PageTitle eyebrow={`${biz.name} · ${biz.city}`} title={manage ? active ? `${biz.name}, at work.` : readyCount ? `Keep ${biz.name} moving.` : `Let's get ${biz.name} ready.` : `Your work at ${biz.name}`} description={active ? 'Recorded activity and outstanding actions across your operations.' : 'Your business has been created. Set up your operations at your own pace.'} action={manage ? <Button variant="outline" asChild><Link to={createAction.to}><Plus />{createAction.label}</Link></Button> : undefined} />
    {active && <section className="mb-8 grid gap-6 border-y py-6 sm:grid-cols-3"><div><p className="text-sm text-muted-foreground">Recorded retail sales</p><p className="mt-2 font-mono text-2xl">{formatMoney(recordedSales,'NGN')}</p></div><div><p className="text-sm text-muted-foreground">Orders & sales recorded</p><p className="mt-2 text-2xl font-semibold">{summaries.reduce((n,s) => n+s.activityCount,0)}</p></div><div><p className="text-sm text-muted-foreground">Pending approvals</p><p className="mt-2 text-2xl font-semibold">{summaries.reduce((n,s) => n+(s.retail?.approvals ?? s.serve?.approvals ?? []).filter(a => a.status === 'pending').length,0)}</p></div></section>}
    <section className="mb-8 border-y py-6"><div className="flex flex-wrap justify-between gap-3"><h2 className="text-lg font-semibold">Business setup progress</h2><p className="text-sm font-semibold">{readyCount} of {summaries.length} operations ready</p></div><progress aria-label="Business setup progress" className="mt-4 h-2 w-full accent-primary" value={readyCount} max={summaries.length || 1} /><p className="mt-3 text-sm text-muted-foreground">Start with an operation. You can invite employees and complete verification as you go.</p></section>
    <section><div className="mb-5 flex items-center justify-between gap-3"><h2 className="text-xl font-semibold">Your operations</h2>{manage && <Button size="sm" variant="ghost" asChild><Link to="/workspace/structure"><Plus />Add operation</Link></Button>}</div><div className="grid gap-5 sm:grid-cols-2">{summaries.map(({op,tasks,done,total,ready,status,next}) => { const Icon=categoryIcons[op.category]; return <article key={op.id} className="flex flex-col rounded-lg border bg-card p-5"><div className="flex items-start justify-between gap-3"><span className="grid size-11 place-items-center rounded-md bg-success/40 text-success-foreground"><Icon className="size-5" /></span><span className={`text-xs ${ready ? 'text-credit' : 'text-muted-foreground'}`}>{status}</span></div><h3 className="mt-4 text-xl font-semibold">{op.name}</h3><p className="mt-1 text-xs text-muted-foreground">{PRODUCT_LABELS[templates[op.category].product]} · {account.locations.find(l=>l.id===op.location_id)?.name ?? 'Location required'}</p><ul className="my-5 space-y-2">{tasks.map(t=><li key={t.id} className="flex items-center gap-2 text-sm"><span className={`size-1.5 shrink-0 rounded-full ${t.complete ? 'bg-credit' : 'bg-muted-foreground/40'}`} />{t.label}{t.complete && <Check className="ml-auto size-3.5 text-credit" />}</li>)}</ul><div className="mt-auto"><div className="flex justify-between text-xs text-muted-foreground"><span>{ready ? 'Essential setup complete' : `Next: ${next?.label ?? 'Assign location'}`}</span><span>{done}/{total}</span></div><progress aria-label={`${op.name} setup progress`} className="my-3 h-1 w-full accent-primary" value={done} max={total || 1}/><Button className="w-full justify-between" variant={ready ? 'outline' : 'default'} asChild><Link to="/operations/$operationId" params={{operationId:op.id}} search={{section:ready ? 'operations':'setup'}}>{ready ? `Open ${op.name}` : done ? 'Continue setup' : `Configure ${op.name.toLowerCase()}`}<ArrowRight /></Link></Button></div></article> })}</div></section>
    {manage && <section className="mt-9 grid gap-7 border-t pt-7 md:grid-cols-3"><div><Users className="mb-3 size-5 text-primary"/><h2 className="text-lg font-semibold">Build your team</h2><p className="mt-2 text-sm text-muted-foreground">{memberCount === 1 ? "You're currently the only person in this Business. Invite your first employee when you're ready." : 'Assign responsibilities across your operations.'}</p><p className="mt-3 text-xs font-medium">{memberCount} active {memberCount === 1 ? 'member':'members'}</p><Button className="mt-3" size="sm" variant="outline" asChild><Link to="/workspace/workforce">Invite employee<ArrowRight/></Link></Button></div><div><ShieldCheck className="mb-3 size-5 text-primary"/><h2 className="text-lg font-semibold">Complete business verification</h2><p className="mt-2 text-sm text-muted-foreground">Review information for your activities and requested financial services.</p><p className="mt-3 text-xs font-medium">{biz.verification_status}</p><Button className="mt-3" size="sm" variant="outline" asChild><Link to="/workspace/compliance">Review requirements<ArrowRight/></Link></Button></div><div><Shapes className="mb-3 size-5 text-primary"/><h2 className="text-lg font-semibold">Explore business features</h2><p className="mt-2 text-sm text-muted-foreground">Add optional capabilities as your business grows.</p><Button className="mt-5" size="sm" variant="ghost" asChild><Link to="/workspace/features">Explore features<ArrowRight/></Link></Button></div></section>}
  </>;
}
