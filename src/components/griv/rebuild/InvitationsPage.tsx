import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, MailCheck, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setPreferredMode, useAccountSession } from "@/lib/account/auth";
import { acceptPendingInvitation, useAccountWorkspace } from "@/lib/account/workspace";

export function InvitationsPage() {
  const navigate = useNavigate();
  const { data: session, isLoading: sessionLoading } = useAccountSession();
  const { myPendingInvitations, refresh } = useAccountWorkspace();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const user = session?.user ?? null;

  const handleAccept = async (invitationId: string) => {
    setError("");
    setBusyId(invitationId);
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
      setError(e instanceof Error ? e.message : "Could not accept this invitation.");
    } finally {
      setBusyId(null);
    }
  };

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
          <Link to={user ? "/account/welcome" : "/register"}>
            <ArrowLeft />
            {user ? "Account hub" : "All start options"}
          </Link>
        </Button>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-12 md:py-16">
        <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
          TEAM INVITATIONS
        </p>
        <h1 className="mt-3 text-3xl font-semibold md:text-4xl">Join an assigned workspace</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Invited employees only need a Griv account matching their invited email. You never need to
          register a new business to join your team.
        </p>

        {sessionLoading ? (
          <p className="mt-8 text-sm text-muted-foreground">Checking your Griv account…</p>
        ) : !user ? (
          <section className="mt-8 rounded-lg border border-border bg-muted/30 p-6">
            <MailCheck className="size-8 text-primary" />
            <h2 className="mt-4 text-xl font-semibold">Sign in with your invited email</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Create a Griv account or sign in with the exact email address your manager invited.
              Your pending invitations will appear here automatically.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild>
                <Link to="/auth" search={{ mode: "signup", redirect: "/invitations" }}>
                  Create Griv account
                  <ArrowRight />
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/auth" search={{ mode: "signin", redirect: "/invitations" }}>
                  Sign in
                </Link>
              </Button>
            </div>
          </section>
        ) : (
          <section className="mt-8 space-y-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-4 text-primary" />
              Checking invitations for <span className="font-medium text-foreground">{user.email}</span>
            </div>

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}

            {myPendingInvitations.length === 0 ? (
              <div className="rounded-lg border border-border p-6">
                <h2 className="text-lg font-semibold">No pending invitations right now</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Ask your business owner or manager to invite{" "}
                  <span className="font-medium text-foreground">{user.email}</span> from{" "}
                  <strong>People & access</strong> in their Griv workspace. Invitation emails are not
                  sent automatically yet, so refresh this page once they create the invite.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Button variant="outline" onClick={() => void refresh()}>
                    Check again
                  </Button>
                  <Button variant="ghost" asChild>
                    <Link to="/account/welcome">Back to account hub</Link>
                  </Button>
                </div>
              </div>
            ) : (
              myPendingInvitations.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border p-5"
                >
                  <div>
                    <p className="text-lg font-semibold">{inv.business_name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {inv.business_city}, {inv.business_country} · Role:{" "}
                      <span className="capitalize font-medium text-foreground">{inv.role}</span>
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Assigned operations:{" "}
                      <span className="font-medium text-foreground">
                        {inv.operation_names.join(", ") || "Scoped access"}
                      </span>
                    </p>
                  </div>
                  <Button
                    disabled={busyId === inv.id}
                    onClick={() => void handleAccept(inv.id)}
                  >
                    <Check />
                    {busyId === inv.id ? "Accepting…" : "Accept & open workspace"}
                  </Button>
                </div>
              ))
            )}
          </section>
        )}
      </main>
    </div>
  );
}