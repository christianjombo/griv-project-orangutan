import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Plus,
  MapPin,
  ArrowRight,
  UtensilsCrossed,
  ShoppingBasket,
  Wine,
  Music2,
  BedDouble,
  Package,
  CircleCheck,
  Circle,
  ShieldCheck,
  Users,
  Shapes,
  Clock3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePlatform } from "@/lib/sim/rebuild/store";
import {
  canManage,
  setupReady,
  templates,
  visibleOperations,
  type Category,
} from "@/lib/sim/rebuild/model";
import { PRODUCT_LABELS } from "@/lib/hierarchy/model";
import { PageTitle } from "./Shell";
export const categoryIcons = {
  restaurant: UtensilsCrossed,
  supermarket: ShoppingBasket,
  bar: Wine,
  nightclub: Music2,
  hotel: BedDouble,
  shortlet: BedDouble,
  store: Package,
  distribution: Package,
  services: Users,
  processing: Shapes,
  pharmacy: ShieldCheck,
  property: BedDouble,
};
export function Overview() {
  const [state] = usePlatform();
  const business = state.businesses.find((b) => b.id === state.activeBusinessId);
  const ops = visibleOperations(state).filter(
    (op) => !state.activeLocationId || op.locationId === state.activeLocationId,
  );
  const ready = ops.filter(setupReady).length;
  return (
    <>
      <PageTitle
        eyebrow="BUSINESS OVERVIEW"
        title={`Good to see you, ${state.profile.name.split(" ")[0] || "there"}.`}
        description={`Here’s what’s happening across ${business?.name || "your business"}.`}
        action={
          canManage(state) ? (
            <Button asChild>
              <Link to="/register">
                <Plus />
                Create a business
              </Link>
            </Button>
          ) : undefined
        }
      />
      <section className="mb-9 grid gap-6 border-y border-border py-7 md:grid-cols-[1fr_auto]">
        <div>
          <div className="mb-4 flex items-center gap-2 text-sm">
            <span className="grid size-8 place-items-center rounded-md bg-success text-success-foreground">
              <ShoppingBasket className="size-4" />
            </span>
            <span className="font-semibold">{business?.name}</span>
            <span className="text-muted-foreground">·</span>
            <MapPin className="size-3 text-muted-foreground" />
            <span className="text-muted-foreground">
              {business?.city}, {business?.country}
            </span>
          </div>
          <h2 className="max-w-xl text-2xl font-medium">
            One business. Every operation.
            <br />
            <span className="text-muted-foreground">All working together.</span>
          </h2>
          <p className="mt-3 text-sm text-muted-foreground">
            {ready === ops.length
              ? "Your operations are configured for training."
              : `${ops.length - ready} operations have setup tasks to finish.`}
          </p>
        </div>
        <div className="flex items-center gap-8 self-center md:border-l md:pl-10">
          <div>
            <div className="text-4xl font-semibold">{ops.length.toString().padStart(2, "0")}</div>
            <div className="mt-2 text-xs text-muted-foreground">Operations</div>
          </div>
          <div>
            <div className="text-4xl font-semibold">
              {state.locations
                .filter((l) => l.businessId === business?.id)
                .length.toString()
                .padStart(2, "0")}
            </div>
            <div className="mt-2 text-xs text-muted-foreground">Locations</div>
          </div>
          <div>
            <div className="text-4xl font-semibold text-primary">
              {ready}/{ops.length}
            </div>
            <div className="mt-2 text-xs text-muted-foreground">Setup complete</div>
          </div>
        </div>
      </section>
      <section>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold">Your operations</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Different ways of working. One connected workspace.
            </p>
          </div>
          {canManage(state) && (
            <Button variant="outline" asChild>
              <Link to="/workspace/structure">
                <Plus />
                Add operation
              </Link>
            </Button>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {ops.map((op, i) => {
            const Icon = categoryIcons[op.category];
            const tasks = templates[op.category].tasks;
            const done = tasks.filter((t) => op.setup[t]?.trim()).length;
            return (
              <Link
                key={op.id}
                to="/operations/$operationId"
                params={{ operationId: op.id }}
                className="group flex min-h-64 flex-col rounded-lg border border-border bg-card p-5 transition-colors hover:border-primary"
              >
                <div className="mb-6 flex items-start justify-between">
                  <span
                    className={`grid size-12 place-items-center rounded-lg ${i % 3 === 0 ? "bg-success/50 text-success-foreground" : i % 3 === 1 ? "bg-cream text-primary" : "bg-highlight/60 text-highlight-foreground"}`}
                  >
                    <Icon className="size-6" />
                  </span>
                  <ArrowUpRight className="size-4 text-muted-foreground group-hover:text-primary" />
                </div>
                <h3 className="text-lg font-semibold">{op.name}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {PRODUCT_LABELS[templates[op.category].product]} ·{" "}
                  {state.locations.find((l) => l.id === op.locationId)?.name}
                </p>
                <div className="mt-auto pt-6">
                  <div className="mb-2 flex justify-between text-xs">
                    <span
                      className={done === tasks.length ? "text-credit" : "text-muted-foreground"}
                    >
                      {done === tasks.length ? "Ready for training" : "Setup in progress"}
                    </span>
                    <span>
                      {done}/{tasks.length}
                    </span>
                  </div>
                  <div className="flex gap-1">
                    {tasks.map((t, j) => (
                      <span
                        key={t}
                        className={`h-1 flex-1 rounded-full ${j < done ? "bg-primary" : "bg-muted"}`}
                      />
                    ))}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
      <div className="mt-10 grid gap-10 xl:grid-cols-[1.4fr_1fr]">
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-semibold">Next on your list</h2>
            <span className="text-xs text-muted-foreground">
              {ops.filter((op) => !setupReady(op)).length} open tasks
            </span>
          </div>
          {ops
            .filter((op) => !setupReady(op))
            .slice(0, 3)
            .map((op) => (
              <Link
                key={op.id}
                to="/operations/$operationId"
                params={{ operationId: op.id }}
                className="flex items-center gap-4 border-t py-4"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted">
                  <Clock3 className="size-4 text-muted-foreground" />
                </span>
                <div className="flex-1">
                  <p className="text-sm font-medium">Finish {op.name.toLowerCase()} setup</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {templates[op.category].tasks.find((t) => !op.setup[t]?.trim())}
                  </p>
                </div>
                <ArrowRight className="size-4" />
              </Link>
            ))}
          {ops.every(setupReady) && (
            <div className="flex gap-3 border-t py-5 text-sm">
              <CircleCheck className="size-5 text-credit" />
              All operation setup tasks are complete.
            </div>
          )}
        </section>
        <section>
          <h2 className="mb-4 text-xl font-semibold">Business essentials</h2>
          {[
            {
              icon: ShieldCheck,
              label: "Business verification",
              detail: business?.verification || "Information required",
              to: "/workspace/compliance",
            },
            {
              icon: Users,
              label: "People & access",
              detail: `${state.assignments.filter((a) => a.businessId === business?.id).length} people assigned`,
              to: "/workspace/workforce",
            },
            {
              icon: Shapes,
              label: "Business features",
              detail: `${state.features.filter((f) => f.businessId === business?.id).length} capability requests`,
              to: "/workspace/features",
            },
          ].map((item) =>
            canManage(state) ? (
              <Link key={item.to} to={item.to} className="flex items-center gap-4 border-t py-4">
                <item.icon className="size-5 text-muted-foreground" />
                <div className="flex-1">
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{item.detail}</p>
                </div>
                <ArrowUpRight className="size-4" />
              </Link>
            ) : null,
          )}
        </section>
      </div>
      <section className="mt-8 flex flex-wrap items-center justify-between gap-3 border-y border-border bg-muted/40 px-5 py-4">
        <div>
          <p className="text-sm font-medium">A clean start for your business.</p>
          <p className="mt-1 text-xs text-muted-foreground">
            No financial history yet. Revenue appears only when connected operations generate
            records.
          </p>
        </div>
        <span className="text-xs font-medium text-muted-foreground">Training · NGN</span>
      </section>
    </>
  );
}
