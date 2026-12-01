import { Link, useLocation } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  Network,
  Users,
  Shapes,
  ShieldCheck,
  Code2,
  Bell,
  ChevronDown,
  Plus,
  ArrowUpRight,
  Menu,
  X,
  Search,
  Settings2,
  Building2,
  GraduationCap,
  Package,
  Wallet,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePlatform } from "@/lib/sim/rebuild/store";
import { visibleOperations, type Role } from "@/lib/sim/rebuild/model";
export function Shell({ children }: { children: ReactNode }) {
  const [state, update] = usePlatform();
  const location = useLocation();
  const [mobile, setMobile] = useState(false);
  const [panel, setPanel] = useState<"notices" | "profile" | "search" | null>(null);
  const [query, setQuery] = useState("");
  const business = state.businesses.find((b) => b.id === state.activeBusinessId);
  const operations = visibleOperations(state);
  const manage = state.role === "owner" || state.role === "manager";
  const nav = [
    { to: "/workspace", label: "Overview", icon: LayoutDashboard },
    ...(manage
      ? [
          { to: "/workspace/structure", label: "Business structure", icon: Network },
          { to: "/workspace/workforce", label: "People & access", icon: Users },
          { to: "/workspace/features", label: "Business features", icon: Shapes },
          { to: "/workspace/compliance", label: "Compliance", icon: ShieldCheck },
        ]
      : []),
    ...(manage || state.role === "developer"
      ? [{ to: "/workspace/developer", label: "Developer platform", icon: Code2 }]
      : []),
  ] as const;
  const availableBusinesses =
    state.role === "employee"
      ? state.businesses.filter((b) =>
          state.assignments.some(
            (a) => a.id === state.assignmentId && a.status === "Active" && a.businessId === b.id,
          ),
        )
      : state.businesses;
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
            YOUR BUSINESS
          </label>
          <div className="mt-2 flex items-center gap-2 px-2">
            <span className="grid size-9 shrink-0 place-items-center rounded-md bg-success text-success-foreground">
              <Building2 className="size-4" />
            </span>
            <select
              id="business-context"
              aria-label="Business context"
              className="min-w-0 flex-1 truncate bg-blackwood text-sm font-semibold outline-none"
              value={state.activeBusinessId}
              onChange={(e) =>
                update((s) => ({
                  ...s,
                  activeBusinessId: e.target.value,
                  activeLocationId: "",
                  activeOperationId: "",
                }))
              }
            >
              {availableBusinesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <p className="mt-2 px-3 text-xs text-blackwood-foreground/55">
            {business?.city} ·{" "}
            {business?.organizationId ? "Portfolio business" : "Independent business"}
          </p>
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
            <GraduationCap className="size-4" /> Training workspace
          </div>
          <Button
            variant="ghost"
            className="h-auto w-full justify-start px-1 text-blackwood-foreground hover:bg-blackwood-foreground/10 hover:text-blackwood-foreground"
            onClick={() => setPanel("profile")}
          >
            <span className="grid size-9 place-items-center rounded-full bg-highlight text-highlight-foreground">
              {state.profile.name.slice(0, 1) || "G"}
            </span>
            <span className="flex-1 text-left">
              <span className="block text-sm">{state.profile.name || "Your account"}</span>
              <span className="text-xs capitalize text-blackwood-foreground/55">{state.role}</span>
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
          </div>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 rounded-md bg-success/40 px-2.5 py-1.5 text-xs font-medium text-success-foreground">
              <span className="size-1.5 rounded-full bg-credit" />
              Fictional training data
            </span>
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
          <span>Training only · No production transactions</span>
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
              ? "Your workspace profile"
              : panel === "search"
                ? "Find an operation"
                : "Notifications"}
          </DialogTitle>
          <DialogDescription>
            {panel === "profile"
              ? "Training identity and access simulation. This is not a production account."
              : panel === "search"
                ? "Search operations available to your current assignment."
                : "Activity from this isolated training workspace."}
          </DialogDescription>
          {panel === "notices" &&
            state.notices.map((n, i) => (
              <div key={i} className="flex gap-3 border-t py-3 text-sm">
                <Bell className="size-4 shrink-0 text-primary" />
                {n}
              </div>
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
            <>
              <label className="text-sm">
                Name
                <input
                  className="field mt-1"
                  value={state.profile.name}
                  onChange={(e) =>
                    update((s) => ({ ...s, profile: { ...s.profile, name: e.target.value } }))
                  }
                />
              </label>
              <label className="text-sm">
                Preview assignment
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
                Preview access only. Real identity, invitations and server-enforced permissions are
                not connected.
              </p>
              <Button onClick={() => setPanel(null)}>
                <Check />
                Save profile
              </Button>
            </>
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
