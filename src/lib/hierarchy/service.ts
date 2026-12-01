/**
 * HIERARCHY DOMAIN SERVICES & REFERENTIAL-INTEGRITY VALIDATOR (Phase 02).
 *
 * Validates structural ownership, nesting, cycle-freedom, legal relationships,
 * product enablements, and financial account ownership/usage rules.
 * Note: Browser-side validation and scoping are simulation aids, NOT backend authorization.
 */
import {
  GRIV_PRODUCTS,
  RESOURCE_KINDS,
  type GrivProduct,
  type HierarchySnapshot,
  type HierarchyViolation,
  type ResourceKind,
  type ValidationResult,
} from "./model";
import { DEFAULT_BUSINESS_ID } from "./seed";

const VALID_PRODUCTS = new Set<string>(GRIV_PRODUCTS);
const VALID_RESOURCE_KINDS = new Set<string>(RESOURCE_KINDS);

export function defaultBusinessId(): string {
  return DEFAULT_BUSINESS_ID;
}

function indexById<T extends { id: string }>(
  items: readonly T[],
  entityType: string,
  violations: HierarchyViolation[],
): Map<string, T> {
  const map = new Map<string, T>();
  for (const item of items) {
    if (map.has(item.id)) {
      violations.push({
        code: "duplicate_id",
        entityType,
        entityId: item.id,
        message: `Duplicate ${entityType} id "${item.id}".`,
      });
    } else {
      map.set(item.id, item);
    }
  }
  return map;
}

export function validateHierarchy(snapshot: HierarchySnapshot): ValidationResult {
  const violations: HierarchyViolation[] = [];
  const fail = (code: string, entityType: string, entityId: string, message: string) =>
    violations.push({ code, entityType, entityId, message });

  const orgs = indexById(snapshot.organizations, "Organization", violations);
  const businesses = indexById(snapshot.businesses, "Business", violations);
  const legalEntities = indexById(snapshot.legalEntities, "LegalEntity", violations);
  indexById(snapshot.legalRelationships, "LegalRelationship", violations);
  const locations = indexById(snapshot.locations, "Location", violations);
  const operations = indexById(snapshot.operations, "Operation", violations);
  indexById(snapshot.productEnablements, "ProductEnablement", violations);
  const zones = indexById(snapshot.zones, "Zone", violations);
  indexById(snapshot.resources, "Resource", violations);
  indexById(snapshot.accountUsages, "AccountUsage", violations);

  // Legal relationships: valid endpoints, unique (business, entity, role), max one primary per business.
  const legalRelByBusiness = new Map<string, Set<string>>();
  const primaryByBusiness = new Map<string, string>();
  const seenLegalTriples = new Set<string>();

  for (const rel of snapshot.legalRelationships) {
    if (!businesses.has(rel.businessId)) {
      fail("invalid_legal_business", "LegalRelationship", rel.id, `References missing business "${rel.businessId}".`);
    }
    if (!legalEntities.has(rel.legalEntityId)) {
      fail("invalid_legal_entity", "LegalRelationship", rel.id, `References missing legal entity "${rel.legalEntityId}".`);
    }
    const triple = `${rel.businessId}:${rel.legalEntityId}:${rel.role}`;
    if (seenLegalTriples.has(triple)) {
      fail("duplicate_legal_relationship", "LegalRelationship", rel.id, `Duplicate legal relationship (${triple}).`);
    }
    seenLegalTriples.add(triple);
    if (!legalRelByBusiness.has(rel.businessId)) legalRelByBusiness.set(rel.businessId, new Set());
    legalRelByBusiness.get(rel.businessId)!.add(rel.legalEntityId);
    if (rel.primary) {
      if (primaryByBusiness.has(rel.businessId)) {
        fail("duplicate_primary_legal_relationship", "LegalRelationship", rel.id, `Business "${rel.businessId}" has more than one primary legal relationship.`);
      } else {
        primaryByBusiness.set(rel.businessId, rel.legalEntityId);
      }
    }
  }

  // Businesses: optional org must exist; primaryLegalEntityId must match primary LegalRelationship.
  if (!businesses.has(snapshot.defaultBusinessId)) {
    fail("invalid_default_business", "HierarchySnapshot", snapshot.defaultBusinessId, `Default business "${snapshot.defaultBusinessId}" does not exist.`);
  }
  for (const biz of snapshot.businesses) {
    if (biz.organizationId !== null && !orgs.has(biz.organizationId)) {
      fail("invalid_organization_ref", "Business", biz.id, `References missing organization "${biz.organizationId}".`);
    }
    if (biz.primaryLegalEntityId !== null) {
      if (!legalEntities.has(biz.primaryLegalEntityId)) {
        fail("invalid_primary_legal_entity", "Business", biz.id, `Primary legal entity "${biz.primaryLegalEntityId}" does not exist.`);
      }
      if (primaryByBusiness.get(biz.id) !== biz.primaryLegalEntityId) {
        fail("mismatched_primary_legal_relationship", "Business", biz.id, `Primary legal entity "${biz.primaryLegalEntityId}" lacks a matching primary LegalRelationship.`);
      }
    }
  }

  // Locations: must belong to an existing business.
  for (const loc of snapshot.locations) {
    if (!businesses.has(loc.businessId)) {
      fail("invalid_location_business", "Location", loc.id, `References missing business "${loc.businessId}".`);
    }
  }

  // Operations: business & location must exist, and location must belong to the same business.
  for (const op of snapshot.operations) {
    if (!businesses.has(op.businessId)) {
      fail("invalid_operation_business", "Operation", op.id, `References missing business "${op.businessId}".`);
    }
    const loc = locations.get(op.locationId);
    if (!loc) {
      fail("invalid_operation_location", "Operation", op.id, `References missing location "${op.locationId}".`);
    } else if (loc.businessId !== op.businessId) {
      fail("cross_business_operation_location", "Operation", op.id, `Location "${op.locationId}" belongs to business "${loc.businessId}", not "${op.businessId}".`);
    }
  }

  // Product enablements: valid operation, supported product, unique (op, product), max one primary per operation.
  const seenOpProducts = new Set<string>();
  const primaryProductByOp = new Set<string>();
  for (const pe of snapshot.productEnablements) {
    if (!operations.has(pe.operationId)) {
      fail("invalid_enablement_operation", "ProductEnablement", pe.id, `References missing operation "${pe.operationId}".`);
    }
    if (!VALID_PRODUCTS.has(pe.product as GrivProduct)) {
      fail("unsupported_product", "ProductEnablement", pe.id, `Unsupported product "${String(pe.product)}".`);
    }
    const key = `${pe.operationId}:${pe.product}`;
    if (seenOpProducts.has(key)) {
      fail("duplicate_product_enablement", "ProductEnablement", pe.id, `Duplicate enablement for product "${pe.product}" on operation "${pe.operationId}".`);
    }
    seenOpProducts.add(key);
    if (pe.role === "primary") {
      if (primaryProductByOp.has(pe.operationId)) {
        fail("duplicate_primary_product_enablement", "ProductEnablement", pe.id, `Operation "${pe.operationId}" has more than one primary product enablement.`);
      }
      primaryProductByOp.add(pe.operationId);
    }
  }

  // Zones: valid operation/location/business consistency, nested parent ownership match, cycle detection.
  for (const zone of snapshot.zones) {
    const op = operations.get(zone.operationId);
    if (!op) {
      fail("invalid_zone_operation", "Zone", zone.id, `References missing operation "${zone.operationId}".`);
    } else {
      if (op.businessId !== zone.businessId) {
        fail("cross_business_zone_operation", "Zone", zone.id, `Operation "${zone.operationId}" belongs to business "${op.businessId}", not "${zone.businessId}".`);
      }
      if (op.locationId !== zone.locationId) {
        fail("mismatched_zone_location", "Zone", zone.id, `Zone location "${zone.locationId}" does not match operation location "${op.locationId}".`);
      }
    }
    if (zone.parentZoneId !== null) {
      const parent = zones.get(zone.parentZoneId);
      if (!parent) {
        fail("invalid_parent_zone", "Zone", zone.id, `Parent zone "${zone.parentZoneId}" does not exist.`);
      } else if (parent.operationId !== zone.operationId || parent.businessId !== zone.businessId) {
        fail("incompatible_nested_zone_operation", "Zone", zone.id, `Nested zone "${zone.id}" (operation "${zone.operationId}") cannot have parent "${parent.id}" from operation "${parent.operationId}".`);
      }
      // Cycle check walking ancestors.
      const seen = new Set<string>([zone.id]);
      let cursor: string | null = zone.parentZoneId;
      while (cursor !== null) {
        if (seen.has(cursor)) {
          fail("cyclic_zone_parent", "Zone", zone.id, `Zone "${zone.id}" participates in a cyclic parent chain.`);
          break;
        }
        seen.add(cursor);
        cursor = zones.get(cursor)?.parentZoneId ?? null;
      }
    }
  }

  // Resources: valid kind, valid location in same business, operation in same location, zone in same operation.
  for (const res of snapshot.resources) {
    if (!VALID_RESOURCE_KINDS.has(res.kind as ResourceKind)) {
      fail("unsupported_resource_kind", "Resource", res.id, `Unsupported resource kind "${String(res.kind)}".`);
    }
    const loc = locations.get(res.locationId);
    if (!loc) {
      fail("invalid_resource_location", "Resource", res.id, `References missing location "${res.locationId}".`);
    } else if (loc.businessId !== res.businessId) {
      fail("cross_business_resource_location", "Resource", res.id, `Location "${res.locationId}" belongs to business "${loc.businessId}", not "${res.businessId}".`);
    }
    if (res.operationId !== null) {
      const op = operations.get(res.operationId);
      if (!op) {
        fail("invalid_resource_operation", "Resource", res.id, `References missing operation "${res.operationId}".`);
      } else if (op.businessId !== res.businessId || op.locationId !== res.locationId) {
        fail("resource_operation_outside_location", "Resource", res.id, `Operation "${res.operationId}" is not in location "${res.locationId}" for business "${res.businessId}".`);
      }
    }
    if (res.zoneId !== null) {
      const zone = zones.get(res.zoneId);
      if (!zone) {
        fail("invalid_resource_zone", "Resource", res.id, `References missing zone "${res.zoneId}".`);
      } else if (res.operationId === null || zone.operationId !== res.operationId || zone.locationId !== res.locationId) {
        fail("resource_zone_outside_operation", "Resource", res.id, `Zone "${res.zoneId}" does not belong to resource operation "${res.operationId ?? "none"}".`);
      }
    }
  }

  // Account ownership: unique accountId, valid holder LegalEntity.
  const ownershipByAccount = new Map<string, string>();
  for (const own of snapshot.accountOwnerships) {
    if (ownershipByAccount.has(own.accountId)) {
      fail("duplicate_account_ownership", "AccountOwnership", own.accountId, `Duplicate account ownership for "${own.accountId}".`);
    } else {
      ownershipByAccount.set(own.accountId, own.holderLegalEntityId);
    }
    if (!legalEntities.has(own.holderLegalEntityId)) {
      fail("invalid_account_holder", "AccountOwnership", own.accountId, `Holder legal entity "${own.holderLegalEntityId}" does not exist.`);
    }
  }

  // Account usage: account must have valid holder, business must have an explicit LegalRelationship
  // with that holder (Organization membership alone NEVER authorizes using another business's funds).
  for (const usage of snapshot.accountUsages) {
    const holderId = ownershipByAccount.get(usage.accountId);
    if (!holderId) {
      fail("usage_without_account_holder", "AccountUsage", usage.id, `Account "${usage.accountId}" has no AccountOwnership record.`);
    }
    if (!businesses.has(usage.businessId)) {
      fail("invalid_usage_business", "AccountUsage", usage.id, `References missing business "${usage.businessId}".`);
    } else if (holderId) {
      const bizLegalEntities = legalRelByBusiness.get(usage.businessId);
      if (!bizLegalEntities || !bizLegalEntities.has(holderId)) {
        fail(
          "unauthorized_account_usage",
          "AccountUsage",
          usage.id,
          `Business "${usage.businessId}" has no authorized LegalRelationship with account holder "${holderId}".`,
        );
      }
    }
    if (usage.purposes.length === 0) {
      fail("empty_usage_purposes", "AccountUsage", usage.id, `AccountUsage "${usage.id}" must declare at least one purpose.`);
    }
    if (usage.locationId !== null) {
      const loc = locations.get(usage.locationId);
      if (!loc || loc.businessId !== usage.businessId) {
        fail("invalid_usage_location", "AccountUsage", usage.id, `Location "${usage.locationId}" does not belong to business "${usage.businessId}".`);
      }
    }
    if (usage.operationId !== null) {
      const op = operations.get(usage.operationId);
      if (!op || op.businessId !== usage.businessId || (usage.locationId !== null && op.locationId !== usage.locationId)) {
        fail("invalid_usage_operation", "AccountUsage", usage.id, `Operation "${usage.operationId}" does not belong to the declared business/location scope.`);
      }
    }
  }

  return { valid: violations.length === 0, violations };
}