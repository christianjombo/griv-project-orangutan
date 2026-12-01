/**
 * DETERMINISTIC HIERARCHY SEED (Phase 02).
 *
 * Scenarios seeded without touching existing Nova Retail financial or commerce collections:
 * 1. Nova Retail (default, standalone — no Organization) — legal entity projected from existing
 *    authoritative `businessStore` fields; existing `loc_1`/`loc_2` POS site IDs and `dev_1`/`dev_2`
 *    register references preserved; all 6 existing balance accounts held by Nova Retail Limited.
 * 2. Eni Stores (fictional, standalone, Uyo, Nigeria) — 1 location, 4 operations (Supermarket,
 *    Restaurant, Bar & Lounge with nested VIP zone, Nightclub), typed resource references, no invented legal entity.
 * 3. Okon Hospitality Group (fictional Organization) grouping:
 *    - Club Uranium (fictional nightclub: Main Floor + Rooftop Lounge, zones & bar stations;
 *      Bulk Payouts is NOT modeled as a fintech registration — it will be an optional shared feature in Phase 05).
 *    - Ibom Crest Hotel (fictional hotel: Hotel Accommodation via Stay + Hotel Restaurant via Serve
 *      with an eligible Stay folio integration enablement).
 *
 * No financial accounts or ledger rows are fabricated for fictional businesses.
 */
import type { Currency } from "@/lib/money";
import { businessStore, type BusinessProfile } from "@/lib/demo/settings/business";
import type {
  AccountOwnership,
  AccountUsage,
  Business,
  HierarchyEnv,
  HierarchySnapshot,
  LegalEntity,
  LegalRelationship,
  Location,
  Operation,
  Organization,
  ProductEnablement,
  Resource,
  Zone,
} from "./model";

export const DEFAULT_BUSINESS_ID = "biz_nova";
export const NOVA_LEGAL_ENTITY_ID = "le_nova";

/** Build a read-only LegalEntity projection from the existing authoritative BusinessProfile. */
export function projectNovaLegalEntity(profile: BusinessProfile): LegalEntity {
  return {
    id: NOVA_LEGAL_ENTITY_ID,
    legalName: profile.legalName,
    entityType: profile.entityType,
    regNumber: profile.regNumber,
    regAuthority: profile.regAuthority,
    regDate: profile.regDate,
    tin: profile.tin,
    country: profile.country,
    fictional: false,
    source: "business_profile_compat",
  };
}

const DEFAULT_ACCOUNT_IDS = [
  "acc_ngn_main",
  "acc_ngn_payroll",
  "acc_ngn_reserve",
  "acc_usd",
  "acc_ghs",
  "acc_kes",
] as const;

function purposesForAccount(accountId: string): AccountUsage["purposes"] {
  if (accountId === "acc_ngn_payroll") return ["payouts", "reporting"];
  if (accountId === "acc_ngn_reserve") return ["reporting"];
  return ["collections", "payouts", "reporting"];
}

/**
 * Pure deterministic builder. Takes no shared RNG stream from financial generation,
 * so adding hierarchy never shifts Nova Retail's existing seeded records.
 */
export function buildHierarchySeed(
  env: HierarchyEnv,
  accountIds: readonly string[] = DEFAULT_ACCOUNT_IDS,
  novaProfile: BusinessProfile = businessStore.get(),
): HierarchySnapshot {
  const organizations: Organization[] = [
    {
      id: "org_okon",
      name: "Okon Hospitality Group",
      country: "Nigeria",
      fictional: true,
      notes: "Fictional multi-business portfolio grouping hospitality businesses. Owns no legal identity, funds, or stock.",
    },
  ];

  const legalEntities: LegalEntity[] = [projectNovaLegalEntity(novaProfile)];

  const businesses: Business[] = [
    {
      id: DEFAULT_BUSINESS_ID,
      name: novaProfile.tradingName || "Nova Retail",
      tradingName: novaProfile.tradingName || "Nova Retail",
      organizationId: null,
      defaultCurrency: (novaProfile.defaultCurrency || "NGN") as Currency,
      country: novaProfile.country || "Nigeria",
      status: "active",
      fictional: false,
      primaryLegalEntityId: NOVA_LEGAL_ENTITY_ID,
    },
    {
      id: "biz_eni",
      name: "Eni Stores",
      tradingName: "Eni Stores",
      organizationId: null,
      defaultCurrency: "NGN",
      country: "Nigeria",
      status: "active",
      fictional: true,
      primaryLegalEntityId: null,
    },
    {
      id: "biz_uranium",
      name: "Club Uranium",
      tradingName: "Club Uranium",
      organizationId: "org_okon",
      defaultCurrency: "NGN",
      country: "Nigeria",
      status: "active",
      fictional: true,
      primaryLegalEntityId: null,
    },
    {
      id: "biz_ibom_hotel",
      name: "Ibom Crest Hotel",
      tradingName: "Ibom Crest Hotel",
      organizationId: "org_okon",
      defaultCurrency: "NGN",
      country: "Nigeria",
      status: "active",
      fictional: true,
      primaryLegalEntityId: null,
    },
  ];

  const legalRelationships: LegalRelationship[] = [
    {
      id: "lr_nova_owner",
      businessId: DEFAULT_BUSINESS_ID,
      legalEntityId: NOVA_LEGAL_ENTITY_ID,
      role: "owner",
      primary: true,
    },
  ];

  const locations: Location[] = [
    // Nova Retail — preserves existing posLocationsStore IDs (loc_1, loc_2)
    {
      id: "loc_1",
      businessId: DEFAULT_BUSINESS_ID,
      name: "Lekki flagship",
      address: "14 Admiralty Way, Lekki Phase 1",
      city: "Lekki",
      state: "Lagos",
      country: "Nigeria",
      status: "active",
    },
    {
      id: "loc_2",
      businessId: DEFAULT_BUSINESS_ID,
      name: "Ikeja mall kiosk",
      address: "Ikeja City Mall, Obafemi Awolowo Way",
      city: "Ikeja",
      state: "Lagos",
      country: "Nigeria",
      status: "active",
    },
    // Eni Stores — Uyo, Akwa Ibom
    {
      id: "loc_eni_uyo",
      businessId: "biz_eni",
      name: "Eni Stores Flagship Complex",
      address: "42 Oron Road",
      city: "Uyo",
      state: "Akwa Ibom",
      country: "Nigeria",
      status: "active",
    },
    // Club Uranium — Lagos (future Bulk Payouts is an optional shared feature, never a Processing registration)
    {
      id: "loc_uranium_vi",
      businessId: "biz_uranium",
      name: "Club Uranium Victoria Island",
      address: "18 Adeola Odeku Street, Victoria Island",
      city: "Lagos",
      state: "Lagos",
      country: "Nigeria",
      status: "active",
    },
    // Ibom Crest Hotel — Uyo, Akwa Ibom
    {
      id: "loc_ibom_uyo",
      businessId: "biz_ibom_hotel",
      name: "Ibom Crest Hotel",
      address: "Plot 10 Ewet Housing Estate",
      city: "Uyo",
      state: "Akwa Ibom",
      country: "Nigeria",
      status: "active",
    },
  ];

  const operations: Operation[] = [
    // Nova Retail
    {
      id: "op_nova_lekki_retail",
      businessId: DEFAULT_BUSINESS_ID,
      locationId: "loc_1",
      name: "Lekki Retail Store",
      operationType: "retail_store",
      status: "active",
      summary: "Flagship physical retail counter and walk-in sales.",
    },
    {
      id: "op_nova_lekki_online",
      businessId: DEFAULT_BUSINESS_ID,
      locationId: "loc_1",
      name: "Nova Online Store",
      operationType: "online_store",
      status: "active",
      summary: "Digital storefront fulfilled from the Lekki flagship site.",
    },
    {
      id: "op_nova_ikeja_retail",
      businessId: DEFAULT_BUSINESS_ID,
      locationId: "loc_2",
      name: "Ikeja Kiosk Retail",
      operationType: "retail_store",
      status: "active",
      summary: "Mall kiosk point-of-sale counter.",
    },
    // Eni Stores (4 operations in one Uyo location)
    {
      id: "op_eni_supermarket",
      businessId: "biz_eni",
      locationId: "loc_eni_uyo",
      name: "Supermarket",
      operationType: "supermarket",
      status: "active",
    },
    {
      id: "op_eni_restaurant",
      businessId: "biz_eni",
      locationId: "loc_eni_uyo",
      name: "Restaurant",
      operationType: "restaurant",
      status: "active",
    },
    {
      id: "op_eni_bar_lounge",
      businessId: "biz_eni",
      locationId: "loc_eni_uyo",
      name: "Bar & Lounge",
      operationType: "bar_lounge",
      status: "active",
    },
    {
      id: "op_eni_nightclub",
      businessId: "biz_eni",
      locationId: "loc_eni_uyo",
      name: "Nightclub",
      operationType: "nightclub",
      status: "active",
    },
    // Club Uranium
    {
      id: "op_uranium_main",
      businessId: "biz_uranium",
      locationId: "loc_uranium_vi",
      name: "Main Floor",
      operationType: "nightclub",
      status: "active",
    },
    {
      id: "op_uranium_rooftop",
      businessId: "biz_uranium",
      locationId: "loc_uranium_vi",
      name: "Rooftop Lounge",
      operationType: "bar_lounge",
      status: "active",
    },
    // Ibom Crest Hotel
    {
      id: "op_ibom_accommodation",
      businessId: "biz_ibom_hotel",
      locationId: "loc_ibom_uyo",
      name: "Hotel Accommodation",
      operationType: "lodging",
      status: "active",
    },
    {
      id: "op_ibom_restaurant",
      businessId: "biz_ibom_hotel",
      locationId: "loc_ibom_uyo",
      name: "Hotel Restaurant",
      operationType: "restaurant",
      status: "active",
    },
  ];

  const productEnablements: ProductEnablement[] = [
    { id: "pe_nova_lekki_retail", operationId: "op_nova_lekki_retail", product: "retail", role: "primary", status: "active" },
    { id: "pe_nova_lekki_online", operationId: "op_nova_lekki_online", product: "store", role: "primary", status: "active" },
    { id: "pe_nova_ikeja_retail", operationId: "op_nova_ikeja_retail", product: "retail", role: "primary", status: "active" },
    { id: "pe_eni_supermarket", operationId: "op_eni_supermarket", product: "retail", role: "primary", status: "active" },
    { id: "pe_eni_restaurant", operationId: "op_eni_restaurant", product: "serve", role: "primary", status: "active" },
    { id: "pe_eni_bar_lounge", operationId: "op_eni_bar_lounge", product: "serve", role: "primary", status: "active" },
    { id: "pe_eni_nightclub", operationId: "op_eni_nightclub", product: "serve", role: "primary", status: "active" },
    { id: "pe_uranium_main", operationId: "op_uranium_main", product: "serve", role: "primary", status: "active" },
    { id: "pe_uranium_rooftop", operationId: "op_uranium_rooftop", product: "serve", role: "primary", status: "active" },
    { id: "pe_ibom_accommodation", operationId: "op_ibom_accommodation", product: "stay", role: "primary", status: "active" },
    { id: "pe_ibom_restaurant_serve", operationId: "op_ibom_restaurant", product: "serve", role: "primary", status: "active" },
    {
      id: "pe_ibom_restaurant_stay",
      operationId: "op_ibom_restaurant",
      product: "stay",
      role: "integration",
      status: "active",
      integrationNote: "Eligible for Stay guest folio posting.",
    },
  ];

  const zones: Zone[] = [
    {
      id: "zone_nova_lekki_floor",
      businessId: DEFAULT_BUSINESS_ID,
      locationId: "loc_1",
      operationId: "op_nova_lekki_retail",
      parentZoneId: null,
      name: "Main Shop Floor",
      kind: "floor",
    },
    // Eni Stores — VIP Zone belongs to Bar & Lounge (nested under Main Lounge)
    {
      id: "zone_eni_dining",
      businessId: "biz_eni",
      locationId: "loc_eni_uyo",
      operationId: "op_eni_restaurant",
      parentZoneId: null,
      name: "Dining Hall",
      kind: "dining",
    },
    {
      id: "zone_eni_lounge_main",
      businessId: "biz_eni",
      locationId: "loc_eni_uyo",
      operationId: "op_eni_bar_lounge",
      parentZoneId: null,
      name: "Main Lounge",
      kind: "lounge",
    },
    {
      id: "zone_eni_lounge_vip",
      businessId: "biz_eni",
      locationId: "loc_eni_uyo",
      operationId: "op_eni_bar_lounge",
      parentZoneId: "zone_eni_lounge_main",
      name: "VIP Zone",
      kind: "vip",
    },
    {
      id: "zone_eni_club_floor",
      businessId: "biz_eni",
      locationId: "loc_eni_uyo",
      operationId: "op_eni_nightclub",
      parentZoneId: null,
      name: "Club Floor",
      kind: "floor",
    },
    // Club Uranium
    {
      id: "zone_uranium_dance",
      businessId: "biz_uranium",
      locationId: "loc_uranium_vi",
      operationId: "op_uranium_main",
      parentZoneId: null,
      name: "Dance Floor",
      kind: "floor",
    },
    {
      id: "zone_uranium_vip",
      businessId: "biz_uranium",
      locationId: "loc_uranium_vi",
      operationId: "op_uranium_main",
      parentZoneId: "zone_uranium_dance",
      name: "VIP Tables",
      kind: "vip",
    },
    {
      id: "zone_uranium_rooftop_terrace",
      businessId: "biz_uranium",
      locationId: "loc_uranium_vi",
      operationId: "op_uranium_rooftop",
      parentZoneId: null,
      name: "Rooftop Terrace",
      kind: "outdoor",
    },
    // Ibom Crest Hotel
    {
      id: "zone_ibom_dining",
      businessId: "biz_ibom_hotel",
      locationId: "loc_ibom_uyo",
      operationId: "op_ibom_restaurant",
      parentZoneId: null,
      name: "Main Dining Room",
      kind: "dining",
    },
  ];

  const resources: Resource[] = [
    // Nova Retail — maps legacy POS devices (dev_1, dev_2) and separates stock locations from sites
    {
      id: "res_nova_reg_1",
      businessId: DEFAULT_BUSINESS_ID,
      locationId: "loc_1",
      operationId: "op_nova_lekki_retail",
      zoneId: "zone_nova_lekki_floor",
      kind: "register",
      name: "Front counter",
      code: "GRV-P1-88213",
      legacyDeviceId: "dev_1",
    },
    {
      id: "res_nova_reg_2",
      businessId: DEFAULT_BUSINESS_ID,
      locationId: "loc_2",
      operationId: "op_nova_ikeja_retail",
      zoneId: null,
      kind: "register",
      name: "Kiosk till",
      code: "GRV-P1-88544",
      legacyDeviceId: "dev_2",
    },
    {
      id: "res_nova_stock_lekki",
      businessId: DEFAULT_BUSINESS_ID,
      locationId: "loc_1",
      operationId: "op_nova_lekki_retail",
      zoneId: null,
      kind: "stock_location",
      name: "Lekki main store",
    },
    {
      id: "res_nova_stock_ikeja",
      businessId: DEFAULT_BUSINESS_ID,
      locationId: "loc_2",
      operationId: "op_nova_ikeja_retail",
      zoneId: null,
      kind: "stock_location",
      name: "Ikeja kiosk store",
    },
    // Eni Stores
    {
      id: "res_eni_reg_1",
      businessId: "biz_eni",
      locationId: "loc_eni_uyo",
      operationId: "op_eni_supermarket",
      zoneId: null,
      kind: "register",
      name: "Checkout Register 1",
      code: "ENI-REG-01",
    },
    {
      id: "res_eni_reg_2",
      businessId: "biz_eni",
      locationId: "loc_eni_uyo",
      operationId: "op_eni_supermarket",
      zoneId: null,
      kind: "register",
      name: "Checkout Register 2",
      code: "ENI-REG-02",
    },
    {
      id: "res_eni_stn_kitchen",
      businessId: "biz_eni",
      locationId: "loc_eni_uyo",
      operationId: "op_eni_restaurant",
      zoneId: null,
      kind: "station",
      name: "Main Kitchen Station",
    },
    {
      id: "res_eni_stn_bar",
      businessId: "biz_eni",
      locationId: "loc_eni_uyo",
      operationId: "op_eni_bar_lounge",
      zoneId: "zone_eni_lounge_main",
      kind: "station",
      name: "Lounge Bar Station",
    },
    {
      id: "res_eni_stock_backroom",
      businessId: "biz_eni",
      locationId: "loc_eni_uyo",
      operationId: "op_eni_supermarket",
      zoneId: null,
      kind: "stock_location",
      name: "Supermarket Backroom",
    },
    {
      id: "res_eni_stock_bar",
      businessId: "biz_eni",
      locationId: "loc_eni_uyo",
      operationId: "op_eni_bar_lounge",
      zoneId: null,
      kind: "stock_location",
      name: "Bar Store",
    },
    // Club Uranium
    {
      id: "res_uranium_stn_mainbar",
      businessId: "biz_uranium",
      locationId: "loc_uranium_vi",
      operationId: "op_uranium_main",
      zoneId: "zone_uranium_dance",
      kind: "station",
      name: "Main Floor Bar Station",
    },
    {
      id: "res_uranium_stn_vipbar",
      businessId: "biz_uranium",
      locationId: "loc_uranium_vi",
      operationId: "op_uranium_main",
      zoneId: "zone_uranium_vip",
      kind: "station",
      name: "VIP Service Station",
    },
    {
      id: "res_uranium_stn_rooftop",
      businessId: "biz_uranium",
      locationId: "loc_uranium_vi",
      operationId: "op_uranium_rooftop",
      zoneId: "zone_uranium_rooftop_terrace",
      kind: "station",
      name: "Rooftop Bar Station",
    },
    {
      id: "res_uranium_reg_entry",
      businessId: "biz_uranium",
      locationId: "loc_uranium_vi",
      operationId: "op_uranium_main",
      zoneId: null,
      kind: "register",
      name: "Door & Table POS",
      code: "URA-REG-01",
    },
    {
      id: "res_uranium_stock_cellar",
      businessId: "biz_uranium",
      locationId: "loc_uranium_vi",
      operationId: "op_uranium_main",
      zoneId: null,
      kind: "stock_location",
      name: "Bottle Cellar",
    },
    // Ibom Crest Hotel
    {
      id: "res_ibom_room_101",
      businessId: "biz_ibom_hotel",
      locationId: "loc_ibom_uyo",
      operationId: "op_ibom_accommodation",
      zoneId: null,
      kind: "room",
      name: "Deluxe Suite 101",
      code: "RM-101",
    },
    {
      id: "res_ibom_stn_kitchen",
      businessId: "biz_ibom_hotel",
      locationId: "loc_ibom_uyo",
      operationId: "op_ibom_restaurant",
      zoneId: null,
      kind: "station",
      name: "Hotel Kitchen",
    },
    {
      id: "res_ibom_equip_desk",
      businessId: "biz_ibom_hotel",
      locationId: "loc_ibom_uyo",
      operationId: "op_ibom_accommodation",
      zoneId: null,
      kind: "equipment",
      name: "Front Desk Key Encoder",
    },
  ];

  // Financial accounts: only Nova Retail's existing accounts; zero fabricated accounts for fictional businesses.
  const accountOwnerships: AccountOwnership[] = accountIds.map((accountId) => ({
    accountId,
    holderLegalEntityId: NOVA_LEGAL_ENTITY_ID,
  }));

  const accountUsages: AccountUsage[] = accountIds.map((accountId) => ({
    id: `au_nova_${accountId}`,
    accountId,
    businessId: DEFAULT_BUSINESS_ID,
    locationId: null,
    operationId: null,
    purposes: purposesForAccount(accountId),
  }));

  return {
    env,
    simulated: true,
    defaultBusinessId: DEFAULT_BUSINESS_ID,
    organizations,
    businesses,
    legalEntities,
    legalRelationships,
    locations,
    operations,
    productEnablements,
    zones,
    resources,
    accountOwnerships,
    accountUsages,
  };
}