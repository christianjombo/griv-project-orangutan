import crypto from "crypto";
import { describe, expect, it } from "vitest";
import { getDataset } from "@/lib/sim/dataset";
import { catalogStore } from "@/lib/demo/catalog";
import { movementStore } from "@/lib/demo/inventory";
import { posDevicesStore, posLocationsStore } from "@/lib/demo/settings/commerce";
import { businessStore } from "@/lib/demo/settings/business";
import { searchSettings } from "@/lib/settings/registry";
import { buildHierarchySeed, DEFAULT_BUSINESS_ID, NOVA_LEGAL_ENTITY_ID } from "@/lib/hierarchy/seed";
import { defaultBusinessId, validateHierarchy } from "@/lib/hierarchy/service";
import { simHierarchyRepository } from "@/lib/hierarchy/repository";
import {
  mapLegacyPosDeviceToResource,
  mapLegacyPosLocationToLocation,
  scopeOfCustomer,
  scopeOfInventoryStock,
  scopeOfLedgerEntry,
  scopeOfOrder,
  scopeOfPayout,
  scopeOfPosSale,
  summarizeLegalEntityLedger,
} from "@/lib/hierarchy/scope";
import type { GrivProduct, HierarchySnapshot } from "@/lib/hierarchy/model";

const sha16 = (v: unknown) => crypto.createHash("sha256").update(JSON.stringify(v)).digest("hex").slice(0, 16);
const cloneSeed = (env: "live" | "test" = "live"): HierarchySnapshot => structuredClone(buildHierarchySeed(env));

describe("Phase 02 — Nova Retail baseline compatibility", () => {
  it("preserves exact pre-Phase-02 fingerprints for Live and Test financial and commerce datasets", () => {
    const live = getDataset("live");
    expect(live.accounts.map((a) => a.id)).toEqual(["acc_ngn_main", "acc_ngn_payroll", "acc_ngn_reserve", "acc_usd", "acc_ghs", "acc_kes"]);
    expect(sha16(live.accounts)).toBe("720c80ef1b87c5ac");
    expect(live.ledger.length).toBe(11140);
    expect(sha16(live.ledger.map((e) => e.id))).toBe("6ac6defd1fd08ccd");
    expect(sha16(live.ledger)).toBe("e408d56a879592c4");
    expect(live.orders.length).toBe(180);
    expect(sha16(live.orders.map((o) => o.id))).toBe("5808e4016f85106f");
    expect(live.posSales.length).toBe(41);
    expect(sha16(live.posSales.map((s) => s.id))).toBe("316600c410aab2b8");

    const test = getDataset("test");
    expect(sha16(test.accounts)).toBe("f32dd051137da6bf");
    expect(test.ledger.length).toBe(1463);
    expect(sha16(test.ledger.map((e) => e.id))).toBe("0d8da95a08be42b7");
    expect(sha16(test.ledger)).toBe("ecb1fb7b47c41fa8");
    expect(test.orders.length).toBe(66);
    expect(sha16(test.orders.map((o) => o.id))).toBe("2565cac5b8b05b0e");
    expect(test.posSales.length).toBe(11);
    expect(sha16(test.posSales.map((s) => s.id))).toBe("05f58f320c3218b0");

    expect(catalogStore.get().length).toBe(14);
    expect(sha16(catalogStore.get().map((p) => p.id))).toBe("bb471a790258fefb");
    expect(movementStore.get().length).toBe(2);
    expect(sha16(movementStore.get().map((m) => m.id))).toBe("0b8a595ea39af21d");
  });

  it("keeps Nova Retail as the default business and preserves legacy POS site & register IDs", () => {
    const repo = simHierarchyRepository("live");
    expect(defaultBusinessId()).toBe(DEFAULT_BUSINESS_ID);
    expect(repo.defaultBusinessId()).toBe("biz_nova");

    for (const posLoc of posLocationsStore.get()) {
      const mapped = mapLegacyPosLocationToLocation(posLoc.id, repo);
      expect(mapped?.id).toBe(posLoc.id);
      expect(mapped?.businessId).toBe("biz_nova");
    }
    for (const dev of posDevicesStore.get()) {
      const reg = mapLegacyPosDeviceToResource(dev.id, repo);
      expect(reg?.kind).toBe("register");
      expect(reg?.locationId).toBe(dev.locationId);
      expect(reg?.legacyDeviceId).toBe(dev.id);
    }

    const stockLocations = repo.resourcesOf({ businessId: "biz_nova", kind: "stock_location" });
    expect(stockLocations.map((r) => r.id)).toEqual(["res_nova_stock_lekki", "res_nova_stock_ikeja"]);
    expect(scopeOfInventoryStock("SHEA-250").stockLocationResourceId).toBe("res_nova_stock_lekki");

    const ds = getDataset("test");
    expect(scopeOfCustomer(ds.customers[0]!).businessId).toBe("biz_nova");
    expect(scopeOfOrder(ds.orders[0]!).operationId).toBe("op_nova_lekki_online");
    expect(scopeOfPosSale(ds.posSales[0]!, repo).registerResourceId).toBe("res_nova_reg_1");
    const payoutScope = scopeOfPayout(ds.payouts[0]!, repo);
    expect(payoutScope.holderLegalEntityId).toBe(NOVA_LEGAL_ENTITY_ID);
    expect(payoutScope.authorizedEmployeeId).toBeNull();
  });
});

describe("Phase 02 — Seeded hierarchy scenarios & structure", () => {
  it("validates cleanly in both live and test environments", () => {
    for (const env of ["live", "test"] as const) {
      const result = validateHierarchy(simHierarchyRepository(env).getSnapshot());
      expect(result.violations).toEqual([]);
      expect(result.valid).toBe(true);
    }
  });

  it("supports optional Organizations: standalone businesses and multi-business portfolio", () => {
    const repo = simHierarchyRepository("live");
    const standalone = repo.listBusinesses({ organizationId: null });
    expect(standalone.map((b) => b.id)).toEqual(["biz_nova", "biz_eni"]);

    const orgs = repo.listOrganizations();
    expect(orgs.map((o) => o.id)).toEqual(["org_okon"]);
    expect(orgs[0]!.fictional).toBe(true);

    const portfolio = repo.listBusinesses({ organizationId: "org_okon" });
    expect(portfolio.map((b) => b.id)).toEqual(["biz_uranium", "biz_ibom_hotel"]);
  });

  it("seeds Eni Stores with 4 operations in Uyo and a nested VIP zone belonging to Bar & Lounge", () => {
    const repo = simHierarchyRepository("live");
    const eni = repo.getBusiness("biz_eni");
    expect(eni?.fictional).toBe(true);
    expect(eni?.organizationId).toBeNull();
    expect(repo.legalEntitiesOf("biz_eni")).toEqual([]);

    const locs = repo.locationsOf("biz_eni");
    expect(locs).toHaveLength(1);
    expect(locs[0]!.city).toBe("Uyo");

    const ops = repo.operationsOf({ locationId: locs[0]!.id });
    expect(ops.map((o) => o.name)).toEqual(["Supermarket", "Restaurant", "Bar & Lounge", "Nightclub"]);

    const vip = repo.zonesOf({ operationId: "op_eni_bar_lounge" }).find((z) => z.kind === "vip");
    expect(vip?.name).toBe("VIP Zone");
    expect(vip?.parentZoneId).toBe("zone_eni_lounge_main");
  });

  it("seeds Club Uranium and Ibom Crest Hotel with multi-product primary + integration enablements", () => {
    const repo = simHierarchyRepository("live");
    const uraniumOps = repo.operationsOf({ businessId: "biz_uranium" });
    expect(uraniumOps.map((o) => o.name)).toEqual(["Main Floor", "Rooftop Lounge"]);
    expect(repo.resourcesOf({ businessId: "biz_uranium", kind: "station" }).length).toBeGreaterThanOrEqual(3);
    expect(repo.legalEntitiesOf("biz_uranium")).toEqual([]);
    expect(repo.accountUsagesOf({ businessId: "biz_uranium" })).toEqual([]);

    const hotelRestEnablements = repo.productEnablementsOf("op_ibom_restaurant");
    expect(hotelRestEnablements.find((e) => e.role === "primary")?.product).toBe("serve");
    expect(hotelRestEnablements.find((e) => e.role === "integration")?.product).toBe("stay");
    expect(repo.legalEntitiesOf("biz_ibom_hotel")).toEqual([]);
  });

  it("projects Nova Retail legal entity from authoritative businessStore with no invented fictional legal IDs", () => {
    const repo = simHierarchyRepository("live");
    const profile = businessStore.get();
    const novaLegal = repo.legalEntitiesOf("biz_nova");
    expect(novaLegal).toHaveLength(1);
    expect(novaLegal[0]!.entity.legalName).toBe(profile.legalName);
    expect(novaLegal[0]!.entity.regNumber).toBe("RC 1849302");
    expect(novaLegal[0]!.entity.tin).toBe(profile.tin);
    expect(novaLegal[0]!.entity.source).toBe("business_profile_compat");
    expect(repo.listLegalEntities()).toHaveLength(1);
  });
});

describe("Phase 02 — Financial ownership, usage, attribution & legal-entity visibility", () => {
  it("distinguishes ownership, usage, and transaction origin without guessing unresolved rows", () => {
    const repo = simHierarchyRepository("test");
    const ds = getDataset("test");

    // Account ownership & usage
    for (const acc of ds.accounts) {
      const holder = repo.accountHolder(acc.id);
      expect(holder?.holder.id).toBe(NOVA_LEGAL_ENTITY_ID);
      const usages = repo.accountUsagesOf({ accountId: acc.id });
      expect(usages.map((u) => u.businessId)).toEqual(["biz_nova"]);
    }

    // Order-linked ledger row resolves explicitly
    const orderEntry = ds.ledger.find((e) => Boolean(e.orderId));
    expect(orderEntry).toBeDefined();
    const orderScope = scopeOfLedgerEntry(orderEntry!, repo);
    expect(orderScope.holderLegalEntityId).toBe(NOVA_LEGAL_ENTITY_ID);
    expect(orderScope.origin.status).toBe("resolved");
    if (orderScope.origin.status === "resolved") {
      expect(orderScope.origin.businessId).toBe("biz_nova");
      expect(orderScope.origin.operationId).toBe("op_nova_lekki_online");
      expect(orderScope.origin.basis).toBe("legacy_mapping");
    }

    // Unlinked ledger row stays unresolved rather than guessing business/operation from holder or usage
    const plainEntry = ds.ledger.find((e) => !e.orderId && !e.linkId && !e.invoiceId && !e.virtualAccountId);
    expect(plainEntry).toBeDefined();
    const plainScope = scopeOfLedgerEntry(plainEntry!, repo);
    expect(plainScope.holderLegalEntityId).toBe(NOVA_LEGAL_ENTITY_ID);
    expect(plainScope.authorizedUsages.length).toBeGreaterThan(0);
    expect(plainScope.origin.status).toBe("unresolved");
    if (plainScope.origin.status === "unresolved") {
      expect(plainScope.origin.legalEntityId).toBe(NOVA_LEGAL_ENTITY_ID);
    }
  });

  it("keeps unresolved financial records visible and included in legal-entity accounting totals", () => {
    const repo = simHierarchyRepository("test");
    const ds = getDataset("test");
    const summary = summarizeLegalEntityLedger(ds.ledger, NOVA_LEGAL_ENTITY_ID, repo);

    expect(summary.totalCount).toBe(ds.ledger.length);
    expect(summary.resolvedCount).toBeGreaterThan(0);
    expect(summary.unresolvedCount).toBeGreaterThan(0);
    expect(summary.resolvedCount + summary.unresolvedCount).toBe(summary.totalCount);

    const ngn = summary.byCurrency.NGN!;
    expect(ngn.totalCount).toBe(ngn.resolvedCount + ngn.unresolvedCount);
    expect(ngn.totalAmount).toBeCloseTo(ngn.resolvedAmount + ngn.unresolvedAmount, 2);
    expect(ngn.unresolvedAmount).toBeGreaterThan(0);
  });
});

describe("Phase 02 — Referential-integrity validator rejects invalid relationships", () => {
  it("rejects operations linked to locations belonging to another business", () => {
    const snap = cloneSeed();
    snap.operations.push({
      id: "op_bad",
      businessId: "biz_eni",
      locationId: "loc_1",
      name: "Cross-biz op",
      operationType: "retail_store",
      status: "active",
    });
    const res = validateHierarchy(snap);
    expect(res.valid).toBe(false);
    expect(res.violations.some((v) => v.code === "cross_business_operation_location")).toBe(true);
  });

  it("rejects zones linked to another business's operation, mismatched nested zones, and cyclic zone parents", () => {
    const crossBiz = cloneSeed();
    crossBiz.zones.push({
      id: "zone_bad_biz",
      businessId: "biz_eni",
      locationId: "loc_1",
      operationId: "op_nova_lekki_retail",
      parentZoneId: null,
      name: "Foreign zone",
      kind: "general",
    });
    expect(validateHierarchy(crossBiz).violations.some((v) => v.code === "cross_business_zone_operation")).toBe(true);

    const badNest = cloneSeed();
    badNest.zones.push({
      id: "zone_bad_nest",
      businessId: "biz_eni",
      locationId: "loc_eni_uyo",
      operationId: "op_eni_nightclub",
      parentZoneId: "zone_eni_lounge_main",
      name: "Cross-op nested VIP",
      kind: "vip",
    });
    expect(validateHierarchy(badNest).violations.some((v) => v.code === "incompatible_nested_zone_operation")).toBe(true);

    const cyclic = cloneSeed();
    const parent = cyclic.zones.find((z) => z.id === "zone_eni_lounge_main")!;
    parent.parentZoneId = "zone_eni_lounge_vip";
    expect(validateHierarchy(cyclic).violations.some((v) => v.code === "cyclic_zone_parent")).toBe(true);
  });

  it("rejects resources linked to operations outside their location or zones outside their operation", () => {
    const badOpLoc = cloneSeed();
    badOpLoc.resources.push({
      id: "res_bad_op_loc",
      businessId: "biz_nova",
      locationId: "loc_2",
      operationId: "op_nova_lekki_retail",
      zoneId: null,
      kind: "register",
      name: "Misplaced register",
    });
    expect(validateHierarchy(badOpLoc).violations.some((v) => v.code === "resource_operation_outside_location")).toBe(true);

    const badZone = cloneSeed();
    badZone.resources.push({
      id: "res_bad_zone",
      businessId: "biz_eni",
      locationId: "loc_eni_uyo",
      operationId: "op_eni_restaurant",
      zoneId: "zone_eni_lounge_vip",
      kind: "station",
      name: "Misplaced station",
    });
    expect(validateHierarchy(badZone).violations.some((v) => v.code === "resource_zone_outside_operation")).toBe(true);
  });

  it("rejects invalid legal relationships, invalid account holders, and unauthorized cross-business account usage", () => {
    const badLegal = cloneSeed();
    badLegal.legalRelationships.push({
      id: "lr_dup_primary",
      businessId: "biz_nova",
      legalEntityId: "le_missing",
      role: "operator",
      primary: true,
    });
    const legalRes = validateHierarchy(badLegal);
    expect(legalRes.violations.some((v) => v.code === "invalid_legal_entity")).toBe(true);
    expect(legalRes.violations.some((v) => v.code === "duplicate_primary_legal_relationship")).toBe(true);

    const badHolder = cloneSeed();
    badHolder.accountOwnerships.push({ accountId: "acc_orphan", holderLegalEntityId: "le_ghost" });
    expect(validateHierarchy(badHolder).violations.some((v) => v.code === "invalid_account_holder")).toBe(true);

    // Unrelated business (even inside the same Organization) cannot use another entity's account
    const badUsage = cloneSeed();
    badUsage.accountUsages.push({
      id: "au_unauth",
      accountId: "acc_ngn_main",
      businessId: "biz_uranium",
      locationId: null,
      operationId: null,
      purposes: ["payouts"],
    });
    expect(validateHierarchy(badUsage).violations.some((v) => v.code === "unauthorized_account_usage")).toBe(true);
  });

  it("rejects invalid product enablements (missing operation, unsupported product, duplicate primary)", () => {
    const snap = cloneSeed();
    snap.productEnablements.push(
      { id: "pe_missing_op", operationId: "op_ghost", product: "serve", role: "primary", status: "active" },
      { id: "pe_bad_prod", operationId: "op_eni_restaurant", product: "unknown_prod" as GrivProduct, role: "integration", status: "active" },
      { id: "pe_dup_primary", operationId: "op_eni_restaurant", product: "retail", role: "primary", status: "active" },
    );
    const res = validateHierarchy(snap);
    expect(res.violations.some((v) => v.code === "invalid_enablement_operation")).toBe(true);
    expect(res.violations.some((v) => v.code === "unsupported_product")).toBe(true);
    expect(res.violations.some((v) => v.code === "duplicate_primary_product_enablement")).toBe(true);
  });
});

describe("Phase 02 — Determinism, Test/Live isolation & Settings discovery", () => {
  it("is deterministic and enforces frozen deep-clone isolation between Test and Live", () => {
    expect(buildHierarchySeed("live")).toEqual(buildHierarchySeed("live"));
    const liveRepo = simHierarchyRepository("live");
    const testRepo = simHierarchyRepository("test");
    const liveSnap = liveRepo.getSnapshot();
    const testSnap = testRepo.getSnapshot();

    expect(liveSnap.env).toBe("live");
    expect(testSnap.env).toBe("test");
    expect(liveSnap.simulated).toBe(true);
    expect(testSnap.simulated).toBe(true);
    expect(liveSnap).not.toBe(testSnap);

    expect(() => {
      (liveSnap.businesses as unknown as Array<{ name: string }>)[0]!.name = "Mutated";
    }).toThrow(TypeError);
    expect(testRepo.getBusiness("biz_nova")?.name).toBe("Nova Retail");
  });

  it("exposes Business structure in Settings search", () => {
    expect(searchSettings("hierarchy").map((s) => s.slug)).toContain("business-structure");
    expect(searchSettings("operations").map((s) => s.slug)).toContain("business-structure");
  });
});