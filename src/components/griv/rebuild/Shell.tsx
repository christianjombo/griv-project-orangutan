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
  GraduationCap,
  Check,
  LogOut,
  LogIn,
  MailCheck,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePlatform } from "@/lib/sim/rebuild/store";
import { visibleOperations, type Role } from "@/lib/sim/rebuild/model";
import {
  AUTH_SESSION_QUERY_KEY,
  signOutAccount,
  updateAccountProfile,
  useAccountSession,
  useWorkspaceMode,
} from "@/lib/account/auth";
import { useAccountWorkspace } from "@/lib/account/workspace";

export function Shell({ children }: { children: ReactNode }) {
  const [state, update] = usePlatform();
  const { mode, isAuthenticated, setMode } = useWorkspaceMode();
  const { data: session } = useAccountSession();
  const account = useAccountWorkspace();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobile, setMobile] = useState(false);
  const [panel, setPanel] = useState<"notices" | "profile" | "search" | null>(null);
  const [query, setQuery] = useState("");
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileTitle, setProfileTitle] = useState("");
  const [profileSaved, setProfileSaved] = useState(false);

  const isAccount = mode === "account" && isAuthenticated;
  const demoBusiness = state.businesses.find((b) => b.id === state.activeBusinessId);
  const demoOperations = visibleOperations(state);

  const activeBusinessName = isAccount ? account.activeBusiness?.name : demoBusiness?.name;
  const activeBusinessSubtitle = isAccount
    ? account.activeBusiness
      ? `${account.activeBusiness.city} · ${account.activeBusiness.organization_name || "Independent business"}`
      : "No business registered yet"
    : `${demoBusiness?.city ?? ""} · ${demoBusiness?.organizationId ? "Portfolio business" : "Independent business"}`;

  const operations = isAccount
    ? account.visibleOperations.map((o) => ({ id: o.id, name: o.name, locationId: o.location_id }))
    : demoOperations.map((o) => ({ id: o.id, name: o.name, locationId: o.locationId }));

  const activeRole: Role = isAccount ? account.activeRole : state.role;
  const manage = isAccount ? account.canManageBusiness : state.role === "owner" || state.role === "manager";

  const nav = [
    { to: "/workspace", label: "Overview", icon: LayoutDashboard },
    ...(manage
      ? [
          { to: "/workspace/structure", label: "Business structure", icon: Network },
          { to: "/workspace/workforce", label: "People & access", icon: Users },
          ...(!isAccount
            ? [
                { to: "/workspace/features", label: "Business features", icon: Shapes },
                { to: "/workspace/compliance", label: "Compliance", icon: ShieldCheck },
              ]
            : []),
        ]
      : []),
    ...(!isAccount && (manage || state.role === "developer")
      ? [{ to: "/workspace/developer", label: "Developer platform", icon: Code2 }]
      : []),
  ] as const;

  const availableBusinesses = isAccount
    ? account.businesses.map((b) => ({ id: b.id, name: b.name }))
    : state.role === "employee"
      ? state.businesses
          .filter((b) =>
            state.assignments.some(
              (a) => a.id === state.assignmentId && a.status === "Active" && a.businessId === b.id,
            ),
          )
          .map((b) => ({ id: b.id, name: b.name }))
      : state.businesses.map((b) => ({ id: b.id, name: b.name }));

  const openProfile = () => {
    setProfileSaved(false);
    if (isAccount) {
      setProfileName(session?.profile?.display_name ?? "");
      setProfilePhone(session?.profile?.phone ?? "");
      setProfileTitle(session?.profile?.job_title ?? "");
    }
    setPanel("profile");
  };

  const displayUserName = isAccount
    ? session?.profile?.display_name || session?.user?.email || "Griv Account"
    : state.profile.name || "Demo profile";

  return (
    <div className="min-h-screen bg-card text-foreground">
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col bg-blackwood text-blackwood-foreground transition-transform lg:translate-x-0 ${mobile ? "translate-x-0" : "-translate-x-full"}`}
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
            {isAccount ? "YOUR REGISTERED BUSINESS" : "FICTIONAL DEMO BUSINESS"}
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
                value={isAccount ? account.activeBusiness?.id ?? "" : state.activeBusinessId}
                onChange={(e) => {
                  if (isAccount) {
                    account.setActiveBusinessId(e.target.value);
                  } else {
                    update((s) => ({
                      ...s,
                      activeBusinessId: e.target.value,
                      activeLocationId: "",
                      activeOperationId: "",
                    }));
                  }
                }}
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
            <Link
              key={op.id}
              to="/operations/$operationId"
              params={{ operationId: op.id }}
              onClick={() => setMobile(false)}
              className={`flex items-center justify-between rounded-md px-3 py-2.5 text-sm hover:bg-blackwood-foreground/10 ${location.pathname === `/operations/${op.id}` ? "bg-blackwood-foreground/10" : ""}`}
            >
              <span className="flex items-center gap-3">
                <span className="size-1.5 rounded-full bg-success" />
                {op.name}
              </span>
              <ArrowUpRight className="size-3 text-blackwood-foreground/40" />
            </Link>
          ))}
        </nav>
        <div className="mt-auto px-5 pb-5">
          <div className="mb-4 flex items-center gap-2 border-t border-blackwood-foreground/15 pt-4 text-xs text-blackwood-foreground/65">
            {isAccount ? (
              <>
                <UserCheck className="size-4 text-success" />
                Griv Account workspace
              </>
            ) : (
              <>
                <GraduationCap className="size-4" />
                Demo / Training mode
              </>
            )}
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
                {isAccount ? (account.activeBusiness ? activeRole : "Signed in") : `${activeRole} (Demo)`}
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
            {isAccount ? (
              <span className="text-sm font-medium">{activeBusinessName || "Account setup"}</span>
            ) : (
              <select
                aria-label="Location context"
                className="max-w-48 bg-card text-sm font-medium outline-none"
                value={state.activeLocationId}
                onChange={(e) => update((s) => ({ ...s, activeLocationId: e.target.value }))}
              >
                <option value="">All locations</option>
                {state.locations
                  .filter(
                    (l) =>
                      l.businessId === state.activeBusinessId &&
                      (manage || operations.some((op) => op.locationId === l.id)),
                  )
                  .map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
              </select>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {isAccount ? (
              <>
                <span className="flex items-center gap-1.5 rounded-md bg-cream px-2.5 py-1.5 text-xs font-medium text-foreground">
                  <span className="size-1.5 rounded-full bg-primary" />
                  Griv Account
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
                  size="sm"
                  onClick={() => {
                    setMode("demo");
                    void navigate({ to: "/workspace" });
                  }}
                >
                  Explore Demo
                </Button>
              </>
            ) : (
              <>
                <span className="flex items-center gap-1.5 rounded-md bg-success/40 px-2.5 py-1.5 text-xs font-medium text-success-foreground">
                  <span className="size-1.5 rounded-full bg-credit" />
                  Demo / Training · Fictional data
                </span>
                {isAuthenticated ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setMode("account");
                      void navigate({ to: "/workspace" });
                    }}
                  >
                    <UserCheck className="size-3.5" />
                    My Griv Account
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/register">
                      <LogIn className="size-3.5" />
                      Sign in / Register
                    </Link>
                  </Button>
                )}
              </>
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
            {isAccount
              ? "Griv Account · Legal verification and production services are separate"
              : "Demo / Training only · Fictional data isolated from real accounts"}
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
              ? isAccount
                ? "Your Griv Account"
                : "Demo / Training profile"
              : panel === "search"
                ? "Find an operation"
                : "Notifications"}
          </DialogTitle>
          <DialogDescription>
            {panel === "profile"
              ? isAccount
                ? "Your personal Griv identity. Businesses and team assignments connect to this account."
                : "Fictional training identity and access simulation. Isolated from real accounts."
              : panel === "search"
                ? "Search operations available to your current assignment."
                : isAccount
                  ? "Recent updates for your Griv account."
                  : "Activity from this isolated Demo/Training workspace."}
          </DialogDescription>
          {panel === "notices" &&
            (isAccount ? (
              <div className="space-y-3 border-t pt-3 text-sm text-muted-foreground">
                <p>
                  Signed in as <strong className="text-foreground">{session?.user?.email}</strong>.
                </p>
                <p>
                  {account.businesses.length} connected{" "}
                  {account.businesses.length === 1 ? "business" : "businesses"},{" "}
                  {account.myPendingInvitations.length} pending team{" "}
                  {account.myPendingInvitations.length === 1 ? "invitation" : "invitations"}.
                </p>
              </div>
            ) : (
              state.notices.map((n, i) => (
                <div key={i} className="flex gap-3 border-t py-3 text-sm">
                  <Bell className="size-4 shrink-0 text-primary" />
                  {n}
                </div>
              ))
            ))}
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
            isAccount && session?.user ? (
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void updateAccountProfile({
                    userId: session.user!.id,
                    display_name: profileName,
                    phone: profilePhone,
                    job_title: profileTitle,
                  }).then(async () => {
                    await queryClient.invalidateQueries({ queryKey: AUTH_SESSION_QUERY_KEY });
                    setProfileSaved(true);
                  });
                }}
              >
                <p className="text-xs text-muted-foreground">Email: {session.user.email}</p>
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
            ) : (
              <>
                <label className="text-sm">
                  Fictional profile name
                  <input
                    className="field mt-1"
                    value={state.profile.name}
                    onChange={(e) =>
                      update((s) => ({ ...s, profile: { ...s.profile, name: e.target.value } }))
                    }
                  />
                </label>
                <label className="text-sm">
                  Preview assignment (Demo only)
                  <select
                    className="field mt-1"
                    value={state.role === "employee" ? state.assignmentId : state.role}
                    onChange={(e) =>
                      update((s) => {
                        const assignment = s.assignments.find((a) => a.id === e.target.value);
                        return assignment
                          ? {
                              ...s,
                              role: assignment.role,
                              assignmentId: assignment.id,
                              activeBusinessId: assignment.businessId,
                            }
                          : { ...s, role: e.target.value as Role, assignmentId: "" };
                      })
                    }
                  >
                    <option value="owner">Business owner</option>
                    <option value="manager">Business manager</option>
                    <option value="developer">Developer</option>
                    {state.assignments
                      .filter((a) => a.role === "employee" && a.status === "Active")
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} · Employee
                        </option>
                      ))}
                  </select>
                </label>
                <p className="text-xs text-muted-foreground">
                  Demo/Training simulation only. Create a Griv account to register real businesses or
                  accept team invitations.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => setPanel(null)}>
                    <Check />
                    Save Demo profile
                  </Button>
                  <Button variant="outline" asChild onClick={() => setPanel(null)}>
                    <Link to="/register">Create Griv Account</Link>
                  </Button>
                </div>
              </>
            )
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
        This workspace is not available to your current training assignment.
      </p>
    </div>
  );
}
