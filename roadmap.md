# Roadmap — shared simulation layer

## PDF corrections — prototype scope
- [x] 01 New payout recipients (already implemented).
- [x] 03 Green credit text, red debit text and unbroken signed balance-history amounts.
- [x] 04 Receiving details and Pending funding flow (already implemented; real matching awaits providers).
- [x] 02 Flagged currency/account selectors.
- [x] 05 Own-account, Griv-user and external transfer flows.
- [x] 06 Fresh CVV and masked saved-card checkout.
- [x] 07 Simulated underpayment/overpayment holding, reversal and refund rules.
- [x] 08 Single payout details page, review and Pending receipt; draft recovery.
- [x] 09 Team virtual-account access preview and audit trail.
- [x] 10 Storefront logo upload and customer-facing brand reuse.
- [x] 11 POS staff/shift and supervisor-approval prototype.
- [x] 12 Available-first balance summary and separate On hold.
- [ ] Fee responsibility for under/overpayment — awaits the merchant/customer fee policy decision.
- [ ] Real provider matching, settlement/refunds, secure staff authentication and enforced account scopes — blocked by unconnected operational backend/providers.

- [x] Payout recipient dropdown: reference-style Add new recipient first, bank logos, keyboard-dismissible selectors.
- [x] Main Balances Add Funds: copyable receiving details/reference, formatted input, sent-money confirmation and separate simulated card/crypto steps.

- [x] 1. `src/lib/sim/`: seeded RNG + `generateDataset(seed)` (interconnected customers, accounts, ledger, transfers, payouts, cards, card txns, funding, settlements)
- [x] 2. Test/Live environments: two isolated datasets from fixed seeds, toggle swaps dataset
- [x] 3. Mutation persistence: sim stores persist overlays to localStorage, hydrated post-mount via `hydrateSimStores()` in AppShell; demo money stays pending
- [x] 4. Transactions + Balances migrated onto sim (ledger/accounts/transfers/payouts stores, balance-history store-derived)
- [x] 5. Cards migrated onto sim (cards, card txns, funding, activity; totals derived)
- [x] 6. Insights + Dashboard consume the same stores (consistent by construction)
- [x] 8. Griv AI tools read the shared dataset in both environments (simulated, labelled)
- [x] 9. Tests: determinism, referential integrity, cross-module reconciliation (192 passing)

## Follow-ups (not started)
- [x] 7. Migrate Invoices / Payment Links / Commerce (orders, POS, virtual accounts) onto sim-generated records with cross-references (ledger `linkId`/`invoiceId`/`orderId`)
- Superseded by the unified operations rebuild: Griv AI UI redesign and simulated financial AI actions are not scheduled.

## Phase 02 — Core Business Hierarchy & Domain Foundation
- [x] Domain model (`src/lib/hierarchy/model.ts`), deterministic seed (`seed.ts`), validator & service (`service.ts`), replaceable repository (`repository.ts`), and compatibility scope adapters (`scope.ts`)
- [x] Keep unresolved operational attribution visible in legal-entity accounting totals (never invent attribution, never silently exclude)
- [x] Wire `hierarchy` onto `SimDataset` without shifting Nova Retail seeded data or Test/Live isolation
- [x] Read-only Business Structure page under Settings (`business-structure`)
- [x] Comprehensive test suite (`src/test/hierarchy.test.ts`), baseline comparison, and browser verification

## Unified operations rebuild — master v2 (supersedes unfinished legacy enhancements)
- [x] Preserve a source recovery archive and inspect existing persistent-data tables without changing them.
- [x] Capture baseline tests before structural replacement.
- [x] New operations-first shell, authorized training context switching and business overview.
- [x] Connected training identity → category → adaptive registration → business/location/operation → setup → workspace; resumable browser draft.
- [x] Editable optional organizations, locations, operations, nested zones and distinct stations.
- [x] Training employee invitations, acceptance, scoped workspace visibility and suspension.
- [x] Business feature requests and independent simulated eligibility; no financial execution.
- [x] Compliance contexts and separate simulated business review requests.
- [x] API applications, scope-specific justification/review/revocation, restricted Pharmacy requests and separate Live eligibility; configured-only webhooks.
- [x] Separated Account creation (`/auth`), authenticated Business Registration (`/businesses/new` with dynamic category/legal-form/jurisdiction/intended-operations/capabilities/verification rules), Invited Employee acceptance (`/invitations`), and isolated Demo/Training exploration (`/explore`), backed by Lovable Cloud Auth + RLS tables (`profiles` with phone & job title, `griv_businesses`, `griv_locations`, `griv_operations`, `griv_memberships`, `griv_invitations`).
- [x] Production-only app boundary: removed in-app Training/Demo mode and fictional registration flow from the production shell and workspace routes; separated Griv Production, deferred Griv Demo, and Developer Sandbox boundaries.
- [ ] Separate Griv Demo environment (temporary 48-hour isolated workspaces with preconfigured scenarios and cleanup) — intentionally deferred per user direction; treat current app build strictly as Griv Production.
- [ ] Automated invitation email delivery — invitations persist and accept via `/invitations`, while transactional email sending awaits email domain setup.
- [ ] Authoritative jurisdiction requirements, evidence uploads and regulatory review — blocked on verified requirements and review service.
- [ ] Working API credentials, real webhooks, usage logs and Live financial processing — blocked on secure issuing/execution services.
- [ ] Detailed product operations and shared financial/inventory execution — waiting for individual product specifications; deliberately not started.
- [ ] Complete typed catalog/room/rate editors, additional product workspaces and shared-service screens — outside this first functioning vertical slice; incomplete, not represented as delivered.

## Griv Serve — Hospitality Operations & Eight Role Workspaces
- [x] Pure Griv Serve domain layer (`src/lib/serve/`): zones, VIP tables, stations (incl. cross-operation routing), registers, menu items with 45 ml / 90 ml portions & recipes, guest sessions, tabs, idempotent orders, fulfillment tickets, bills, equal/by-item/custom splits, cash & simulated electronic payments, refunds, register shifts, inter-location non-revenue transfers, goods receipts, waste, counts, separated procurement/payment authorization, approvals, disputes, finance reconciliation, day closeout, and audit trail.
- [x] Eight role-specific operational workspaces (`floor`, `bar`, `kitchen`, `cashier`, `floor-manager`, `inventory`, `manager`, `finance`) plus `setup` under `/operations/$operationId/serve/$workspace`, mounted from Serve operations on `/operations/$operationId`.
- [x] On-demand fictional scenario loader (Eni Stores + Emmanuel VIP journey, Single Restaurant, Club Uranium) into user-owned Serve operations.
- [x] Automated domain & VIP test suite (`src/test/serve-domain.test.ts`, 8 tests covering all acceptance rules and 10 VIP variants) and Playwright verification across all eight workspaces + mobile width.
- [ ] Multi-device backend persistence & server-enforced authorization for Griv Serve — currently browser-local (`griv:serve:<operationId>`) behind `ServeRepository` per user preference.
- [ ] Live electronic payment terminals, bank transfer verification, fiscal receipt printing, and supplier payout execution — blocked on live payment/hardware provider integration.

## Griv Retail — Supermarket & Retail Operations + Shared Inventory
- [x] Extracted shared location-scoped inventory ledger (`src/lib/shared-inventory/`, `griv:inventory:<locationId>`) with idempotent movements, paired internal moves, and 4-step inter-operation requisitions enforcing legal-entity ownership checks; rewired Griv Serve onto it.
- [x] Pure Griv Retail domain layer (`src/lib/retail/`): catalog/variants/alternate barcodes, pack-to-base-unit conversion, location pricing & promotions, price snapshots, idempotent checkout (`clientRequestId`), split cash + simulated electronic tenders, sellable/damaged/exchange returns, register shifts with cash variance routing, POs, goods receipts (`invoicePaid: false`), put-away, replenishment, 3-way supplier invoice matching, role limits, finance reports, and audit trail.
- [x] Eight connected Retail role workspaces (`cashier`, `sales-floor`, `replenishment`, `receiving`, `supervisor`, `manager`, `procurement`, `finance`) plus `setup` under `/operations/$operationId/retail/$workspace` and direct no-sign-in simulator at `/retail` and `/retail/$workspace`.
- [x] Three reference scenarios (Eni Stores Supermarket sharing `sim_loc_uyo` with Serve, 50-SKU Small Convenience Store, and 2-branch Multi-Branch Retailer) and comprehensive automated acceptance test suite (`src/test/retail-domain.test.ts`).
- [ ] Multi-device backend persistence & server-enforced authorization for Griv Retail & Shared Inventory — currently browser-local behind repository interfaces per user preference.
- [ ] Live payment terminals, thermal receipt printers, cash drawers, weighing scales, camera scanners, and live supplier disbursements — explicitly marked simulated or not connected until hardware/provider bridges are integrated.

## Complete Account & Adaptive Business Onboarding (Approved Design v4)
- [x] Browser-local onboarding & identity domain layer (`src/lib/onboarding/`): account registration, strict single-use expiring rate-limited 6-digit email OTP verification (no arbitrary codes accepted), resumable 7-step Business Onboarding drafts, conditional legal-structure rules (`Individual` / `Other` registered vs unregistered), 12-activity to distinct Griv product mapping, Bar & Lounge VIP Zone logic, exact Step 4 payment preference copy, Organization authorization/approval boundaries, and idempotent business creation — stored in browser `localStorage` (`griv:production-local:v1`) per user direction (no custom backend or Lovable Cloud).
- [x] Preserved-design UI for Phase A (Get Started dark Blackwood + warm cream split, Verify Email with 6-digit boxes + simulated browser inbox, dark Blackwood Welcome), Part B (Empty Personal Workspace with Add a business / Join a business / safe access requests), Phase B (7-step pale-peach sidebar + warm cream wizard at `/onboarding` and `/businesses/new`), and Part D (cream Business Creation Success at `/setup-complete`).
- [x] Comprehensive automated acceptance suite (`src/test/onboarding-v4.test.ts`) covering all 16 acceptance tests from the v4 specification.
- [ ] Real backend persistence, transactional email delivery for OTPs/invitations, legal entity document verification, and live payment/capability activation — intentionally browser-local / simulated per user instruction ("simulate the data or store in browser. Don't use a custom backend or lovable").

## First-owner experience refactor
- [x] Shared validated readiness and first-owner dashboard.
- [x] Five-section operation navigation, connected editable setup and actual activity reports.
- [x] Owner task access, scoped team invitations and preserved role workflows.
- [x] Included/optional/restricted features, separate compliance contexts, API requests and no merchant demo controls.
- [x] Eni end-to-end browser checks, regression tests and visual verification.

## Owner switcher and adaptive overview
- [x] Connected Organisation / Business / Location / Operation switcher with search, kept in the page address.
- [x] Adaptive overview: business compare table, side-by-side grid, focused operation view, Waiting longest and Needs you from recorded activity only.
- [ ] Orders, Stock and Money pages across the current selection — not built; needs cross-operation pages.
- [ ] "Late" order counts and full staff-on-shift figures — need promised times on orders and staff clock-in, which are not recorded yet.
