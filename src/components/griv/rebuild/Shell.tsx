import { Link, useLocation, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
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
import { rollup } from "@/lib/operations/metrics";
import { locationKey, resolveScope, type ScopeSelection } from "@/lib/operations/scope";
import { formatMoneyCompact } from "@/lib/money";
import { ScopeBar } from "./scope/ScopeBar";
import { needsOf } from "./scope/OwnerOverview";

export function Shell({ children }: { children: ReactNode }) {
  const { data: session, isLoading: sessionLoading } = useAccountSession();
  const account = useAccountWorkspace();
  const queryClient = useQueryClient();
  const summaries = useOperationSummaries(account.accessibleOperations);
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
  const search = useSearch({ strict: false });
  const routeParams = useParams({ strict: false });
  const routeOperation = account.accessibleOperations.find((o) => o.id === routeParams.operationId);
  const routeLocation = account.locations.find((l) => l.id === routeOperation?.location_id);

  const selection: ScopeSelection = routeOperation
    ? {
        biz: routeOperation.business_id,
        op: routeOperation.category,
        ...(routeLocation ? { loc: locationKey(routeLocation.name) } : {}),
      }
    : location.pathname === "/workspace" || location.pathname === "/workspace/"
      ? {
          ...(typeof search.biz === "string" ? { biz: search.biz } : {}),
          ...(typeof search.loc === "string" ? { loc: search.loc } : {}),
          ...(typeof search.op === "string" ? { op: search.op } : {}),
        }
      : account.activeBusiness
        ? { biz: account.activeBusiness.id }
        : {};
  const scope = resolveScope(selection, {
    businesses: account.businesses,
    locations: account.locations,
    operations: account.accessibleOperations,
  });
  const scopeBusinessId = scope.businessId;
  const activeBusinessId = account.activeBusiness?.id ?? null;
  const setActiveBusinessId = account.setActiveBusinessId;
  useEffect(() => {
    // Setup pages follow the business picked in the switcher.
    if (scopeBusinessId && scopeBusinessId !== activeBusinessId) setActiveBusinessId(scopeBusinessId);
  }, [scopeBusinessId, activeBusinessId, setActiveBusinessId]);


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

  const activeRole: Role = account.activeRole;
  const manage = account.canManageBusiness;
  const hasBusiness = Boolean(account.activeBusiness);
  const now = new Date();
  const describe = (ids: string[]) => {
    const rows = summaries.filter((s) => ids.includes(s.op.id));
    const roll = rollup(rows.map((s) => s.facts), now);
    const only = roll.sales.length === 1 ? roll.sales[0] : undefined;
    return {
      needs: rows.reduce((n, s) => n + needsOf(s, account.canManage), 0),
      sales: only && only.today > 0 ? formatMoneyCompact(only.today, only.currency) : null,
    };
  };
  const needsYou = describe(scope.operations.map((o) => o.id)).needs;
  const operations = account.accessibleOperations.map((o) => ({
    id: o.id,
    name: o.name,
    place: [
      account.locations.find((l) => l.id === o.location_id)?.name,
      account.businesses.find((b) => b.id === o.business_id)?.name,
    ]
      .filter(Boolean)
      .join(" · "),
  }));

  const setupNav = [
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

  const openProfile = () => {
    setProfileSaved(false);
    setProfileName(session?.profile?.display_name ?? "");
    setProfilePhone(session?.profile?.phone ?? "");
    setProfileTitle(session?.profile?.job_title ?? "");
    setPanel("profile");
  };

  const displayUserName = session?.profile?.display_name || user.email || "Griv Account";
  const onOverview = location.pathname === "/workspace" || location.pathname === "/workspace/";
  const item = (on: boolean) =>
    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${on ? "bg-primary/15 font-semibold" : "hover:bg-primary/10"}`;

  return (
    <div className="min-h-screen bg-card text-foreground">
      <header className="sticky top-0 z-30 flex items-center gap-3 bg-blackwood px-4 py-3 text-blackwood-foreground md:px-6">
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 text-blackwood-foreground hover:bg-blackwood-foreground/10 hover:text-blackwood-foreground lg:hidden"
          aria-label="Open navigation"
          onClick={() => setMobile(true)}
        >
          <Menu />
        </Button>
        <Link to="/workspace" className="hidden shrink-0 sm:block">
          <img src="/brand/primary.transparent.logo.png" alt="Griv" className="w-20" />
        </Link>
        {hasBusiness ? (
          <ScopeBar
            scope={scope}
            selection={selection}
            describe={describe}
            onSelect={(next) => void navigate({ to: "/workspace", search: next })}
          />
        ) : (
          <span className="min-w-0 flex-1 truncate text-sm text-blackwood-foreground/75">No business yet</span>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          {account.myPendingInvitations.length > 0 && (
            <Button variant="outline" size="sm" asChild className="hidden border-blackwood-foreground/30 bg-transparent text-blackwood-foreground sm:inline-flex">
              <Link to="/invitations">
                <MailCheck className="size-3.5" />
                {account.myPendingInvitations.length} invite
                {account.myPendingInvitations.length === 1 ? "" : "s"}
              </Link>
            </Button>
          )}
          <Button
            variant="outline"
            className="border-blackwood-foreground/30 bg-transparent text-blackwood-foreground hover:bg-blackwood-foreground/10 hover:text-blackwood-foreground"
            aria-label="Jump to"
            onClick={() => setPanel("search")}
          >
            <Search />
            <span className="hidden lg:inline">Jump to</span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="hidden text-blackwood-foreground hover:bg-blackwood-foreground/10 hover:text-blackwood-foreground sm:inline-flex"
            aria-label="Notifications"
            onClick={() => setPanel("notices")}
          >
            <Bell />
          </Button>
          <Button
            variant="ghost"
            className="h-auto gap-2 px-1 text-blackwood-foreground hover:bg-blackwood-foreground/10 hover:text-blackwood-foreground"
            aria-label="Your Griv account"
            onClick={openProfile}
          >
            <span className="grid size-9 place-items-center rounded-full bg-highlight text-highlight-foreground">
              {displayUserName.slice(0, 1).toUpperCase() || "G"}
            </span>
            <span className="hidden min-w-0 text-left xl:block">
              <span className="block max-w-36 truncate text-sm font-semibold">{displayUserName}</span>
              <span className="block text-xs capitalize text-blackwood-foreground/65">
                {account.activeBusiness ? activeRole : "Signed in"}
              </span>
            </span>
          </Button>
        </div>
      </header>
      {mobile && (
        <div className="fixed inset-0 z-40 bg-blackwood/40 lg:hidden" onClick={() => setMobile(false)} />
      )}
      <div className="lg:flex">
        <aside
          className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col overflow-y-auto bg-cream p-4 transition-transform lg:sticky lg:top-[60px] lg:z-auto lg:h-[calc(100dvh-60px)] lg:w-60 lg:shrink-0 lg:translate-x-0 ${mobile ? "translate-x-0" : "-translate-x-full"}`}
        >
          <div className="mb-3 flex items-center justify-between lg:hidden">
            <span className="text-sm font-semibold">Menu</span>
            <Button variant="ghost" size="icon" aria-label="Close navigation" onClick={() => setMobile(false)}>
              <X />
            </Button>
          </div>
          <nav aria-label="Workspace" className="space-y-1">
            <Link to="/workspace" search={selection} onClick={() => setMobile(false)} className={item(onOverview)}>
              <LayoutDashboard className="size-4" />
              Overview
            </Link>
            {hasBusiness && (
              <Link to="/workspace" search={selection} hash="needs-you" onClick={() => setMobile(false)} className={item(false)}>
                <Bell className="size-4" />
                <span className="flex-1">Needs you</span>
                {needsYou > 0 && (
                  <span className="grid size-6 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                    {needsYou}
                  </span>
                )}
              </Link>
            )}
          </nav>
          {setupNav.length > 0 && (
            <nav aria-label="Setup and structure" className="mt-5 space-y-1 border-t border-foreground/10 pt-5">
              <p className="px-3 pb-2 text-xs text-muted-foreground">
                Setup and structure{account.activeBusiness ? ` · ${account.activeBusiness.name}` : ""}
              </p>
              {setupNav.map((n) => (
                <Link key={n.to} to={n.to} onClick={() => setMobile(false)} className={item(location.pathname === n.to)}>
                  <n.icon className="size-4" />
                  {n.label}
                </Link>
              ))}
            </nav>
          )}
          <p className="mt-auto flex items-center gap-2 px-3 pt-6 text-xs text-muted-foreground">
            <UserCheck className="size-4" />
            Griv · Saved in this browser
          </p>
        </aside>
        <div className="min-w-0 flex-1">
          <main className="mx-auto max-w-[1560px] px-5 py-7 md:px-10 md:py-9">{children}</main>
          <footer className="mx-5 flex flex-wrap items-center justify-between gap-2 border-t border-border py-5 text-xs text-muted-foreground md:mx-10">
            <span>Griv · Business, working together.</span>
            <span>
              Griv Production · Legal verification, credentials, and financial services require separate review
            </span>
          </footer>
        </div>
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
                ? "Jump to"
                : "Notifications"}
          </DialogTitle>
          <DialogDescription>
            {panel === "profile"
              ? "Your personal Griv identity. Businesses and team assignments connect to this account."
              : panel === "search"
                ? "Open any operation you have access to."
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
                      <span className="min-w-0 truncate">{op.name}{op.place ? ` · ${op.place}` : ""}</span>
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
