import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Building2,
  Check,
  GraduationCap,
  LogOut,
  MailCheck,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  setPreferredMode,
  signOutAccount,
  useAccountSession,
} from "@/lib/account/auth";
import {
  acceptPendingInvitation,
  setActiveAccountBusinessId,
  useAccountWorkspace,
} from "@/lib/account/workspace";
import { templates } from "@/lib/sim/rebuild/model";

export function AccountWelcome() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: session, isLoading: sessionLoading } = useAccountSession();
  const { businesses, myPendingInvitations, refresh } = useAccountWorkspace();
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const user = session?.user ?? null;

  if (sessionLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-card text-sm text-muted-foreground">
        Checking your Griv account…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-card">
        <header className="flex items-center justify-between border-b bg-blackwood px-6 py-5 text-blackwood-foreground">
          <Link to="/">
            <img src="/brand/primary.transparent.logo.png" alt="Griv" className="w-24" />
          </Link>
        </header>
        <main className="mx-auto max-w-lg px-6 py-16 text-center">
          <h1 className="text-3xl font-semibold">Sign in to your Griv account</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Create an account or sign in to register businesses or accept team invitations.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild>
              <Link to="/auth" search={{ mode: "signup" }}>
                Create a Griv account
                <ArrowRight />
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/auth" search={{ mode: "signin" }}>
                Sign in
              </Link>
            </Button>
          </div>
        </main>
      </div>
    );
  }

  const handleAccept = async (invitationId: string) => {
    setError("");
    setAcceptingId(invitationId);
    try {
      const result = await acceptPendingInvitation(invitationId);
      setPreferredMode("account");
      await refresh();
      if (result.first_operation_id) {
        await navigate({
          to: "/operations/$operationId",
          params: { operationId: result.first_operation_id },
        });
      } else {
        await navigate({ to: "/workspace" });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not accept invitation.");
    } finally {
      setAcceptingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-card text-foreground">
      <header className="flex items-center justify-between border-b bg-blackwood px-6 py-5 text-blackwood-foreground">
        <Link to="/">
          <img src="/brand/primary.transparent.logo.png" alt="Griv" className="w-24" />
        </Link>
        <div className="flex items-center gap-3">
          <span className="hidden text-xs text-blackwood-foreground/70 sm:inline">{user.email}</span>
          <Button
            variant="ghost"
            size="sm"
            className="text-blackwood-foreground hover:bg-blackwood-foreground/10 hover:text-blackwood-foreground"
            onClick={() => void signOutAccount(queryClient, navigate)}
          >
            <LogOut />
            Sign out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-12 md:py-16">
        <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
          GRIV ACCOUNT
        </p>
        <h1 className="mt-3 text-3xl font-semibold md:text-4xl">
          Welcome, {session?.profile?.display_name || user.email}.
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Your personal identity is ready. Next, register your first business or accept a team
          invitation—you will not be asked to sign up again.
        </p>

        {error && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {error}
          </p>
        )}

        {myPendingInvitations.length > 0 && (
          <section className="mt-8 rounded-lg border border-primary/40 bg-cream p-6">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <MailCheck className="size-4 text-primary" />
              Pending team invitations for {user.email}
            </div>
            <div className="mt-4 space-y-3">
              {myPendingInvitations.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border bg-card p-4"
                >
                  <div>
                    <p className="font-semibold">{inv.business_name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Role: <span className="capitalize">{inv.role}</span> · Assigned operations:{" "}
                      {inv.operation_names.join(", ") || "Scoped access"}
                    </p>
                  </div>
                  <Button
                    disabled={acceptingId === inv.id}
                    onClick={() => void handleAccept(inv.id)}
                  >
                    <Check />
                    {acceptingId === inv.id ? "Joining…" : "Accept invitation"}
                  </Button>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="flex flex-col rounded-lg border border-border p-6">
            <span className="grid size-11 place-items-center rounded-lg bg-success/40 text-success-foreground">
              <Building2 className="size-5" />
            </span>
            <h2 className="mt-5 text-xl font-semibold">
              {businesses.length > 0 ? "Register another business" : "Register your first business"}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Start directly with business category selection. Questions adapt to your legal form,
              jurisdiction, intended operations, and requested capabilities.
            </p>
            <div className="mt-auto pt-6">
              <Button className="w-full" asChild>
                <Link to="/businesses/new">
                  <Plus />
                  {businesses.length > 0 ? "Register another business" : "Register a business"}
                </Link>
              </Button>
            </div>
          </div>

          <div className="flex flex-col rounded-lg border border-border p-6">
            <span className="grid size-11 place-items-center rounded-lg bg-cream text-primary">
              <MailCheck className="size-5" />
            </span>
            <h2 className="mt-5 text-xl font-semibold">Accept a team invitation</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Joining an existing business as an employee, manager, or developer? View invitations
              addressed to <span className="font-medium text-foreground">{user.email}</span> without
              registering a new business.
            </p>
            <div className="mt-auto pt-6">
              <Button variant="outline" className="w-full" asChild>
                <Link to="/invitations">
                  View my invitations
                  <ArrowRight />
                </Link>
              </Button>
            </div>
          </div>
        </div>

        {businesses.length > 0 && (
          <section className="mt-10 border-t pt-8">
            <h2 className="text-xl font-semibold">Your connected businesses</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {businesses.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setPreferredMode("account");
                    setActiveAccountBusinessId(b.id);
                    void navigate({ to: "/workspace" });
                  }}
                  className="flex items-center justify-between rounded-lg border border-border bg-card p-5 text-left transition-colors hover:border-primary"
                >
                  <div>
                    <p className="font-semibold">{b.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {templates[b.category]?.label || b.category} · {b.city}, {b.country} ·{" "}
                      {b.verification_status}
                    </p>
                  </div>
                  <ArrowRight className="size-4 text-primary" />
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t pt-6 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <GraduationCap className="size-4" />
            Demo / Training stays completely separate from your Griv account.
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/explore">Explore fictional Demo workspace</Link>
          </Button>
        </section>
      </main>
    </div>
  );
}