import { Link } from "@tanstack/react-router";
import { AlertCircle, ArrowRight, Check } from "lucide-react";
import { Logo } from "@/components/griv/Logo";
import { useAccountSession } from "@/lib/account/auth";
import { useAccountWorkspace } from "@/lib/account/workspace";
import { getActivityOption } from "@/lib/onboarding";
import { ACTIVITY_ICONS } from "./StepsEarly";

export function SetupCompleteScreen({ businessId }: { businessId?: string }) {
  const { data: session, isLoading: sessionLoading } = useAccountSession();
  const account = useAccountWorkspace();

  if (sessionLoading || account.isLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-cream text-sm text-muted-foreground">
        Loading your new business…
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div className="grid min-h-screen place-items-center bg-cream px-6 text-center">
        <div className="max-w-md">
          <h1 className="text-2xl font-semibold">Sign in to view your business</h1>
          <Link to="/login" className="btn btn-primary mt-5">
            Log in
          </Link>
        </div>
      </div>
    );
  }

  const biz =
    (businessId ? account.businesses.find((b) => b.id === businessId) : null) ??
    account.activeBusiness ??
    account.businesses[account.businesses.length - 1] ??
    null;

  if (!biz) {
    return (
      <div className="grid min-h-screen place-items-center bg-cream px-6 text-center">
        <div className="max-w-md">
          <h1 className="text-2xl font-semibold">No created business found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Start onboarding to create your first business.
          </p>
          <Link to="/onboarding" className="btn btn-primary mt-5">
            Set up my business
          </Link>
        </div>
      </div>
    );
  }

  const locations = account.locations.filter((l) => l.business_id === biz.id);
  const operations = account.operations.filter((o) => o.business_id === biz.id);
  const zones = account.zones.filter((z) => z.businessId === biz.id);
  const firstOp =
    operations.find((o) => o.id === biz.first_operation_id) ?? operations[0] ?? null;
  const unassignedCount = operations.filter(
    (o) => o.location_assignment_status === "assignment_required",
  ).length;

  const summaryItems = [
    "1 Business",
    `${locations.length} initial ${locations.length === 1 ? "Location" : "Locations"}`,
    `${operations.length} ${operations.length === 1 ? "Operation" : "Operations"}`,
    `${biz.recommended_products.length} Griv ${biz.recommended_products.length === 1 ? "Product" : "Products"}`,
    ...(zones.length > 0 ? [`${zones.length} VIP ${zones.length === 1 ? "Zone" : "Zones"}`] : []),
  ];

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <div className="px-8 py-7">
        <Link to="/workspace">
          <Logo className="h-7" />
        </Link>
      </div>
      <div className="flex flex-1 items-center justify-center px-6 pb-16">
        <div className="w-full max-w-2xl animate-in fade-in zoom-in-95 duration-500">
          <div className="text-center">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-success text-success-foreground">
              <Check className="h-8 w-8" strokeWidth={2.5} />
            </div>
            <h1 className="mt-6 text-4xl font-semibold tracking-tight">
              {biz.name} has been created.
            </h1>
            <p className="mt-2 text-muted-foreground">
              Your business is ready for setup. Choose an operation to configure first.
            </p>
          </div>

          <div className="panel mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-5 py-4 text-sm font-medium">
            {summaryItems.map((item) => (
              <span key={item} className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-primary" />
                {item}
              </span>
            ))}
          </div>

          {(biz.organization_association_status === "pending_approval" || unassignedCount > 0) && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-border bg-highlight/70 px-4 py-3 text-xs text-highlight-foreground">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-1">
                {biz.organization_association_status === "pending_approval" && (
                  <p>
                    Organization association with <strong>{biz.organization_name}</strong> is
                    pending approval.
                  </p>
                )}
                {unassignedCount > 0 && (
                  <p>
                    {unassignedCount} {unassignedCount === 1 ? "operation requires" : "operations require"}{" "}
                    location assignment in Business Structure before becoming operational.
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {operations.map((op) => {
              const opt = getActivityOption(op.category);
              const Icon = ACTIVITY_ICONS[op.category];
              const isFirst = op.id === firstOp?.id;
              const opZones = zones.filter((z) => z.operationId === op.id);
              return (
                <Link
                  key={op.id}
                  to="/operations/$operationId"
                  params={{ operationId: op.id }}
                  className={`panel flex items-start gap-3.5 p-4 text-left transition-colors hover:border-primary ${
                    isFirst ? "border-primary ring-1 ring-primary" : ""
                  }`}
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-cream text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold">{op.name}</p>
                      <span className="rounded bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        Not started
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{opt.setupPrompt}</p>
                    <p className="mt-1.5 text-[11px] font-medium text-primary">
                      {opt.productLabel}
                      {opZones.length > 0 ? ` · ${opZones.map((z) => z.name).join(", ")}` : ""}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {firstOp && (
              <Link
                to="/operations/$operationId"
                params={{ operationId: firstOp.id }}
                className="btn btn-primary"
              >
                Continue to {firstOp.name} setup
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            <Link to="/workspace" className="btn btn-outline">
              Go to business workspace
            </Link>
            <Link to="/workspace" className="btn btn-ghost text-sm">
              Finish setup later
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}