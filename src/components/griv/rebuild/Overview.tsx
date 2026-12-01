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
export function Overview() {
  const { data: session } = useAccountSession();
  const account = useAccountWorkspace();
  const navigate = useNavigate();
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const createAction = workspaceCreateBusinessAction();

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

  const biz = account.activeBusiness;
  const ops = account.visibleOperations;
  const readyCount = ops.filter((op) =>
    templates[op.category].tasks.every((t) => Boolean(op.setup[t]?.trim())),
  ).length;
  const locCount = account.locations.filter((l) => l.business_id === biz.id).length;
  const memberCount = account.memberships.filter((m) => m.business_id === biz.id).length;

  return (
    <>
      <PageTitle
        eyebrow="BUSINESS OVERVIEW"
        title={`Good to see you, ${session?.profile?.display_name.split(" ")[0] || "there"}.`}
        description={`${account.canManageBusiness ? "Managing" : "Working in"} ${biz.name} under your Griv account (${session?.user?.email}).`}
        action={
          account.canManageBusiness ? (
            <Button asChild>
              <Link to={createAction.to}>
                <Plus />
                {createAction.label}
              </Link>
            </Button>
          ) : undefined
        }
      />
      <section className="mb-9 grid gap-6 border-y border-border py-7 md:grid-cols-[1fr_auto]">
        <div>
          <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="grid size-8 place-items-center rounded-md bg-success text-success-foreground">
              <Building2 className="size-4" />
            </span>
            <span className="font-semibold">{biz.name}</span>
            <span className="text-muted-foreground">·</span>
            <MapPin className="size-3 text-muted-foreground" />
            <span className="text-muted-foreground">
              {biz.city}, {biz.country}
            </span>
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {biz.verification_status}
            </span>
          </div>
          <h2 className="max-w-xl text-2xl font-medium">
            One business. Every operation.
            <br />
            <span className="text-muted-foreground">All working together.</span>
          </h2>
          <p className="mt-3 text-sm text-muted-foreground">
            {biz.legal_form} · {templates[biz.category]?.label || biz.category}
            {biz.requested_capabilities.length > 0
              ? ` · Requested capabilities: ${biz.requested_capabilities.join(", ")}`
              : ""}
          </p>
        </div>
        <div className="flex items-center gap-8 self-center md:border-l md:pl-10">
          <div>
            <div className="text-4xl font-semibold">{ops.length.toString().padStart(2, "0")}</div>
            <div className="mt-2 text-xs text-muted-foreground">Operations</div>
          </div>
          <div>
            <div className="text-4xl font-semibold">{locCount.toString().padStart(2, "0")}</div>
            <div className="mt-2 text-xs text-muted-foreground">Locations</div>
          </div>
          <div>
            <div className="text-4xl font-semibold text-primary">
              {readyCount}/{ops.length}
            </div>
            <div className="mt-2 text-xs text-muted-foreground">Setup complete</div>
          </div>
        </div>
      </section>
      <section>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold">Your operations</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {account.canManageBusiness
                ? "Operations registered for this business."
                : "Operations assigned to your role."}
            </p>
          </div>
          {account.canManageBusiness && (
            <Button variant="outline" asChild>
              <Link to="/workspace/structure">
                <Plus />
                Add operation
              </Link>
            </Button>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {ops.map((op, i) => {
            const Icon = categoryIcons[op.category];
            const tasks = templates[op.category].tasks;
            const done = tasks.filter((t) => op.setup[t]?.trim()).length;
            return (
              <Link
                key={op.id}
                to="/operations/$operationId"
                params={{ operationId: op.id }}
                className="group flex min-h-60 flex-col rounded-lg border border-border bg-card p-5 transition-colors hover:border-primary"
              >
                <div className="mb-6 flex items-start justify-between">
                  <span
                    className={`grid size-12 place-items-center rounded-lg ${i % 3 === 0 ? "bg-success/50 text-success-foreground" : i % 3 === 1 ? "bg-cream text-primary" : "bg-highlight/60 text-highlight-foreground"}`}
                  >
                    <Icon className="size-6" />
                  </span>
                  <ArrowUpRight className="size-4 text-muted-foreground group-hover:text-primary" />
                </div>
                <h3 className="text-lg font-semibold">{op.name}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {PRODUCT_LABELS[templates[op.category].product]} ·{" "}
                  {op.location_id
                    ? account.locations.find((l) => l.id === op.location_id)?.name
                    : "Location assignment required"}
                </p>
                <div className="mt-auto pt-6">
                  <div className="mb-2 flex justify-between text-xs">
                    <span className={done === tasks.length ? "text-credit" : "text-muted-foreground"}>
                      {done === tasks.length ? "Setup complete" : "Setup in progress"}
                    </span>
                    <span>
                      {done}/{tasks.length}
                    </span>
                  </div>
                  <div className="flex gap-1">
                    {tasks.map((t, j) => (
                      <span
                        key={t}
                        className={`h-1 flex-1 rounded-full ${j < done ? "bg-primary" : "bg-muted"}`}
                      />
                    ))}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
      {account.canManageBusiness && (
        <section className="mt-9 grid gap-6 border-t pt-7 md:grid-cols-2">
          <div>
            <h2 className="text-lg font-semibold">Verification requirements</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Status: {biz.verification_status}. Completing business registration does not verify
              your legal entity or activate live financial services.
            </p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs text-muted-foreground">
              {biz.verification_requirements.map((req) => (
                <li key={req}>{req}</li>
              ))}
            </ul>
            <Button variant="outline" size="sm" className="mt-4" asChild>
              <Link to="/workspace/compliance">
                View compliance details
                <ArrowUpRight />
              </Link>
            </Button>
          </div>
          <div>
            <h2 className="text-lg font-semibold">Team & capabilities</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {memberCount} active {memberCount === 1 ? "member" : "members"} in {biz.name}. Invite
              employees with operation-scoped access or review requested business features.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link to="/workspace/workforce">
                  People & invitations
                  <ArrowUpRight />
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link to="/workspace/features">
                  Business features
                  <ArrowUpRight />
                </Link>
              </Button>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
