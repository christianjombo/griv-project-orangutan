import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Building2, ShieldCheck, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm font-medium">
      <span className="mb-2 block">{label}</span>
      {children}
    </label>
  );
}

export function Register() {
  return (
    <div className="min-h-screen bg-card text-foreground">
      <header className="flex items-center justify-between border-b bg-blackwood px-6 py-5 text-blackwood-foreground">
        <Link to="/">
          <img src="/brand/primary.transparent.logo.png" alt="Griv" className="w-24" />
        </Link>
        <Button
          variant="ghost"
          asChild
          className="text-blackwood-foreground hover:bg-blackwood-foreground/10 hover:text-blackwood-foreground"
        >
          <Link to="/register">
            <ArrowLeft />
            Get started
          </Link>
        </Button>
      </header>
      <main className="mx-auto max-w-2xl px-6 py-16">
        <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
          GRIV DEMO ENVIRONMENT
        </p>
        <h1 className="mt-3 text-3xl font-semibold md:text-4xl">
          Griv Demo runs separately from Griv Production.
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          Griv no longer uses an in-app training mode or fictional registration inside the
          production app. Temporary 48-hour demo workspaces will be hosted in a separate Griv Demo
          environment and are not part of this production build.
        </p>
        <div className="mt-6 flex items-start gap-3 rounded-lg border border-border bg-muted/40 p-4 text-xs text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
          <p>
            This application is <strong className="text-foreground">Griv Production</strong> for
            real user accounts, business registrations, operations, and team invitations.
          </p>
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild>
            <Link to="/auth" search={{ mode: "signup" }}>
              <UserPlus />
              Create a Griv account
              <ArrowRight />
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/businesses/new">
              <Building2 />
              Register a business
            </Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
