/**
 * CORE BUSINESS HIERARCHY DOMAIN MODEL (Phase 02).
 *
 * Canonical operational hierarchy:
 *   Organization (optional) -> Business -> Location -> Operation (Business Unit) -> Zone / Station
 *
 * Associated domain concepts (NOT mandatory hierarchy levels):
 * - LegalEntity & LegalRelationship (many-to-many ownership / operating links)
 * - ProductEnablement (one primary product + optional integrations per Operation)
 * - AccountOwnership (legal entity holding a financial account)
 * - AccountUsage (authorized business/location/operation usage & reporting context)
 *
 * Pure types and constants only — no store imports.
 */
import type { Currency } from "@/lib/money";

export type HierarchyEnv = "live" | "test";

export const GRIV_PRODUCTS = [
  "serve",
  "retail",
  "stay",
  "store",
  "distribution",
  "services",
  "processing",
  "pharmacy",
  "property",
] as const;
export type GrivProduct = (typeof GRIV_PRODUCTS)[number];

export const PRODUCT_LABELS: Record<GrivProduct, string> = {
  serve: "Griv Serve",
  retail: "Griv Retail",
  stay: "Griv Stay",
  store: "Griv Store",
  distribution: "Griv Distribution",
  services: "Griv Services",
  processing: "Griv Processing",
  pharmacy: "Griv Pharmacy",
  property: "Griv Property",
};

export const OPERATION_TYPES = [
  "retail_store",
  "supermarket",
  "restaurant",
  "bar_lounge",
  "nightclub",
  "lodging",
  "online_store",
  "wholesale",
  "service_branch",
  "pharmacy",
  "processing_desk",
  "commercial_property",
] as const;
export type OperationType = (typeof OPERATION_TYPES)[number];

export const OPERATION_TYPE_LABELS: Record<OperationType, string> = {
  retail_store: "Retail Store",
  supermarket: "Supermarket",
  restaurant: "Restaurant",
  bar_lounge: "Bar & Lounge",
  nightclub: "Nightclub",
  lodging: "Accommodation",
  online_store: "Online Store",
  wholesale: "Wholesale & Distribution",
  service_branch: "Service Branch",
  pharmacy: "Pharmacy",
  processing_desk: "Processing",
  commercial_property: "Commercial Property",
};

export type OperationStatus = "draft" | "active" | "paused" | "closed";

export const RESOURCE_KINDS = [
  "register",
  "station",
  "stock_location",
  "room",
  "equipment",
] as const;
export type ResourceKind = (typeof RESOURCE_KINDS)[number];

export const RESOURCE_KIND_LABELS: Record<ResourceKind, string> = {
  register: "Register",
  station: "Station",
  stock_location: "Stock location",
  room: "Room",
  equipment: "Equipment",
};

export type ZoneKind = "service" | "vip" | "dining" | "floor" | "lounge" | "outdoor" | "general";

export type Organization = {
  id: string;
  name: string;
  country: string;
  fictional: boolean;
  notes?: string;
};

export type Business = {
  id: string;
  name: string;
  tradingName: string;
  /** Optional grouping; null means the business stands alone without an Organization. */
  organizationId: string | null;
  defaultCurrency: Currency;
  country: string;
  status: "active" | "draft" | "paused";
  fictional: boolean;
  /** Convenience reference to the primary LegalEntity, if registered; authoritative links live in LegalRelationship. */
  primaryLegalEntityId: string | null;
};

export type LegalEntity = {
  id: string;
  legalName: string;
  entityType: string;
  regNumber?: string;
  regAuthority?: string;
  regDate?: string;
  tin?: string;
  country: string;
  fictional: boolean;
  /** Compatibility note: Nova Retail currently projects read-only from businessStore until a dedicated LegalEntity store replaces it. */
  source: "business_profile_compat" | "registry";
};

export type LegalRelationshipRole = "owner" | "operator";

export type LegalRelationship = {
  id: string;
  businessId: string;
  legalEntityId: string;
  role: LegalRelationshipRole;
  primary: boolean;
};

export type Location = {
  id: string;
  businessId: string;
  name: string;
  address: string;
  city: string;
  state: string;
  country: string;
  status: "active" | "inactive";
};

/** Canonical Business Unit — shown to merchants as "Operations". */
export type Operation = {
  id: string;
  businessId: string;
  locationId: string;
  name: string;
  operationType: OperationType;
  status: OperationStatus;
  summary?: string;
};

export type ProductEnablement = {
  id: string;
  operationId: string;
  product: GrivProduct;
  role: "primary" | "integration";
  status: "active" | "planned" | "disabled";
  integrationNote?: string;
};

export type Zone = {
  id: string;
  businessId: string;
  locationId: string;
  operationId: string;
  parentZoneId: string | null;
  name: string;
  kind: ZoneKind;
};

/**
 * Typed operational resource reference only.
 * Specialized domain models (room bookings, stock ledger, cash drawers, kitchen routing)
 * belong to later product phases and are deliberately NOT embedded here.
 */
export type Resource = {
  id: string;
  businessId: string;
  locationId: string;
  operationId: string | null;
  zoneId: string | null;
  kind: ResourceKind;
  name: string;
  code?: string;
  /** Explicit compatibility link to legacy POS device IDs when applicable. */
  legacyDeviceId?: string;
};

/** Financial account ownership: which LegalEntity holds the account. */
export type AccountOwnership = {
  accountId: string;
  holderLegalEntityId: string;
};

export type AccountUsagePurpose = "collections" | "payouts" | "reporting";

/** Authorized operational use / reporting context for an account — distinct from ownership and transaction attribution. */
export type AccountUsage = {
  id: string;
  accountId: string;
  businessId: string;
  locationId: string | null;
  operationId: string | null;
  purposes: readonly AccountUsagePurpose[];
};

export type HierarchySnapshot = {
  env: HierarchyEnv;
  /** Browser-simulated dataset; Live mode here is simulated and does not process real transactions. */
  simulated: true;
  defaultBusinessId: string;
  organizations: Organization[];
  businesses: Business[];
  legalEntities: LegalEntity[];
  legalRelationships: LegalRelationship[];
  locations: Location[];
  operations: Operation[];
  productEnablements: ProductEnablement[];
  zones: Zone[];
  resources: Resource[];
  accountOwnerships: AccountOwnership[];
  accountUsages: AccountUsage[];
};

export type HierarchyViolation = {
  code: string;
  entityType: string;
  entityId: string;
  message: string;
};

export type ValidationResult = {
  valid: boolean;
  violations: HierarchyViolation[];
};