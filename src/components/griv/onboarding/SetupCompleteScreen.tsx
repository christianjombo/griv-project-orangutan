import { Link } from "@tanstack/react-router";
import { Logo } from "@/components/griv/Logo";
import { useAccountSession } from "@/lib/account/auth";
import { useAccountWorkspace } from "@/lib/account/workspace";
import { getActivityOption } from "@/lib/onboarding";
import { SetupSummaryPanel, type SetupSummary } from "./SetupSummaryPanel";

function Notice({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center bg-background px-6 text-center">
      <div className="max-w-md">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {children}
      </div>
    </div>
  );
}

export function SetupCompleteScreen({ businessId }: { businessId?: string }) {
  const { data: session, isLoading: sessionLoading } = useAccountSession();
  const account = useAccountWorkspace();

  if (sessionLoading || account.isLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">
        Loading your new business…
      </div>
    );
  }

  if (!session?.user) {
    return (
      <Notice title="Sign in to view your business">
        <Link to="/login" className="btn btn-primary mt-5">
          Log in
        </Link>
      </Notice>
    );
  }

  const biz =
    (businessId ? account.businesses.find((b) => b.id === businessId) : null) ??
    account.activeBusiness ??
    account.businesses[account.businesses.length - 1] ??
    null;

  if (!biz) {
    return (
      <Notice title="No business found">
        <p className="mt-2 text-sm text-muted-foreground">Set up your first business to begin.</p>
        <Link to="/onboarding" className="btn btn-primary mt-5">
          Set up my business
        </Link>
      </Notice>
    );
  }

  const locations = account.locations.filter((l) => l.business_id === biz.id);
  const operations = account.operations.filter((o) => o.business_id === biz.id);
  const zones = account.zones.filter((z) => z.businessId === biz.id);
  const firstOp = operations.find((o) => o.id === biz.first_operation_id) ?? operations[0] ?? null;
  const hasVip = (operationId: string) => zones.some((z) => z.operationId === operationId);
  const placeName = (locationId: string | null) =>
    locations.find((l) => l.id === locationId)?.name ?? null;
  const unassigned = operations.filter((o) => o.location_assignment_status === "assignment_required");

  const item = (op: (typeof operations)[number]) => {
    const option = getActivityOption(op.category);
    return { key: op.id, label: option.label, note: option.summary, vip: hasVip(op.id) };
  };
  const summary: SetupSummary = {
    businessName: biz.name,
    group: biz.organization_name ? { name: biz.organization_name } : null,
    places: locations.map((location) => ({
      id: location.id,
      name: location.name,
      items: operations.filter((o) => o.location_id === location.id).map(item),
    })),
    unplaced: unassigned.map(item),
  };

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[minmax(0,1fr)_21rem]">
      <main className="min-w-0 px-6 py-8 lg:px-14 lg:py-10">
        <Link to="/workspace" aria-label="Griv workspace" className="inline-block">
          <Logo className="h-11" />
        </Link>

        <div className="mt-14 animate-in fade-in duration-500">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{biz.name} is ready</h1>
          <p className="mt-2 text-muted-foreground">
            Pick one to set up first. The others can wait.
          </p>

          <ul className="mt-8">
            {operations.map((op) => {
              const option = getActivityOption(op.category);
              const place = placeName(op.location_id);
              return (
                <li
                  key={op.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b py-4"
                >
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold">{option.label}</h2>
                    <p className="text-sm">
                      {place ?? "Place not chosen yet"}
                      {hasVip(op.id) ? " (with VIP area)" : ""}
                    </p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{option.firstTask}</p>
                  </div>
                  <Link
                    to="/operations/$operationId"
                    params={{ operationId: op.id }}
                    aria-label={`Set up ${op.name}`}
                    className={`btn h-11 shrink-0 px-4 text-sm ${
                      op.id === firstOp?.id
                        ? "btn-primary"
                        : "bg-cream text-foreground hover:bg-accent"
                    }`}
                  >
                    Set up
                  </Link>
                </li>
              );
            })}
          </ul>

          {biz.organization_association_status === "pending_approval" && (
            <p className="mt-6 rounded-xl bg-highlight px-4 py-3 text-sm text-highlight-foreground">
              {biz.name} will show in {biz.organization_name} once the group&apos;s owner approves it.
            </p>
          )}

          <p className="mt-7 max-w-2xl text-sm text-muted-foreground">
            Taking online payments, inviting staff and verifying the business are waiting in your
            workspace. Nothing here depends on them.
          </p>
          <Link
            to="/workspace"
            className="mt-6 inline-block text-sm font-semibold underline underline-offset-4 hover:text-primary"
          >
            Go to my workspace
          </Link>
        </div>
      </main>
      <SetupSummaryPanel summary={summary} />
    </div>
  );
}
