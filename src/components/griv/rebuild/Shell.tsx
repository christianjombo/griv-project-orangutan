import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Network,
  Users,
  Shapes,
  ShieldCheck,
  Code2,
  Bell,
  ArrowUpRight,
  Menu,
  X,
  Search,
  Settings2,
  Building2,
  Check,
  LogOut,
  LogIn,
  MailCheck,
  UserCheck,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import type { Role } from "@/lib/sim/rebuild/model";
import {
  AUTH_SESSION_QUERY_KEY,
  signOutAccount,
  updateAccountProfile,
  useAccountSession,
} from "@/lib/account/auth";
import { useAccountWorkspace } from "@/lib/account/workspace";
import { useOperationSummaries } from "@/lib/operations/summary";
import { OPERATION_SECTIONS } from "./operation/Navigation";

export function Shell({ children }: { children: ReactNode }) {
  const { data: session, isLoading: sessionLoading } = useAccountSession();
  const account = useAccountWorkspace();
  const queryClient = useQueryClient();
  const summaries = useOperationSummaries(account.visibleOperations);
  const navigate = useNavigate();
  const location = useLocation();
  const [mobile, setMobile] = useState(false);
  const [panel, setPanel] = useState<"notices" | "profile" | "search" | null>(null);
  const [query, setQuery] = useState("");
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileTitle, setProfileTitle] = useState("");
  const [profileSaved, setProfileSaved] = useState(false);

  const user = session?.user ?? null;

  if (sessionLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-card text-sm text-muted-foreground">
        Loading your Griv workspace…
      </div>
    );
  }

  if (!user) {
    const redirectTarget = location.pathname.startsWith("/") ? location.pathname : "/workspace";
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
            <Link to="/register">Get started</Link>
          </Button>
        </header>
        <main className="mx-auto max-w-xl px-6 py-16">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            GRIV PRODUCTION
          </p>
          <h1 className="mt-3 text-3xl font-semibold">Sign in to access your workspace</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Sign in with your personal Griv account to open your registered businesses, configure
            operations, or accept a team invitation.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild>
              <Link to="/auth" search={{ mode: "signin", redirect: redirectTarget }}>
                <LogIn />
                Sign in
                <ArrowRight />
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/auth" search={{ mode: "signup", redirect: redirectTarget }}>
                Create a Griv account
              </Link>
            </Button>
            <Button variant="ghost" asChild>
              <Link to="/invitations">
                <MailCheck />
                Accept an invitation
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/serve">
                Test Griv Serve without signing in
                <ArrowRight />
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/retail">
                Test Griv Retail without signing in
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </main>
      </div>
    );
  }

  const activeBusinessName = account.activeBusiness?.name;
  const activeBusinessSubtitle = account.activeBusiness
    ? `${account.activeBusiness.city} · ${account.activeBusiness.organization_name || "Independent business"}`
    : "No business registered yet";

  const operations = account.visibleOperations.map((o) => ({
    id: o.id,
    name: o.name,
    locationId: o.location_id,
  }));

  const activeRole: Role = account.activeRole;
  const manage = account.canManageBusiness;
  const hasBusiness = Boolean(account.activeBusiness);

  const nav = [
    { to: "/workspace", label: "Overview", icon: LayoutDashboard },
    ...(hasBusiness && manage
      ? [
          { to: "/workspace/structure", label: "Business structure", icon: Network },
          { to: "/workspace/workforce", label: "People & access", icon: Users },
          { to: "/workspace/features", label: "Business features", icon: Shapes },
          { to: "/workspace/compliance", label: "Compliance", icon: ShieldCheck },
        ]
      : []),
    ...(hasBusiness && (activeRole === "developer" || (manage && account.activeBusiness?.requested_capabilities.includes("API Access")))
      ? [{ to: "/workspace/developer", label: "Developer platform", icon: Code2 }]
      : []),
  ] as const;

  const availableBusinesses = account.businesses.map((b) => ({ id: b.id, name: b.name }));

  const openProfile = () => {
    setProfileSaved(false);
    setProfileName(session?.profile?.display_name ?? "");
    setProfilePhone(session?.profile?.phone ?? "");
    setProfileTitle(session?.profile?.job_title ?? "");
    setPanel("profile");
  };

  const displayUserName = session?.profile?.display_name || user.email || "Griv Account";

  return (
    <div className="min-h-screen bg-card text-foreground">
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col overflow-y-auto bg-blackwood text-blackwood-foreground transition-transform lg:translate-x-0 ${mobile ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex h-20 items-center justify-between px-7">
          <Link to="/">
            <img src="/brand/primary.transparent.logo.png" alt="Griv" className="w-24" />
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label="Close navigation"
            onClick={() => setMobile(false)}
          >
            <X />
          </Button>
        </div>
        <div className="mx-4 border-y border-blackwood-foreground/15 py-4">
          <label className="px-3 text-xs text-blackwood-foreground/55" htmlFor="business-context">
            YOUR BUSINESS
          </label>
          <div className="mt-2 flex items-center gap-2 px-2">
            <span className="grid size-9 shrink-0 place-items-center rounded-md bg-success text-success-foreground">
              <Building2 className="size-4" />
            </span>
            {availableBusinesses.length > 0 ? (
              <select
                id="business-context"
                aria-label="Business context"
                className="min-w-0 flex-1 truncate bg-blackwood text-sm font-semibold outline-none"
                value={account.activeBusiness?.id ?? ""}
                onChange={(e) => account.setActiveBusinessId(e.target.value)}
              >
                {availableBusinesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-blackwood-foreground/75">
                {activeBusinessName || "No business yet"}
              </span>
            )}
          </div>
          <p className="mt-2 px-3 text-xs text-blackwood-foreground/55">{activeBusinessSubtitle}</p>
        </div>
        <nav className="space-y-1 px-4 py-5">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              onClick={() => setMobile(false)}
              className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm ${location.pathname === n.to || (n.to === "/workspace" && location.pathname === "/") ? "bg-primary text-primary-foreground" : "text-blackwood-foreground/75 hover:bg-blackwood-foreground/10"}`}
            >
              <n.icon className="size-4" />
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="px-7 text-xs text-blackwood-foreground/45">OPERATIONS</div>
        <nav className="mt-3 space-y-1 px-4">
          {operations.map((op) => (
            <div key={op.id}><Link
              key={op.id}
              to="/operations/$operationId"
              params={{ operationId: op.id }}
              onClick={() => setMobile(false)}
              className={`flex items-center justify-between rounded-md px-3 py-2.5 text-sm hover:bg-blackwood-foreground/10 ${location.pathname.startsWith(`/operations/${op.id}`) ? "bg-blackwood-foreground/10" : ""}`}
            >
              <span className="flex items-center gap-3">
                <span title={summaries.find(s=>s.op.id===op.id)?.status ?? "Not configured"} className={`size-1.5 shrink-0 rounded-full ${summaries.find(s=>s.op.id===op.id)?.ready ? "bg-success" : "bg-blackwood-foreground/35"}`} />
                {op.name}
              </span>
              <ArrowUpRight className="size-3 text-blackwood-foreground/40" />
            </Link>
            {location.pathname.startsWith(`/operations/${op.id}`) && <div className="ml-7 border-l border-blackwood-foreground/20 pl-2">{OPERATION_SECTIONS.map(section => <Link key={section} to="/operations/$operationId" params={{operationId:op.id}} search={{section}} onClick={()=>setMobile(false)} className="block px-3 py-2 text-xs capitalize text-blackwood-foreground/65 hover:text-blackwood-foreground">{section}</Link>)}</div>}
            </div>
          ))}
        </nav>
        <div className="mt-auto px-5 pb-5">
          <div className="mb-4 flex items-center gap-2 border-t border-blackwood-foreground/15 pt-4 text-xs text-blackwood-foreground/65">
            <UserCheck className="size-4 text-success" />
            Griv Production
          </div>
          <Button
            variant="ghost"
            className="h-auto w-full justify-start px-1 text-blackwood-foreground hover:bg-blackwood-foreground/10 hover:text-blackwood-foreground"
            onClick={openProfile}
          >
            <span className="grid size-9 place-items-center rounded-full bg-highlight text-highlight-foreground">
              {displayUserName.slice(0, 1).toUpperCase() || "G"}
            </span>
            <span className="min-w-0 flex-1 text-left">
              <span className="block truncate text-sm">{displayUserName}</span>
              <span className="text-xs capitalize text-blackwood-foreground/55">
                {account.activeBusiness ? activeRole : "Signed in"}
              </span>
            </span>
            <Settings2 className="size-4" />
          </Button>
        </div>
      </aside>
      {mobile && (
        <div
          className="fixed inset-0 z-30 bg-blackwood/40 lg:hidden"
          onClick={() => setMobile(false)}
        />
      )}
      <div className="lg:ml-60">
        <header className="flex min-h-20 flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3 md:px-10">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Open navigation"
              onClick={() => setMobile(true)}
            >
              <Menu />
            </Button>
            <span className="hidden text-sm text-muted-foreground sm:block">Workspace</span>
            <span className="hidden text-border sm:block">/</span>
            <span className="text-sm font-medium">{activeBusinessName || "Account setup"}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="flex items-center gap-1.5 rounded-md bg-cream px-2.5 py-1.5 text-xs font-medium text-foreground">
              <span className="size-1.5 rounded-full bg-primary" />
              Griv · Browser storage
            </span>
            {account.myPendingInvitations.length > 0 && (
              <Button variant="outline" size="sm" asChild>
                <Link to="/invitations">
                  <MailCheck className="size-3.5" />
                  {account.myPendingInvitations.length} invite
                  {account.myPendingInvitations.length === 1 ? "" : "s"}
                </Link>
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Search workspace"
              onClick={() => setPanel("search")}
            >
              <Search />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Notifications"
              onClick={() => setPanel("notices")}
            >
              <Bell />
            </Button>
          </div>
        </header>
        <main className="mx-auto max-w-[1560px] px-5 py-7 md:px-10 md:py-9">{children}</main>
        <footer className="mx-5 flex flex-wrap items-center justify-between gap-2 border-t border-border py-5 text-xs text-muted-foreground md:mx-10">
          <span>Griv · Business, working together.</span>
          <span>
            Griv Production · Legal verification, credentials, and financial services require separate review
          </span>
        </footer>
      </div>
      <Dialog
        open={panel !== null}
        onOpenChange={(open) => {
          if (!open) setPanel(null);
        }}
      >
        <DialogContent>
          <DialogTitle>
            {panel === "profile"
              ? "Your Griv Account"
              : panel === "search"
                ? "Find an operation"
                : "Notifications"}
          </DialogTitle>
          <DialogDescription>
            {panel === "profile"
              ? "Your personal Griv identity. Businesses and team assignments connect to this account."
              : panel === "search"
                ? "Search operations available to your current assignment."
                : "Recent updates for your Griv account."}
          </DialogDescription>
          {panel === "notices" && (
            <div className="space-y-3 border-t pt-3 text-sm text-muted-foreground">
              <p>
                Signed in as <strong className="text-foreground">{user.email}</strong>.
              </p>
              <p>
                {account.businesses.length} connected{" "}
                {account.businesses.length === 1 ? "business" : "businesses"},{" "}
                {account.myPendingInvitations.length} pending team{" "}
                {account.myPendingInvitations.length === 1 ? "invitation" : "invitations"}.
              </p>
            </div>
          )}
          {panel === "search" && (
            <>
              <input
                aria-label="Search operations"
                className="field"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Operation name…"
              />
              {operations
                .filter((op) => op.name.toLowerCase().includes(query.toLowerCase()))
                .map((op) => (
                  <Button key={op.id} variant="outline" asChild>
                    <Link
                      to="/operations/$operationId"
                      params={{ operationId: op.id }}
                      onClick={() => setPanel(null)}
                    >
                      {op.name}
                      <ArrowUpRight />
                    </Link>
                  </Button>
                ))}
            </>
          )}
          {panel === "profile" && (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void updateAccountProfile({
                  userId: user.id,
                  display_name: profileName,
                  phone: profilePhone,
                  job_title: profileTitle,
                }).then(async () => {
                  await queryClient.invalidateQueries({ queryKey: AUTH_SESSION_QUERY_KEY });
                  setProfileSaved(true);
                });
              }}
            >
              <p className="text-xs text-muted-foreground">Email: {user.email}</p>
              <label className="block text-sm">
                Full name
                <input
                  required
                  className="field mt-1"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                />
              </label>
              <label className="block text-sm">
                Phone number
                <input
                  className="field mt-1"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                />
              </label>
              <label className="block text-sm">
                Job title
                <input
                  className="field mt-1"
                  value={profileTitle}
                  onChange={(e) => setProfileTitle(e.target.value)}
                />
              </label>
              {profileSaved && (
                <p role="status" className="text-xs text-credit">
                  Account profile saved.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button type="submit">
                  <Check />
                  Save profile
                </Button>
                <Button type="button" variant="outline" asChild onClick={() => setPanel(null)}>
                  <Link to="/invitations">Team invitations</Link>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setPanel(null);
                    void signOutAccount(queryClient, navigate);
                  }}
                >
                  <LogOut />
                  Sign out
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
export function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-widest text-muted-foreground">
          {eyebrow}
        </p>
        <h1 className="text-3xl font-semibold md:text-4xl">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}
export function Restricted() {
  return (
    <div className="py-16 text-center">
      <ShieldCheck className="mx-auto mb-4 size-10 text-muted-foreground" />
      <h1 className="text-2xl font-semibold">Assignment required</h1>
      <p className="mt-2 text-muted-foreground">
        This workspace is not available to your current business role or operation assignment.
      </p>
    </div>
  );
}
