import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, MailCheck, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAccountSession } from "@/lib/account/auth";
import {
  acceptPendingInvitation,
  setAccountInvitationStatus,
  submitAccountAccessRequest,
  useAccountWorkspace,
} from "@/lib/account/workspace";

export function InvitationsPage() {
  const navigate = useNavigate();
  const { data: session, isLoading: sessionLoading } = useAccountSession();
  const { myPendingInvitations, myAccessRequests, refresh } = useAccountWorkspace();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [businessRef, setBusinessRef] = useState("");
  const [requestNote, setRequestNote] = useState("");
  const [requestSent, setRequestSent] = useState(false);
  const user = session?.user ?? null;

  const handleAccept = async (invitationId: string) => {
    setError("");
    setBusyId(invitationId);
    try {
      const result = await acceptPendingInvitation(invitationId);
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
                    <Link to="/workspace">Back to workspace</Link>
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
                  <div className="flex gap-2"><Button variant="outline" onClick={()=>void setAccountInvitationStatus(inv.id,"Declined")}>Decline</Button><Button
                    disabled={busyId === inv.id}
                    onClick={() => void handleAccept(inv.id)}
                  >
                    <Check />
                    {busyId === inv.id ? "Accepting…" : "Accept & open workspace"}
                  </Button></div>
                </div>
              ))
            )}

            <div className="mt-8 rounded-lg border border-border p-6">
              <h2 className="text-lg font-semibold">Request access to a business</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Entering a business name never grants automatic access. Your request stays pending
                until an authorized administrator invites or approves your account.
              </p>
              <form
                className="mt-4 space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  setError("");
                  setRequestSent(false);
                  if (!businessRef.trim()) {
                    setError("Enter the business name or reference.");
                    return;
                  }
                  void submitAccountAccessRequest(businessRef, requestNote)
                    .then(() => {
                      setBusinessRef("");
                      setRequestNote("");
                      setRequestSent(true);
                    })
                    .catch((err) =>
                      setError(err instanceof Error ? err.message : "Could not submit request."),
                    );
                }}
              >
                <input
                  aria-label="Business name or reference"
                  className="field"
                  placeholder="Business name or reference"
                  value={businessRef}
                  onChange={(e) => setBusinessRef(e.target.value)}
                  maxLength={120}
                />
                <input
                  aria-label="Role or message (optional)"
                  className="field"
                  placeholder="Your role or note for the business admin (optional)"
                  value={requestNote}
                  onChange={(e) => setRequestNote(e.target.value)}
                  maxLength={200}
                />
                <Button type="submit" variant="outline">
                  Submit access request
                </Button>
                {requestSent && (
                  <p role="status" className="text-xs text-credit">
                    Access request recorded as Pending review. You will only gain access once
                    approved by an administrator.
                  </p>
                )}
              </form>
              {myAccessRequests.length > 0 && (
                <div className="mt-4 space-y-2 border-t pt-4">
                  <p className="text-xs font-semibold text-muted-foreground">Your pending requests</p>
                  {myAccessRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between rounded-md border bg-muted/20 px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-foreground">{req.businessReference}</span>
                      <span className="rounded bg-highlight/60 px-2 py-0.5 text-highlight-foreground">
                        {req.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}