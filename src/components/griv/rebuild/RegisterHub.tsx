import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  GraduationCap,
  MailCheck,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { setPreferredMode, useAccountSession } from "@/lib/account/auth";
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
              <Link to="/workspace" onClick={() => setPreferredMode("account")}>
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
            GET STARTED WITH GRIV
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
            Choose how you want to start.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Your personal Griv account, your registered businesses, and Demo/Training exploration are
            separate journeys. One Griv account can register or work across multiple businesses.
          </p>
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
              Journey A · Personal identity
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
              Journey B · Authenticated owners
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

          <article className="flex flex-col rounded-lg border border-border bg-muted/30 p-6">
            <span className="grid size-11 place-items-center rounded-lg bg-highlight/70 text-highlight-foreground">
              <GraduationCap className="size-5" />
            </span>
            <p className="mt-5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Journey C · Demo / Training
            </p>
            <h2 className="mt-1 text-xl font-semibold">Explore Griv</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Try Griv using fictional businesses and isolated browser-only training data. No real
              account, credentials, verified entity, or financial service is created.
            </p>
            <div className="mt-auto space-y-2 pt-6">
              <Button variant="outline" className="w-full" asChild>
                <Link to="/explore">
                  Try fictional business setup
                  <ArrowRight />
                </Link>
              </Button>
              <Button variant="ghost" className="w-full" asChild>
                <Link to="/workspace" onClick={() => setPreferredMode("demo")}>
                  Open preloaded Demo workspace
                </Link>
              </Button>
            </div>
          </article>
        </div>

        <section className="mt-10 flex flex-wrap items-center justify-between gap-4 border-y border-border py-5">
          <div className="flex items-start gap-3">
            <MailCheck className="mt-0.5 size-5 shrink-0 text-primary" />
            <div>
              <h2 className="text-sm font-semibold">Invited to join an existing business?</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Invited employees sign in with their Griv account and accept their invitation
                directly—no business registration required.
              </p>
            </div>
          </div>
          <Button variant="outline" asChild>
            <Link to="/invitations">
              Accept an invitation
              <ArrowRight />
            </Link>
          </Button>
        </section>
      </main>
    </div>
  );
}