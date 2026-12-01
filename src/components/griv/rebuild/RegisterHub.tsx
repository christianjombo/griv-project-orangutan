import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  MailCheck,
  ShieldCheck,
  UserPlus,
  UtensilsCrossed,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAccountSession } from "@/lib/account/auth";
import { useAccountWorkspace } from "@/lib/account/workspace";

export function RegisterHub() {
  const { data: session } = useAccountSession();
  const { businesses, myPendingInvitations } = useAccountWorkspace();
  const user = session?.user ?? null;

  return (
    <div className="min-h-screen bg-card text-foreground">
      <header className="flex items-center justify-between border-b bg-blackwood px-6 py-5 text-blackwood-foreground">
        <Link to="/">
          <img src="/brand/primary.transparent.logo.png" alt="Griv" className="w-24" />
        </Link>
        <div className="flex items-center gap-2">
          {user ? (
            <Button
              variant="ghost"
              asChild
              className="text-blackwood-foreground hover:bg-blackwood-foreground/10 hover:text-blackwood-foreground"
            >
              <Link to="/workspace">
                <ArrowLeft />
                My workspace
              </Link>
            </Button>
          ) : (
            <Button
              variant="ghost"
              asChild
              className="text-blackwood-foreground hover:bg-blackwood-foreground/10 hover:text-blackwood-foreground"
            >
              <Link to="/auth" search={{ mode: "signin" }}>
                Sign in
                <ArrowRight />
              </Link>
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12 md:py-16">
        <div className="max-w-2xl">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            GRIV PRODUCTION
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
            Your business, working together.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Create your personal Griv account, register one or more businesses under it, or accept
            a team invitation to join your assigned operations.
          </p>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-primary/40 bg-cream px-5 py-4">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
              <UtensilsCrossed className="size-5" />
            </span>
            <div>
              <p className="text-sm font-semibold">
                Test Griv Serve immediately — no sign-up required
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Opens the fictional Eni Stores + Emmanuel VIP scenario with all 8 staff roles
                (Floor, Bar, Kitchen, Cashier, Floor Mgr, Inventory, General Mgr, Finance) ready to
                test in your browser.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link to="/serve">
                Test Griv Serve immediately
                <ArrowRight />
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/serve/$workspace" params={{ workspace: "floor" }}>
                Open Floor view
              </Link>
            </Button>
          </div>
        </div>

        {user && (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-primary/40 bg-cream px-5 py-4">
            <div className="flex items-center gap-3">
              <ShieldCheck className="size-5 shrink-0 text-primary" />
              <div>
                <p className="text-sm font-semibold">
                  Signed in as {session?.profile?.display_name || user.email}
                </p>
                <p className="text-xs text-muted-foreground">
                  {user.email} · {businesses.length}{" "}
                  {businesses.length === 1 ? "business" : "businesses"} connected
                  {myPendingInvitations.length > 0
                    ? ` · ${myPendingInvitations.length} pending invitation${myPendingInvitations.length === 1 ? "" : "s"}`
                    : ""}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link to="/businesses/new">
                  Register a business
                  <ArrowRight />
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/account/welcome">Account home</Link>
              </Button>
            </div>
          </div>
        )}

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          <article className="flex flex-col rounded-lg border border-border bg-card p-6">
            <span className="grid size-11 place-items-center rounded-lg bg-cream text-primary">
              <UserPlus className="size-5" />
            </span>
            <p className="mt-5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Personal identity
            </p>
            <h2 className="mt-1 text-xl font-semibold">
              {user ? "Your Griv Account" : "Create a Griv Account"}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {user
                ? "Your personal identity is already signed in. Manage your businesses or accept a team invitation without signing up again."
                : "Create your personal Griv account with email, Google, or Lovable. After signing in, register your first business or accept a team invitation."}
            </p>
            <div className="mt-auto pt-6">
              {user ? (
                <Button variant="outline" className="w-full" asChild>
                  <Link to="/account/welcome">
                    Open account hub
                    <ArrowRight />
                  </Link>
                </Button>
              ) : (
                <div className="space-y-2">
                  <Button className="w-full" asChild>
                    <Link to="/auth" search={{ mode: "signup" }}>
                      Create a Griv account
                      <ArrowRight />
                    </Link>
                  </Button>
                  <Button variant="ghost" className="w-full" asChild>
                    <Link to="/auth" search={{ mode: "signin" }}>
                      Already have an account? Sign in
                    </Link>
                  </Button>
                </div>
              )}
            </div>
          </article>

          <article className="flex flex-col rounded-lg border border-border bg-card p-6">
            <span className="grid size-11 place-items-center rounded-lg bg-success/50 text-success-foreground">
              <Building2 className="size-5" />
            </span>
            <p className="mt-5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Authenticated owners
            </p>
            <h2 className="mt-1 text-xl font-semibold">Register a Business</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Register a new business under your existing Griv account without repeating personal
              identity registration. Questions adapt to category, legal form, jurisdiction, and
              intended operations.
            </p>
            <div className="mt-auto pt-6">
              <Button variant={user ? "default" : "outline"} className="w-full" asChild>
                <Link to="/businesses/new">
                  {user ? "Register a business" : "Sign in to register a business"}
                  <ArrowRight />
                </Link>
              </Button>
            </div>
          </article>

          <article className="flex flex-col rounded-lg border border-border bg-card p-6">
            <span className="grid size-11 place-items-center rounded-lg bg-highlight/70 text-highlight-foreground">
              <MailCheck className="size-5" />
            </span>
            <p className="mt-5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Team access
            </p>
            <h2 className="mt-1 text-xl font-semibold">Accept a Team Invitation</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Invited to join an existing business as an employee, manager, or developer? Sign in
              with your Griv account and open your assigned operations directly—no business
              registration required.
            </p>
            <div className="mt-auto pt-6">
              <Button variant="outline" className="w-full" asChild>
                <Link to="/invitations">
                  Accept an invitation
                  <ArrowRight />
                </Link>
              </Button>
            </div>
          </article>
        </div>

        <section className="mt-10 border-y border-border py-5 text-xs leading-relaxed text-muted-foreground">
          <strong className="text-foreground">Separate environments:</strong> This application is{" "}
          <strong className="text-foreground">Griv Production</strong>. Temporary product demos
          and the Developer Sandbox are separate environments and are not merged into production
          registration.
        </section>
      </main>
    </div>
  );
}