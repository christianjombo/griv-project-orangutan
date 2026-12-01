# Griv Phase 01 — Assessment and migration roadmap

Nothing in the app changes in this phase. Findings marked **Verified** come from reading the code. Everything else is a proposal.

## 1. Executive assessment
Griv today is a high-fidelity, single-business **fintech and commerce prototype** for one merchant ("Nova Retail"). It has strong money tooling: balances, transactions, transfers, payouts, links, invoices, virtual accounts and cards. It also has a basic commerce layer: store, orders, products, inventory, POS, customers and suppliers. Almost all business data is simulated in the browser. The brand, design kit and shared simulated data are solid foundations. The organisation hierarchy, multi-product structure, scoped staff access and feature activation do not exist yet. Readiness: **good for the money and commerce parts; early for the platform structure.**

## 2. Current architecture inventory (Verified)
- TanStack Start + React, file routes in `src/routes` (~45 pages). One app shell (`AppShell`) with a fixed menu: Home, Balances, Cards, Transactions, Payments group, Marketplace group, Grow, Settings, Previews (Merchant Groups) and Trashed.
- Data: the seeded simulated dataset `src/lib/sim` covers ledger, accounts, links, invoices, orders, virtual accounts and POS, with Test and Live datasets. Settings, team and compliance data sit in separate in-memory demo stores (`src/lib/demo/settings/*`).
- Lovable Cloud tables: `profiles`, `user_roles` and `ai_*` (AI threads, runs, audit) only. No business, location or staff tables.
- Integrations: AI Gateway (Griv AI chat), pdf-lib invoices. No payment provider, email or inventory backend.

## 3. Brand and design system (Verified, keep all of it)
- Tokens in `src/styles.css`: Lava Orange, Blackwood, Winter Cream, Baby Yellow and Peridot, all oklch; Hanken Grotesk and JetBrains Mono.
- `src/components/griv/kit`, `DashboardPage`, `status.ts` colours, `money.ts` formatting, `CurrencyLabel`, `MerchantBrand` and the MailerLite/MailerSend list patterns.
- New product workspaces must reuse this kit. No new visual language.

## 4. Organisation gap analysis
| Canonical level | Today (Verified) |
|---|---|
| Organization | None (the merchant-group pages are only visual comparisons) |
| Business | One implicit business (`businessStore` profile, a singleton) |
| Location | Only `posLocationsStore` (POS settings), with a `perLocation` inventory flag that is off |
| Business Unit | None |
| Zone / Station | None (POS devices link to a location only) |
| Legal entity | Mixed into the business profile (legalName, regNumber, tin, entityType) |

Risk: every store assumes one business. Adding a hierarchy means adding scope ids to records such as the ledger, orders and inventory.

## 5. Registration and onboarding gaps (Verified)
`/onboarding` is a 7-step wizard. Its "business type" means **legal form** (Individual, Ltd, NGO and so on), plus a free-text industry. It also asks for payment methods and capabilities. Registration, verification and operation setup are mixed together. There is no per-operation setup, no adding a second business or operation, and no prerequisites. Verification states and documents exist in Settings. Target: separate legal registration, verification, operations (one or many products) and setup checklists driven by a configurable setup engine.

## 6. Identity and permissions gaps (Verified)
- Members have one **role** each. There are 7 system roles with resource.action permissions over 19 resources, plus optional balance-account access. Settings use `can()` checks, but only in the UI.
- Missing: job functions separate from roles, assignments scoped to business, location or unit, one person holding several assignments, workspaces, and server enforcement. Cloud `user_roles` is used only for AI admin.

## 7. Products and feature activation
- No product or entitlement model exists. The menu is static. Onboarding "capabilities" are collected but gate nothing. The Merchant Groups preview shows sample sidebars and add-ons only.
- **Club Uranium Bulk Payouts:** today payouts are a single-business flow with drafts that stay Pending, with no approval scope. The target needs four parts: (1) feature activation with eligibility and terms per business, (2) a scope covering the business and its funding accounts, (3) separate permissions for creating batches, approving and releasing, and (4) assignment to specific staff. Activation must not grant access on its own.

## 8. Shared capabilities
Already shared and worth keeping: ledger, money, tax rates, customers, catalog and inventory, approvals pattern, insights. To consolidate: POS locations and future locations become one Location entity. The products, catalog and online-store product lists become one Catalog. Payout and transfer approvals become one Approvals engine. Activity, AI audit and mutation logs become one Audit log.

## 9. UX and navigation
Keep `AppShell` and the current menu style. Add a context switcher at the top of the sidebar (Organization → Business → Location/Unit). Build the menu from the products and features enabled at that scope and the user's permissions. Add product workspaces (Serve, Retail and so on) as menu groups, with shared areas (Money, Catalog, People, Reports) always present. Add a Feature Marketplace inside Settings.

## 10. Target architecture
```text
Identity (user) ─┬─ Assignment(job function, permission set, scope) ── Workspace
                 │
Organization? ── Business ─┬─ LegalEntity(s)
                           ├─ ProductEnablement(product, status)
                           ├─ FeatureActivation(feature, scope, terms)
                           └─ Location ── BusinessUnit(product) ── Zone/Station
Shared services: Catalog · Inventory(owner + stock location) · Payments/Ledger
                 · Finance · Approvals · Audit · Notifications · Reporting
```
Every operational record carries `businessId` and an optional `locationId`/`unitId`. Inventory ownership and stock location are separate fields.

## 11. Migration roadmap
| Phase | Scope | Depends on | Risk |
|---|---|---|---|
| 02 | Hierarchy in the simulated dataset + scope ids on records | — | Medium (touches every store) |
| 03 | Job functions, permission sets, scoped assignments | 02 | Medium |
| 04 | Split registration / verification / operation setup | 02 | Low–Med |
| 05 | Product + feature entitlements, marketplace, Bulk Payouts | 02, 03 | Medium |
| 06 | Context switcher, dynamic menu, workspaces | 02, 05 | Medium |
| 07 | Consolidate catalog, locations, approvals, audit | 02 | Medium |
| 08 | Product workflows (Serve, Retail, Stay…) | 06, 07 | Per product |
| 09–10 | Cross-product flows, validation, moving to Cloud | all | High |

## 12. Decisions requiring review
1. Keep the hierarchy in browser simulation for now, or move it into Lovable Cloud tables in Phase 02 (this requires real sign-in for merchants).
2. Is a Business Unit always tied to one product, or can it host several?
3. Is legal entity owned by Business, or shared across businesses in an Organization?
4. Does a balance account belong to Business or Legal entity?
5. How do the existing 7 roles map to new permission sets (kept as templates or replaced)?
6. Are there separate Test/Live datasets per business, or one per Organization?
7. What happens to the Merchant Groups preview once real workspaces exist?

## 13. Immediate next step (Phase 02, first milestone)
Add the hierarchy to the simulated dataset only, with no UI redesign:
- New sim entities: Organization (optional), Business, LegalEntity, Location, BusinessUnit, Zone/Station. Seed scenarios: Nova Retail (today's business, so nothing breaks), Eni Stores, Club Uranium and a multi-business owner.
- Add `businessId` (and `locationId`/`unitId` where relevant) to ledger, orders, POS, inventory and accounts. Today's records map to Nova Retail.
- Turn POS locations into Locations.
- Add tests for referential integrity, single-business compatibility and determinism.
- A read-only "Business structure" page in Settings to inspect the tree.

## Technical details
- Extend `src/lib/sim/dataset.ts` with `hierarchy.ts`. Keep all existing ids and base records first so the current tests stay green.
- Default scope = Nova Retail, so every existing page keeps working unchanged until Phase 06 adds the switcher.
- Record the hierarchy rules in `src/lib/sim/AGENTS.md`.
