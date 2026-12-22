import { describe, expect, it } from "vitest";
import { filterOptions, operationsVisibleTo, pickScope, resolveScope } from "@/lib/operations/scope";
import { comparison, headline, rollup, salesToday, usualByNow, type OperationFacts } from "@/lib/operations/metrics";

const biz = (id: string, name: string, org: string | null) => ({ id, name, owner_user_id: "owner", organization_id: org ? "org1" : null, organization_name: org });
const businesses = [biz("b1", "Marketsquare", "Victor Group"), biz("b2", "Harbour Suites", "Victor Group")];
const locations = [
  { id: "l1", business_id: "b1", name: "Uyo" },
  { id: "l2", business_id: "b1", name: "Eket" },
  { id: "l3", business_id: "b2", name: "Ikot Ekpene" },
];
const op = (id: string, business_id: string, location_id: string, category: "restaurant" | "supermarket" | "hotel", name: string) => ({ id, business_id, location_id, category, name });
const operations = [
  op("o1", "b1", "l1", "supermarket", "Supermarket Uyo"),
  op("o2", "b1", "l2", "supermarket", "Supermarket Eket"),
  op("o3", "b1", "l1", "restaurant", "Restaurant"),
  op("o4", "b2", "l3", "hotel", "Hotel"),
];
const input = { businesses, locations, operations };
const facts = (over: Partial<OperationFacts>): OperationFacts => ({ operationId: "o", currency: "NGN", entries: [], waiting: [], tills: [], pendingApprovals: 0, ...over });
const at = (y: number, m: number, d: number, h: number) => new Date(y, m, d, h).toISOString();
// Tuesday 22 December 2026, 18:40 local time.
const now = new Date(2026, 11, 22, 18, 40);

describe("Owner switcher", () => {
  it("starts across all grouped businesses and names the group", () => {
    const s = resolveScope({}, input);
    expect(s.level).toBe("organisation");
    expect(s.organisationName).toBe("Victor Group");
    expect(s.operations).toHaveLength(4);
    expect(s.businessOptions[0]?.label).toBe("All businesses");
  });
  it("a single ungrouped business starts at the business with no organisation", () => {
    const s = resolveScope({}, { businesses: [biz("b1", "Eni Stores", null)], locations, operations: operations.filter((o) => o.business_id === "b1") });
    expect(s.level).toBe("business");
    expect(s.organisationName).toBeNull();
    expect(s.businessOptions.map((o) => o.label)).toEqual(["Eni Stores"]);
  });
  it("location and operation are independent: one operation type can span locations", () => {
    const type = resolveScope({ biz: "b1", op: "supermarket" }, input);
    expect(type.level).toBe("operation-type");
    expect(type.operations.map((o) => o.id)).toEqual(["o1", "o2"]);
    const place = resolveScope({ biz: "b1", loc: "uyo" }, input);
    expect(place.level).toBe("location");
    expect(place.operations.map((o) => o.id)).toEqual(["o1", "o3"]);
    const one = resolveScope({ biz: "b1", loc: "eket", op: "supermarket" }, input);
    expect(one.level).toBe("operation");
    expect(one.title).toBe("Supermarket / Retail in Eket");
  });
  it("shows a combination that does not exist as unavailable instead of hiding it", () => {
    const s = resolveScope({ biz: "b1", op: "restaurant" }, input);
    const eket = s.locationOptions.find((o) => o.value === "eket");
    expect(eket?.available).toBe(false);
    expect(eket?.detail).toBe("No Restaurant here");
    expect(pickScope({ biz: "b1", op: "restaurant" }, "loc", { value: "eket", available: false })).toEqual({ biz: "b1", loc: "eket" });
    expect(pickScope({ biz: "b1", op: "supermarket" }, "loc", { value: "eket", available: true })).toEqual({ biz: "b1", loc: "eket", op: "supermarket" });
  });
  it("a pair from the address that does not exist never shows another operation's figures", () => {
    const s = resolveScope({ biz: "b1", loc: "eket", op: "restaurant" }, input);
    expect(s.category).toBeNull();
    expect(s.operations.map((o) => o.id)).toEqual(["o2"]);
  });
  it("search words narrow only the columns they match", () => {
    const s = resolveScope({ biz: "b1" }, input);
    expect(filterOptions(s.operationOptions, "restaurant uyo").map((o) => o.label)).toEqual(["Restaurant"]);
    expect(filterOptions(s.locationOptions, "restaurant uyo").map((o) => o.label)).toEqual(["Uyo"]);
    expect(filterOptions(s.businessOptions, "restaurant uyo")).toHaveLength(s.businessOptions.length);
  });
  it("employees see only assigned operations; managers see their whole business only", () => {
    const m = (user_id: string, business_id: string, role: "manager" | "employee", operation_ids: string[]) => ({ user_id, business_id, role, operation_ids, status: "Active" as const });
    const memberships = [m("emp", "b1", "employee", ["o3"]), m("mgr", "b2", "manager", [])];
    expect(operationsVisibleTo("emp", businesses, memberships, operations).map((o) => o.id)).toEqual(["o3"]);
    expect(operationsVisibleTo("mgr", businesses, memberships, operations).map((o) => o.id)).toEqual(["o4"]);
    expect(operationsVisibleTo("owner", businesses, memberships, operations)).toHaveLength(4);
    expect(operationsVisibleTo("emp", businesses, memberships.map((x) => ({ ...x, status: "Suspended" as const })), operations)).toHaveLength(0);
  });
});

describe("Owner overview figures", () => {
  it("counts only today's recorded sales", () => {
    expect(salesToday([{ at: at(2026, 11, 22, 9), amount: 2500 }, { at: at(2026, 11, 21, 9), amount: 9000 }], now)).toBe(2500);
  });
  it("gives no usual-day comparison without an earlier week on the same weekday", () => {
    const entries = [{ at: at(2026, 11, 22, 9), amount: 2500 }, { at: at(2026, 11, 21, 9), amount: 9000 }];
    expect(usualByNow(entries, now)).toBeNull();
    const roll = rollup([facts({ entries })], now);
    expect(comparison(roll.sales[0] ?? { today: 0, usual: null })).toBeNull();
    expect(headline("Eni Stores", roll, now).title).toBe("Eni Stores has taken ₦2.5K today");
  });
  it("compares with earlier same weekdays up to the same time of day", () => {
    const entries = [
      { at: at(2026, 11, 22, 10), amount: 1140 },
      { at: at(2026, 11, 15, 10), amount: 1000 },
      { at: at(2026, 11, 15, 22), amount: 5000 },
    ];
    expect(usualByNow(entries, now)).toBe(1000);
    const roll = rollup([facts({ entries })], now);
    expect(headline("Restaurant in Uyo", roll, now).title).toBe("Restaurant in Uyo is 14% ahead of a usual Tuesday");
  });
  it("never adds sales across currencies", () => {
    const roll = rollup([
      facts({ currency: "NGN", entries: [{ at: at(2026, 11, 22, 9), amount: 1000 }] }),
      facts({ currency: "USD", entries: [{ at: at(2026, 11, 22, 9), amount: 50 }] }),
    ], now);
    expect(roll.sales).toEqual([{ currency: "NGN", today: 1000, usual: null }, { currency: "USD", today: 50, usual: null }]);
  });
  it("says so when nothing is recorded instead of showing zeros as fact", () => {
    const roll = rollup([facts({ currency: null })], now);
    expect(roll.recorded).toBe(false);
    expect(headline("Hotel", roll, now).title).toBe("Hotel has no activity recorded yet");
  });
});
