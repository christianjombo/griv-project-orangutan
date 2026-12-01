import { useState } from "react";
import { Plus, RotateCcw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import {
  addMenuItem,
  addStation,
  addTable,
  addZone,
  assignStaffMember,
  SERVE_ROLES,
  type MenuCategory,
  type ScenarioId,
  type ServeRole,
  type ServeState,
  type StationKind,
  type ZoneKind,
} from "@/lib/serve";

export function SetupWorkspace({
  state,
  onMutate,
  onLoadScenario,
  onReset,
}: {
  state: ServeState;
  onMutate: (fn: (s: ServeState) => ServeState, okMsg: string) => void;
  onLoadScenario: (scenario: ScenarioId, withVip?: boolean) => void;
  onReset: () => void;
}) {
  const [zoneName, setZoneName] = useState("");
  const [zoneKind, setZoneKind] = useState<ZoneKind>("dining");
  const [tableName, setTableName] = useState("");
  const [tableZoneId, setTableZoneId] = useState(state.zones[0]?.id ?? "");
  const [tableSeats, setTableSeats] = useState("4");
  const [stationName, setStationName] = useState("");
  const [stationKind, setStationKind] = useState<StationKind>("kitchen");
  const [stationOpName, setStationOpName] = useState("");
  const [menuName, setMenuName] = useState("");
  const [menuPrice, setMenuPrice] = useState("");
  const [menuCat, setMenuCat] = useState<MenuCategory>("food");
  const [menuStationId, setMenuStationId] = useState(state.stations[0]?.id ?? "");
  const [menuPortionMl, setMenuPortionMl] = useState("");
  const [staffName, setStaffName] = useState("");
  const [staffRole, setStaffRole] = useState<ServeRole>("waiter");

  const resolvedZoneId = tableZoneId || state.zones[0]?.id || "";
  const resolvedStationId = menuStationId || state.stations[0]?.id || "";

  return (
    <div className="space-y-8">
      <section className="rounded-xl border bg-cream/60 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Sample Serve scenarios (fictional)</h2>
            <p className="text-xs text-muted-foreground">
              Populate this operation with labelled fictional tables, stations, menu items, recipes
              and stock locations to test multi-role workflows.
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={onReset}>
            <RotateCcw className="size-3.5" />
            Reset operation
          </Button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => onLoadScenario("eni-stores", true)}>
            <Sparkles className="size-3.5" />
            Eni Stores + Emmanuel VIP (₦24k + ₦360k / 6)
          </Button>
          <Button size="sm" variant="outline" onClick={() => onLoadScenario("eni-stores", false)}>
            Eni Stores (clean)
          </Button>
          <Button size="sm" variant="outline" onClick={() => onLoadScenario("single-restaurant")}>
            Single Restaurant
          </Button>
          <Button size="sm" variant="outline" onClick={() => onLoadScenario("club-uranium")}>
            Club Uranium (Nightclub)
          </Button>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border bg-card p-5 space-y-4">
          <h2 className="text-base font-semibold">Zones & tables ({state.tables.length})</h2>
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              onMutate((s) => addZone(s, { name: zoneName, kind: zoneKind }), `Added zone ${zoneName}`);
              setZoneName("");
            }}
          >
            <input
              className="field flex-1"
              placeholder="New zone (e.g. VIP Section)"
              value={zoneName}
              onChange={(e) => setZoneName(e.target.value)}
            />
            <select
              className="field w-32"
              value={zoneKind}
              onChange={(e) => setZoneKind(e.target.value as ZoneKind)}
            >
              <option value="dining">Dining</option>
              <option value="bar">Bar</option>
              <option value="lounge">Lounge</option>
              <option value="vip">VIP</option>
              <option value="outdoor">Outdoor</option>
            </select>
            <Button type="submit" size="sm">
              <Plus className="size-4" />
              Zone
            </Button>
          </form>

          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              onMutate(
                (s) =>
                  addTable(s, {
                    name: tableName,
                    zoneId: resolvedZoneId,
                    seats: Number(tableSeats),
                  }),
                `Added table ${tableName}`,
              );
              setTableName("");
            }}
          >
            <input
              className="field flex-1"
              placeholder="New table (e.g. VIP Table 04)"
              value={tableName}
              onChange={(e) => setTableName(e.target.value)}
            />
            <select
              className="field w-40"
              value={resolvedZoneId}
              onChange={(e) => setTableZoneId(e.target.value)}
            >
              {state.zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={40}
              className="field w-20"
              value={tableSeats}
              onChange={(e) => setTableSeats(e.target.value)}
            />
            <Button type="submit" size="sm" disabled={state.zones.length === 0}>
              <Plus className="size-4" />
              Table
            </Button>
          </form>

          <div className="divide-y text-sm">
            {state.tables.map((t) => {
              const z = state.zones.find((x) => x.id === t.zoneId);
              return (
                <div key={t.id} className="flex items-center justify-between py-2">
                  <span>
                    <span className="font-medium">{t.name}</span>{" "}
                    <span className="text-xs text-muted-foreground">· {z?.name}</span>
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {t.seats} seats · {t.status}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border bg-card p-5 space-y-4">
          <h2 className="text-base font-semibold">Fulfillment stations ({state.stations.length})</h2>
          <form
            className="grid gap-2 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              onMutate(
                (s) =>
                  addStation(s, {
                    name: stationName,
                    kind: stationKind,
                    fulfillingOperationName: stationOpName,
                  }),
                `Added station ${stationName}`,
              );
              setStationName("");
              setStationOpName("");
            }}
          >
            <input
              className="field"
              placeholder="Station name (e.g. Grill Station)"
              value={stationName}
              onChange={(e) => setStationName(e.target.value)}
            />
            <select
              className="field"
              value={stationKind}
              onChange={(e) => setStationKind(e.target.value as StationKind)}
            >
              <option value="kitchen">Kitchen</option>
              <option value="grill">Grill</option>
              <option value="bar">Bar</option>
              <option value="pastry">Pastry</option>
              <option value="pass">Pass</option>
            </select>
            <input
              className="field sm:col-span-2"
              placeholder="Fulfilling operation name (optional for cross-operation routing)"
              value={stationOpName}
              onChange={(e) => setStationOpName(e.target.value)}
            />
            <Button type="submit" size="sm" className="w-fit">
              <Plus className="size-4" />
              Add station
            </Button>
          </form>
          <div className="divide-y text-sm">
            {state.stations.map((st) => (
              <div key={st.id} className="flex items-center justify-between py-2">
                <div>
                  <p className="font-medium">{st.name}</p>
                  <p className="text-xs text-muted-foreground">{st.operationName}</p>
                </div>
                <span className="rounded bg-muted px-2 py-0.5 text-xs uppercase">{st.kind}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border bg-card p-5 space-y-4">
          <h2 className="text-base font-semibold">Menu & pricing ({state.menu.length})</h2>
          <form
            className="grid gap-2 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              onMutate(
                (s) =>
                  addMenuItem(s, {
                    name: menuName,
                    category: menuCat,
                    price: Number(menuPrice),
                    stationId: resolvedStationId,
                    portionMl: menuPortionMl ? Number(menuPortionMl) : null,
                  }),
                `Added ${menuName} to menu`,
              );
              setMenuName("");
              setMenuPrice("");
              setMenuPortionMl("");
            }}
          >
            <input
              className="field"
              placeholder="Item name"
              value={menuName}
              onChange={(e) => setMenuName(e.target.value)}
            />
            <input
              type="number"
              min={1}
              className="field"
              placeholder={`Price (${state.meta.currency})`}
              value={menuPrice}
              onChange={(e) => setMenuPrice(e.target.value)}
            />
            <select
              className="field"
              value={menuCat}
              onChange={(e) => setMenuCat(e.target.value as MenuCategory)}
            >
              <option value="food">Food</option>
              <option value="drink">Drink</option>
              <option value="spirit_pour">Spirit pour</option>
              <option value="bottle">Bottle / VIP</option>
              <option value="cocktail">Cocktail</option>
            </select>
            <select
              className="field"
              value={resolvedStationId}
              onChange={(e) => setMenuStationId(e.target.value)}
            >
              {state.stations.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={0}
              className="field"
              placeholder="Portion ml (e.g. 45 or 90)"
              value={menuPortionMl}
              onChange={(e) => setMenuPortionMl(e.target.value)}
            />
            <Button type="submit" size="sm" disabled={state.stations.length === 0}>
              <Plus className="size-4" />
              Add menu item
            </Button>
          </form>
          <div className="divide-y text-sm">
            {state.menu.map((m) => (
              <div key={m.id} className="flex items-center justify-between py-2">
                <div>
                  <p className="font-medium">
                    {m.name}{" "}
                    {!m.available && (
                      <span className="ml-1 rounded bg-destructive/15 px-1.5 py-0.5 text-[10px] text-destructive">
                        86 / Out
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {state.stations.find((st) => st.id === m.stationId)?.name}
                    {m.portionMl ? ` · ${m.portionMl} ml` : ""}
                  </p>
                </div>
                <span className="font-mono font-semibold">
                  {formatMoney(m.price, state.meta.currency, { decimals: false })}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border bg-card p-5 space-y-4">
          <h2 className="text-base font-semibold">Staff & role assignments ({state.staff.length})</h2>
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              onMutate(
                (s) =>
                  assignStaffMember(s, {
                    name: staffName,
                    role: staffRole,
                    stationIds: [],
                    zoneIds: [],
                  }),
                `Assigned ${staffName}`,
              );
              setStaffName("");
            }}
          >
            <input
              className="field flex-1"
              placeholder="Staff name"
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
            />
            <select
              className="field w-44"
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value as ServeRole)}
            >
              {(Object.keys(SERVE_ROLES) as ServeRole[]).map((r) => (
                <option key={r} value={r}>
                  {SERVE_ROLES[r].label}
                </option>
              ))}
            </select>
            <Button type="submit" size="sm">
              <Plus className="size-4" />
              Assign
            </Button>
          </form>
          <div className="divide-y text-sm">
            {state.staff.map((st) => (
              <div key={st.id} className="flex items-center justify-between py-2">
                <div>
                  <p className="font-medium">{st.name}</p>
                  <p className="text-xs text-muted-foreground">{SERVE_ROLES[st.role].label}</p>
                </div>
                <span className="font-mono text-xs text-muted-foreground">
                  {st.maxDiscountPct > 0 ? `Max disc ${st.maxDiscountPct}%` : "No self-discount"}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}