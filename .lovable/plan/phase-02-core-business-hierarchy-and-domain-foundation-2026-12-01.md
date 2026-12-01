# Phase 02 — Core business hierarchy and domain foundation

This milestone is about data and structure. It adds no new workflows, changes no navigation and adds no real tenancy. Everything stays as browser simulation behind replaceable service boundaries, and none of it is backend security.

## 1. Domain entities and relationships
```text
Organization? ─< Business >─< LegalRelationship >─ LegalEntity
                   │                                     │
                   ├─< Location ─< Operation (Business Unit)
                   │      │            ├─< Zone ─< Zone (nested, e.g. VIP)
                   │      │            └─< ProductEnablement(product, status)
                   │      └─< Resource(kind: register | station | stock_location | room | equipment,
                   │                   operationId?, zoneId?)
                   └─< AccountUsage(accountId, scope, purpose) >── BalanceAccount ── holder: LegalEntity
```
- **Organization**: optional grouping. `Business.organizationId` can be null. It owns no funds, legal identity or stock.
- **Business**: brand or operating identity, with `primaryLegalEntityId` kept for convenience and full links in `LegalRelationship`.
- **LegalEntity**: `{ id, legalName, entityType, regNumber?, regAuthority?, tin?, country, fictional }`. `LegalRelationship { businessId, legalEntityId, role: "owner" | "operator", primary }` allows many-to-many links.
- **Location**: a site or branch `{ id, businessId, name, address, city, state, country, status }`.
- **Operation** (Business Unit; shown to merchants as "Operations"): `{ id, businessId, locationId, name, operationType, config, status: draft | active | paused | closed }`. Operation types include `retail_store`, `restaurant`, `bar_lounge`, `nightclub`, `lodging`, `online_store` and others.
- **ProductEnablement**: `{ operationId, product: serve | retail | stay | store | …, role: primary | integration, status }`. This is how one operation can use several products. The feature activation engine comes later.
- **Zone**: a customer or service area, with optional `parentZoneId`, owned by one operation.
- **Resource**: a register, station (fulfilment or work area), stock location, room or equipment. These are never operations. A resource always has a `locationId` and may have an `operationId` and `zoneId`.

## 2. Financial ownership
- Add `holderLegalEntityId` to each `BalanceAccount` through a hierarchy adapter map, keyed by the existing account id. The account records themselves stay unchanged.
- `AccountUsage { accountId, businessId, locationId?, operationId?, purpose: "collections" | "payouts" | "reporting" }` grants allowed use or reporting context only, never ownership.
- Ownership is never derived from an operation id or an organization. The ledger is not rewritten. Scope is resolved by an adapter: a ledger entry links to its account, the account to its holder, and usage gives the business context.

## 3. Operational scope contracts (adapters, no record rewrite)
| Domain | Scope |
|---|---|
| Ledger entry | via account (holder + usage); unchanged rows |
| Payout | account holder + funding account + initiating business; authorised employee field reserved |
| Customer | business level |
| Order (online) | business + `online_store` operation |
| POS receipt | business + location + operation + register resource |
| Product / catalog | business level |
| Inventory stock | stock owner (business) + stock location resource |
| Invoice / payment link | business (+ optional operation) |
| Virtual account | holder legal entity + business usage |
Each contract is a typed function, `scopeOf<Domain>(record)`, in `src/lib/hierarchy/scope.ts`. Nova records resolve to Nova by default, without new fields.

## 4. POS locations versus stock locations (mapping decisions)
Today `posLocationsStore` (`loc_1` Lekki flagship, `loc_2` Ikeja mall kiosk) holds **sites with staff counts**, and `posDevicesStore` holds **registers**. Mapping:
- `loc_1` and `loc_2` become Nova **Locations**, keeping the same ids.
- POS devices (`dev_*`) become **Register resources** that point to those Locations. The POS settings stores stay as they are, and an adapter maps between them.
- No stock locations exist today (`perLocation: false`). Each Nova Location gets one seeded "Main store" **stock location**, and current stock is attributed to the Lekki one by the adapter.
- This mapping is recorded in `src/lib/sim/AGENTS.md`.

## 5. Seeded scenarios (all new ones marked fictional)
- **Nova Retail** (default, no organization). Its legal entity is built from the existing `businessStore` fields (Nova Retail Limited, RC 1849302, TIN unchanged). Locations: Lekki flagship (operations: Retail store, Online store) and Ikeja kiosk (Retail store). The existing accounts are held by Nova Retail Limited.
- **Eni Stores**, Uyo, Akwa Ibom, with one location and four operations: Supermarket (retail, Retail product), Restaurant (Serve), Bar & Lounge (Serve) with a **VIP zone**, and Nightclub (Serve). Resources: checkout registers, kitchen station, bar station, backroom and bar store stock locations. No legal entity is invented: `legalRelationships` is empty and the UI shows "Legal entity not provided".
- **Club Uranium**: a nightclub business with operations Main floor and Rooftop lounge (Serve), zones VIP and Dance floor, and bar stations. It belongs to the portfolio organization. Bulk Payouts is not enabled and appears only as a future feature placeholder in data comments, never as a fintech registration.
- **Portfolio organization** ("Okon Hospitality Group", fictional) groups Club Uranium and a fictional hotel business (Lodging via Stay, plus Hotel Restaurant via Serve with a Stay folio integration enablement). Nova Retail stays outside it, showing a business with no organization.
- Generated deterministically, identical in Test and Live, and kept out of every financial collection. New businesses get no ledger or financial rows, so balances and Insights don't change.

## 6. New modules and boundaries
- `src/lib/hierarchy/model.ts`: pure types and validators (no stores).
- `src/lib/hierarchy/seed.ts`: deterministic seed (Nova from base data, plus fictional scenarios).
- `src/lib/hierarchy/repository.ts`: `HierarchyRepository` interface (`listBusinesses`, `getBusiness`, `locationsOf`, `operationsOf`, `zonesOf`, `resourcesOf`, `legalEntitiesOf`, `accountHolder`, `accountUsage`) plus `simHierarchyRepository`, which reads `getDataset(env).hierarchy`. A future Cloud repository implements the same interface.
- `src/lib/hierarchy/service.ts`: `validateHierarchy()` rejects invalid links (an operation's location from another business, a zone whose operation is in another business, a resource on a foreign location, an account used outside the holder's linked businesses), plus `defaultBusinessId()` returning Nova and the `scopeOf*` adapters.
- `src/lib/sim/dataset.ts`: add the `hierarchy` field, appended without changing existing collections.
- Settings: add a `business-structure` entry to `src/lib/settings/registry.ts` and a page `src/components/griv/settings/pages/BusinessStructure.tsx`. It is a read-only tree (Organization → Business → Location → Operations → Zones/Resources) with a legal entity panel and an account holder/usage panel, built from the existing settings UI and kit, and labelled "Sample structure — fictional businesses".

## 7. Existing files affected
- `src/lib/sim/dataset.ts` (add field), `src/lib/settings/registry.ts` (one entry), `src/components/griv/settings/pages/index.tsx` (register the page), `src/lib/sim/AGENTS.md` (rules).
- Read only, never changed: `accounts.ts`, `ledger.ts`, `payouts.ts`, `pos.ts`, `settings/commerce.ts`, `settings/business.ts`, `catalog.ts`, `inventory.ts`, `orders.ts`, `customers.ts`. They are adapted through the scope functions, so no record fields change in this milestone.

## 8. Legacy compatibility
- All existing ids, stores, routes and pages stay untouched. With no current scope, everything resolves to Nova.
- The Merchant Groups preview is unchanged.

## 9. Tests (new `src/test/hierarchy.test.ts`, plus a baseline)
- Step 0 baseline: run the full suite and record the count (currently 215) and snapshot hashes of Nova ledger, order, POS and inventory ids for Test and Live.
- New tests: optional organization; business→location; location→operation; zone/station ownership (VIP belongs to Bar & Lounge); several operations per location (Eni has 4); several businesses per organization; Nova has no organization; explicit legal relationships (Nova = RC 1849302, Eni has none); default context = Nova; referential integrity; determinism; Test/Live isolation; Nova financial collections identical to the baseline; validator rejects cross-business locations, zones, resources and account usage.

## 10. Implementation sequence (each step reviewable)
1. Baseline tests and fingerprints.
2. `model.ts` + validators + tests.
3. `seed.ts` + dataset field + integrity and scenario tests.
4. Repository + service + `scopeOf*` adapters + tests.
5. Read-only Business Structure settings page, checked in the browser.
6. AGENTS.md rules, roadmap update.

## 11. Risks
- Generator ordering: adding the hierarchy after commerce must not shift seeded random values. It uses a separate seeded stream, which the baseline fingerprints test.
- Duplicate truth: Nova's legal data is in both `businessStore` and the legal entity. The seed reads from the store's initial values, and edits stay in Settings until a later phase.
- People may read browser scoping as security, so the code and the page state that it is a preview only.

## 12. Approved refinements
- **Three separate financial concepts.** Ownership: `holderLegalEntityId`. Usage: `AccountUsage`. Attribution: `TransactionOrigin { entryId, businessId, operationId?, resourceId?, basis: "legacy_mapping" | "recorded" } | { entryId, status: "unresolved" }`. Origin is never inferred from the holder or from usage. Legacy Nova entries resolve only through explicit mappings: links, invoices, orders, POS and virtual accounts point to Nova operations, and everything else stays `unresolved`. The future origin contract lives in `scope.ts`, and the ledger is not rewritten.
- **Legal consistency.** Nova's legal entity is a read-only view built from `businessStore`, not a second editable copy. AGENTS.md records that it will later move to one authoritative LegalEntity source. Fictional businesses have no legal entity and show "Legal registration incomplete".
- **Resources.** Typed references only (`register | station | stock_location | room | equipment`) with scoped parents, with no generic config blob and no room, stock-ledger, drawer or fulfilment behaviour.
- **Validator** additionally rejects: nested zones with mismatched operations, zone cycles, resources whose operation is outside their location, resources whose zone is outside their operation, legal relationships pointing at missing businesses or entities, duplicate primary legal relationships, invalid account holders, usage by a business not linked to the holder, enablements for missing operations or unsupported products, and more than one primary enablement per operation.
- **Isolation.** The repository returns frozen deep copies per environment, and the tests show that changing one environment's result leaves the other unchanged. Live is labelled simulated.
- **Hotel** business in the portfolio has Accommodation (Stay) and Restaurant (Serve, primary, with a Stay folio integration enablement).
- Fictional businesses get no financial records.
- **Completion report** covers files, entities, demo tree, adapters, ownership/usage/attribution, validation rules, baseline vs final test counts, deviations, technical debt and a screenshot of the Business Structure page. Phase 03 does not start automatically.
