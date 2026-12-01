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
- [ ] Griv AI UI redesign from the brief (conversation-first layout, rich response components, contextual drawer)
- [ ] Simulated AI actions that write mutation-log events (fund card, create invoice) with confirmation previews

## Phase 02 — Core Business Hierarchy & Domain Foundation
- [x] Domain model (`src/lib/hierarchy/model.ts`), deterministic seed (`seed.ts`), validator & service (`service.ts`), replaceable repository (`repository.ts`), and compatibility scope adapters (`scope.ts`)
- [x] Keep unresolved operational attribution visible in legal-entity accounting totals (never invent attribution, never silently exclude)
- [x] Wire `hierarchy` onto `SimDataset` without shifting Nova Retail seeded data or Test/Live isolation
- [x] Read-only Business Structure page under Settings (`business-structure`)
- [x] Comprehensive test suite (`src/test/hierarchy.test.ts`), baseline comparison, and browser verification
