# Griv Retail — eight connected role workspaces

## Goal
Add Griv Retail to Supermarket and Retail Store operations: eight staff workspaces that all share one live state, covering checkout, receiving, shelf restocking, buying, supervision, management and finance. Retail and Serve must use **one shared stock record** per location, so moving 24 drinks from the Eni supermarket to the Bar & Lounge changes both sides and creates no sale.

## Decisions carried over (same as Serve)
- Records are saved in the browser per device, behind a swappable storage layer; no syncing between devices yet.
- Card, transfer and POS payments stay labelled **simulated**; cash is staff-recorded.
- A public no-sign-up simulator at `/retail` with Eni Stores preloaded, plus the same workspaces inside signed-in Supermarket/Retail operations, with a "Load Eni Stores sample" button.
- Role permissions and approval limits are checked on every action, not only hidden in the screen.

## What each role gets
1. **Cashier** — open register shift with opening float, barcode/search scanning, quantities and weighed units, suspend/resume basket, discount requests, split payments (cash + simulated electronic), change calculation, printable receipt, returns/exchanges with receipt lookup, shift close with counted cash.
2. **Sales Associate** — product lookup (price, stock on shelf/backroom, location), report out-of-stock and price mismatch, build an assisted basket handed to a cashier.
3. **Shelf Replenishment** — restock list from shelf minimums, move backroom → shelf, report shelf discrepancies, record expiry and damage (wastage, not sales), label reprint queue.
4. **Receiving Clerk** — receive against purchase orders, partial/over/wrong/damaged delivery handling, put-away to locations; receipts never mark supplier invoices paid.
5. **Supervisor** — live register monitor, approve discounts/voids/returns within limits, resolve price issues, review register variances, staff assignment.
6. **Store Manager** — store performance, workforce, stock control, buying oversight, larger approvals, branch comparison.
7. **Procurement / Category** — product and barcode setup, reorder suggestions, requisitions → purchase orders, cost and price changes (with approval), supplier performance.
8. **Finance** — sales vs collections reconciliation, register reconciliation, stock valuation, three-way invoice matching (order/receipt/invoice), payables, refunds, period close and audit trail.

## Connected flows that must work end to end
- Supermarket checkout: water, milk, rice, soft drinks = ₦32,500; ₦20,000 cash + ₦12,500 simulated electronic; stock drops once; shift totals correct; retrying submit never creates a second sale.
- Buying to sale: purchase order → receive → put-away → restock shelf → sell → reports.
- Returns: sellable return goes back to stock, damaged return goes to wastage, exchange nets correctly.
- Eni Stores cross-product: supermarket 100 → 76, Bar 0 → 24, total stays 100, ₦0 revenue from the transfer; Bar then sells 6 → 18, recorded once as a Bar sale only. Different legal owners are flagged instead of treated as a simple transfer.
- Register shift close with expected vs counted cash and supervisor sign-off on variance.

## Technical details
- New pure domain modules in `src/lib/retail/`: `types.ts` (Product, Variant, Barcode, PriceList, Promotion, Register, Shift, Basket, Sale, SaleLine, PaymentAllocation, Return, PurchaseRequisition, PurchaseOrder, GoodsReceipt, SupplierInvoice, StockCount), `checkout-ops.ts`, `receiving-ops.ts`, `replenishment-ops.ts`, `procurement-ops.ts`, `permissions.ts`, `reports.ts`, `scenarios.ts`, `store.ts` (key `griv:retail:<operationId>`), `repository.ts`.
- **Shared inventory**: extract stock balances and movements from Serve into `src/lib/shared-inventory/` keyed by location (`griv:inventory:<locationId>`), with stock locations owned by operations. Serve's `consumeInventoryForOrderItem`, transfers and wastage are rewired to it; existing Serve per-operation stock is migrated once on load. Idempotency keys stay on every movement. Inter-operation requisition → approval → dispatch → receive creates paired transfer_out/transfer_in movements.
- Sale submission uses a client request id so retries return the existing sale.
- Routes: `/operations/$operationId/retail/$workspace`, public `/retail` and `/retail/$workspace`; UI in `src/components/griv/retail/`, reusing Serve layout patterns and the Griv kit, status colours from `src/lib/status.ts`, money from `src/lib/money.ts`.
- Barcode input works with keyboard-wedge scanners (fast typed input + Enter); camera scanning, receipt printers and cash drawers are listed as not connected.
- Tests in `src/test/retail-domain.test.ts` for the spec's acceptance list: catalog/barcode, ₦32,500 checkout and retry, stock integrity, returns cases, PO/receipt/invoice matching, shift close variance, role limits, and the Eni 100/76/24/18 cross-product case. Existing Serve tests must still pass after the inventory extraction.
- Update `src/lib/serve/AGENTS.md`, add `src/lib/retail/AGENTS.md`, roadmap, and a completion report with screenshots of all eight workspaces in Files.

## Build order
1. Shared inventory extraction + Serve rewire, Serve tests green.
2. Retail domain, catalog, Eni Stores scenario.
3. Cashier and registers. 4. Receiving and put-away. 5. Replenishment and Sales Associate. 6. Procurement. 7. Supervisor and Store Manager. 8. Finance. 9. Cross-product flow, tests, browser checks, report.

## Not included / stays unconnected
Real payment processing, hardware (printers, drawers, scales, camera scanning), supplier payouts, device sync and backend-enforced security for these records.
