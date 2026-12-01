/**
 * REPLACEABLE HIERARCHY REPOSITORY BOUNDARY (Phase 02).
 *
 * UI and domain services depend on `HierarchyRepository`, never on internal sim structures.
 * A future persistent backend can implement this interface with tenant-aware server authorization.
 *
 * Isolation guarantee: every returned record/collection is a deeply frozen clone so mutations
 * in callers or one environment can never leak into cached datasets or the other environment.
 */
import { getDataset, type SimEnv } from "@/lib/sim/dataset";
import { businessStore } from "@/lib/demo/settings/business";
import type {
  AccountOwnership,
  AccountUsage,
  Business,
  HierarchySnapshot,
  LegalEntity,
  LegalRelationship,
  Location,
  Operation,
  Organization,
  ProductEnablement,
  Resource,
  ResourceKind,
  Zone,
} from "./model";
import { NOVA_LEGAL_ENTITY_ID, projectNovaLegalEntity } from "./seed";

export interface HierarchyRepository {
  readonly env: SimEnv;
  /** Always true for the simulated repository; Live here is simulated, not real transactions. */
  readonly simulated: boolean;
  getSnapshot(): Readonly<HierarchySnapshot>;
  defaultBusinessId(): string;
  listOrganizations(): readonly Organization[];
  listBusinesses(filter?: { organizationId?: string | null }): readonly Business[];
  getBusiness(businessId: string): Business | undefined;
  listLegalEntities(): readonly LegalEntity[];
  legalEntitiesOf(businessId: string): readonly { relationship: LegalRelationship; entity: LegalEntity }[];
  locationsOf(businessId: string): readonly Location[];
  operationsOf(scope: { businessId?: string; locationId?: string }): readonly Operation[];
  productEnablementsOf(operationId: string): readonly ProductEnablement[];
  zonesOf(scope: { businessId?: string; locationId?: string; operationId?: string }): readonly Zone[];
  resourcesOf(scope: {
    businessId?: string;
    locationId?: string;
    operationId?: string;
    zoneId?: string;
    kind?: ResourceKind;
  }): readonly Resource[];
  accountHolder(accountId: string): { ownership: AccountOwnership; holder: LegalEntity } | undefined;
  accountUsagesOf(filter: { accountId?: string; businessId?: string }): readonly AccountUsage[];
}

function freezeClone<T>(value: T): T {
  const cloned = structuredClone(value);
  const seen = new WeakSet<object>();
  const walk = (v: unknown) => {
    if (v && typeof v === "object" && !seen.has(v)) {
      seen.add(v);
      Object.freeze(v);
      for (const child of Object.values(v as Record<string, unknown>)) walk(child);
    }
  };
  walk(cloned);
  return cloned;
}

/**
 * Read snapshot from the environment's simulated dataset and project Nova Retail's
 * authoritative legal entity fields live from `businessStore` (single source of truth).
 */
function readEnvSnapshot(env: SimEnv): HierarchySnapshot {
  const base = getDataset(env).hierarchy;
  const novaLegal = projectNovaLegalEntity(businessStore.get());
  const legalEntities = base.legalEntities.map((le) => (le.id === NOVA_LEGAL_ENTITY_ID ? novaLegal : le));
  return freezeClone({ ...base, legalEntities });
}

export function createSimHierarchyRepository(env: SimEnv): HierarchyRepository {
  return {
    env,
    simulated: true,
    getSnapshot: () => readEnvSnapshot(env),
    defaultBusinessId: () => readEnvSnapshot(env).defaultBusinessId,
    listOrganizations: () => readEnvSnapshot(env).organizations,
    listBusinesses: (filter) => {
      const all = readEnvSnapshot(env).businesses;
      if (!filter || !("organizationId" in filter)) return all;
      return freezeClone(all.filter((b) => b.organizationId === filter.organizationId));
    },
    getBusiness: (businessId) => readEnvSnapshot(env).businesses.find((b) => b.id === businessId),
    listLegalEntities: () => readEnvSnapshot(env).legalEntities,
    legalEntitiesOf: (businessId) => {
      const snap = readEnvSnapshot(env);
      const byId = new Map(snap.legalEntities.map((e) => [e.id, e]));
      const out = snap.legalRelationships
        .filter((r) => r.businessId === businessId)
        .flatMap((relationship) => {
          const entity = byId.get(relationship.legalEntityId);
          return entity ? [{ relationship, entity }] : [];
        });
      return freezeClone(out);
    },
    locationsOf: (businessId) => freezeClone(readEnvSnapshot(env).locations.filter((l) => l.businessId === businessId)),
    operationsOf: (scope) =>
      freezeClone(
        readEnvSnapshot(env).operations.filter(
          (o) =>
            (!scope.businessId || o.businessId === scope.businessId) &&
            (!scope.locationId || o.locationId === scope.locationId),
        ),
      ),
    productEnablementsOf: (operationId) =>
      freezeClone(readEnvSnapshot(env).productEnablements.filter((pe) => pe.operationId === operationId)),
    zonesOf: (scope) =>
      freezeClone(
        readEnvSnapshot(env).zones.filter(
          (z) =>
            (!scope.businessId || z.businessId === scope.businessId) &&
            (!scope.locationId || z.locationId === scope.locationId) &&
            (!scope.operationId || z.operationId === scope.operationId),
        ),
      ),
    resourcesOf: (scope) =>
      freezeClone(
        readEnvSnapshot(env).resources.filter(
          (r) =>
            (!scope.businessId || r.businessId === scope.businessId) &&
            (!scope.locationId || r.locationId === scope.locationId) &&
            (!scope.operationId || r.operationId === scope.operationId) &&
            (!scope.zoneId || r.zoneId === scope.zoneId) &&
            (!scope.kind || r.kind === scope.kind),
        ),
      ),
    accountHolder: (accountId) => {
      const snap = readEnvSnapshot(env);
      const ownership = snap.accountOwnerships.find((o) => o.accountId === accountId);
      if (!ownership) return undefined;
      const holder = snap.legalEntities.find((e) => e.id === ownership.holderLegalEntityId);
      return holder ? freezeClone({ ownership, holder }) : undefined;
    },
    accountUsagesOf: (filter) =>
      freezeClone(
        readEnvSnapshot(env).accountUsages.filter(
          (u) =>
            (!filter.accountId || u.accountId === filter.accountId) &&
            (!filter.businessId || u.businessId === filter.businessId),
        ),
      ),
  };
}

export const simHierarchyRepository = createSimHierarchyRepository;