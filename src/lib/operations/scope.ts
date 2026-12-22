import { templates, type Category, type Role } from "@/lib/sim/rebuild/model";

/** What the owner has picked in the switcher. Every part is optional and independent. */
export interface ScopeSelection {
  biz?: string | undefined;
  loc?: string | undefined;
  op?: string | undefined;
}
export interface ScopeBusiness {
  id: string;
  name: string;
  owner_user_id: string;
  organization_id: string | null;
  organization_name: string | null;
}
export interface ScopeLocation {
  id: string;
  business_id: string;
  name: string;
}
export interface ScopeOperation {
  id: string;
  business_id: string;
  location_id: string | null;
  name: string;
  category: Category;
}
export interface ScopeMembership {
  business_id: string;
  user_id: string;
  role: Role;
  operation_ids: string[];
  status: "Active" | "Suspended";
}
export type ScopeLevel = "organisation" | "business" | "location" | "operation-type" | "operation";
export interface ScopeOption {
  /** null is the "All …" option. */
  value: string | null;
  label: string;
  detail: string;
  selected: boolean;
  /** false when this option does not exist together with the other held selection. */
  available: boolean;
  operationIds: string[];
}
export interface ResolvedScope<O extends ScopeOperation = ScopeOperation> {
  level: ScopeLevel;
  businessId: string | null;
  businessName: string | null;
  locationKey: string | null;
  locationName: string | null;
  category: Category | null;
  operationLabel: string | null;
  organisationName: string | null;
  /** Human name for headlines, e.g. "Restaurant in Uyo". */
  title: string;
  operations: O[];
  /** Operations of the chosen business(es), before location/operation narrowing. */
  businessOperations: O[];
  businessOptions: ScopeOption[];
  locationOptions: ScopeOption[];
  operationOptions: ScopeOption[];
}

export const locationKey = (name: string) => name.trim().toLowerCase();
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Role a person holds in one business; owners need no membership row. */
export function roleInBusiness(
  userId: string | null,
  business: Pick<ScopeBusiness, "id" | "owner_user_id">,
  memberships: ScopeMembership[],
): Role | null {
  if (!userId) return null;
  const m = memberships.find(
    (x) => x.business_id === business.id && x.user_id === userId && x.status === "Active",
  );
  if (m) return m.role;
  return business.owner_user_id === userId ? "owner" : null;
}

/** Operations a person may see across every business, using the same rule as inside one business. */
export function operationsVisibleTo<O extends ScopeOperation>(
  userId: string | null,
  businesses: ScopeBusiness[],
  memberships: ScopeMembership[],
  operations: O[],
): O[] {
  return operations.filter((op) => {
    const biz = businesses.find((b) => b.id === op.business_id);
    if (!biz) return false;
    const role = roleInBusiness(userId, biz, memberships);
    if (!role) return false;
    if (role !== "employee") return true;
    return memberships.some(
      (m) =>
        m.business_id === biz.id &&
        m.user_id === userId &&
        m.status === "Active" &&
        m.operation_ids.includes(op.id),
    );
  });
}

function categoryLabel(category: Category, ops: ScopeOperation[]) {
  const first = ops[0];
  return ops.length === 1 && first ? first.name : templates[category].label;
}

export function resolveScope<O extends ScopeOperation>(
  sel: ScopeSelection,
  input: { businesses: ScopeBusiness[]; locations: ScopeLocation[]; operations: O[] },
): ResolvedScope<O> {
  const businesses = input.businesses;
  const only = businesses.length === 1 ? businesses[0] : undefined;
  const business = businesses.find((b) => b.id === sel.biz) ?? only ?? null;
  const businessOperations = business
    ? input.operations.filter((o) => o.business_id === business.id)
    : input.operations;

  const locationOf = (op: ScopeOperation) => input.locations.find((l) => l.id === op.location_id);
  const keyOf = (op: ScopeOperation) => {
    const l = locationOf(op);
    return l ? locationKey(l.name) : null;
  };

  const locationNames = new Map<string, string>();
  for (const op of businessOperations) {
    const l = locationOf(op);
    if (l && !locationNames.has(locationKey(l.name))) locationNames.set(locationKey(l.name), l.name.trim());
  }
  const categories = [...new Set(businessOperations.map((o) => o.category))];

  let locKey = sel.loc && locationNames.has(locationKey(sel.loc)) ? locationKey(sel.loc) : null;
  let category = categories.find((c) => c === sel.op) ?? null;
  const match = (l: string | null, c: Category | null) =>
    businessOperations.filter((o) => (!l || keyOf(o) === l) && (!c || o.category === c));
  // A pair that does not exist keeps the place and drops the operation type.
  if (locKey && category && match(locKey, category).length === 0) category = null;
  if (locKey && match(locKey, null).length === 0) locKey = null;
  const operations = match(locKey, category);

  const level: ScopeLevel = category
    ? locKey || operations.length === 1
      ? "operation"
      : "operation-type"
    : locKey
      ? "location"
      : business
        ? "business"
        : "organisation";

  const orgNames = [...new Set(businesses.map((b) => b.organization_name).filter((n): n is string => Boolean(n)))];
  const organisationName = business
    ? business.organization_name
    : orgNames.length === 1
      ? (orgNames[0] ?? null)
      : orgNames.length > 1
        ? "All groups"
        : null;

  const locationName = locKey ? (locationNames.get(locKey) ?? null) : null;
  const operationLabel = category ? categoryLabel(category, match(null, category)) : null;
  const base = business?.name ?? organisationName ?? "Your businesses";
  const title =
    operationLabel && locationName
      ? `${operationLabel} in ${locationName}`
      : operationLabel
        ? operationLabel
        : locationName
          ? `${base} in ${locationName}`
          : base;

  const countFor = (ops: ScopeOperation[]) => {
    const locs = new Set(ops.map(keyOf).filter(Boolean));
    return `${plural(locs.size, "location")}, ${plural(ops.length, "operation")}`;
  };
  const ids = (ops: ScopeOperation[]) => ops.map((o) => o.id);

  const businessOptions: ScopeOption[] = [
    ...(businesses.length > 1
      ? [{ value: null, label: "All businesses", detail: countFor(input.operations), selected: !business, available: true, operationIds: ids(input.operations) }]
      : []),
    ...businesses.map((b) => {
      const ops = input.operations.filter((o) => o.business_id === b.id);
      return { value: b.id, label: b.name, detail: countFor(ops), selected: business?.id === b.id, available: true, operationIds: ids(ops) };
    }),
  ];
  const locationOptions: ScopeOption[] = [
    { value: null, label: "All locations", detail: plural(locationNames.size, "location"), selected: !locKey, available: true, operationIds: ids(match(null, category)) },
    ...[...locationNames.entries()].map(([key, name]) => {
      const ops = match(key, category);
      return {
        value: key,
        label: name,
        detail: ops.length ? plural(ops.length, "operation") : `No ${operationLabel ?? "operation"} here`,
        selected: locKey === key,
        available: ops.length > 0,
        operationIds: ids(ops),
      };
    }),
  ];
  const operationOptions: ScopeOption[] = [
    { value: null, label: "All operations", detail: plural(match(locKey, null).length, "operation"), selected: !category, available: true, operationIds: ids(match(locKey, null)) },
    ...categories.map((c) => {
      const all = match(null, c);
      const ops = match(locKey, c);
      const places = new Set(all.map(keyOf).filter(Boolean)).size;
      return {
        value: c,
        label: categoryLabel(c, all),
        detail: ops.length ? (places > 1 && !locKey ? plural(places, "location") : (locationOf(ops[0] ?? all[0] ?? { id: "", business_id: "", location_id: null, name: "", category: c })?.name ?? "No location yet")) : `Not in ${locationName ?? "this place"}`,
        selected: category === c,
        available: ops.length > 0,
        operationIds: ids(ops),
      };
    }),
  ];

  return {
    level,
    businessId: business?.id ?? null,
    businessName: business?.name ?? null,
    locationKey: locKey,
    locationName,
    category,
    operationLabel,
    organisationName,
    title,
    operations,
    businessOperations,
    businessOptions,
    locationOptions,
    operationOptions,
  };
}

/** Next selection after picking one option; a pick that conflicts with the other held part clears that part. */
export function pickScope(
  current: ScopeSelection,
  column: "biz" | "loc" | "op",
  option: Pick<ScopeOption, "value" | "available">,
): ScopeSelection {
  const next: ScopeSelection = { ...current };
  if (column === "biz") return option.value ? { biz: option.value } : {};
  if (option.value) next[column] = option.value;
  else delete next[column];
  if (!option.available) delete next[column === "loc" ? "op" : "loc"];
  return next;
}

/** Search words narrow only the columns they match, so "restaurant uyo" finds one of each. */
export function filterOptions(options: ScopeOption[], query: string): ScopeOption[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const named = options.filter((o) => o.value !== null);
  const relevant = words.filter((w) => named.some((o) => o.label.toLowerCase().includes(w)));
  if (relevant.length === 0) return options;
  return named.filter((o) => relevant.some((w) => o.label.toLowerCase().includes(w)));
}
