import { Link } from "@tanstack/react-router";
import { Code2, ShieldCheck, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAccountWorkspace } from "@/lib/account/workspace";
import { PageTitle, Restricted } from "./Shell";

export function Developer() {
  const account = useAccountWorkspace();
  if (
    !account.activeBusiness ||
    !["owner", "manager", "developer"].includes(account.activeRole)
  ) {
    return <Restricted />;
  }

  const biz = account.activeBusiness;
  const apiRequested = biz.requested_capabilities.includes("API Access");

  return (
    <>
      <PageTitle
        eyebrow="DEVELOPER PLATFORM"
        title="Build connections. Keep control."
        description="Developer Sandbox and Live API access remain independent environments with separate capability-specific authorization."
      />
      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-lg border border-border p-6">
          <div className="flex items-center justify-between gap-2">
            <Code2 className="size-6 text-primary" />
            <span className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
              Separate environment
            </span>
          </div>
          <h2 className="mt-4 text-xl font-semibold">Griv Developer Sandbox</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            An isolated technical environment for testing authorized APIs and webhooks for{" "}
            <strong className="text-foreground">{biz.name}</strong>. Separate from Griv Production
            and any temporary product demo.
          </p>
          <p className="mt-4 border-t pt-4 text-xs text-muted-foreground">
            Sandbox application provisioning, key issuance, and webhook delivery are not connected
            yet. No API keys or secrets are generated here.
          </p>
        </section>
        <section className="rounded-lg border border-border p-6">
          <div className="flex items-center justify-between gap-2">
            <ShieldCheck className="size-6 text-primary" />
            <span className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
              {apiRequested ? "API Access requested" : "Not requested"}
            </span>
          </div>
          <h2 className="mt-4 text-xl font-semibold">Live API Eligibility</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Live credentials require completed business verification, capability-specific scope
            approval, and dedicated key-issuing infrastructure. Sandbox access never authorizes
            production API execution.
          </p>
          <div className="mt-4 border-t pt-4">
            <Button variant="outline" size="sm" asChild>
              <Link to="/workspace/features">
                {apiRequested ? "View API Access request" : "Request API Access capability"}
                <ArrowUpRight />
              </Link>
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}
