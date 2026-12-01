# Griv Serve — implementation plan

## Goal
Turn each Serve operation (Restaurant, Bar & Lounge, Nightclub, Quick-service) in the signed-in workspace into a working hospitality system with eight role workspaces sharing one set of records. A waiter's order shows up as the kitchen's ticket, the cashier's bill, the stock movement and the finance record.

## What stays the same
- Griv brand, sign-in, business registration, structure, People & access, compliance and developer pages.
- Legacy finance routes and Nova Retail data.
- No Demo server, no Sandbox, no Test/Live switch, no Stay or Retail workflows.
- Money is never shown as really moved: cash is recorded by staff, card and transfer results are marked "simulated" until a provider is connected.

## Where it lives
- Entry: `/operations/$operationId` gets a Serve home with role tiles, shown when the operation's type is Serve-powered.
- Role workspaces under `/operations/$operationId/serve/...`: floor (waiter), bar, kitchen, cashier, floor manager, inventory, manager, finance, plus setup.
- Each person sees only the tiles their operation assignment and role allow.

## Delivery order (each stage tested before the next)
1. Setup and domain: tables, zones (incl. VIP), stations, menu items with prices, routing to stations, portions (e.g. 45 ml / 90 ml of a 750 ml bottle), recipes, registers, staff-to-station assignments.
2. First full slice: table → guest session → tab → order → kitchen and bar tickets → ready → served → bill → simulated payment → stock used → sales and payment records.
3. Bar counter sales, sold-by-the-portion bottles, unavailable items, open tabs.
4. Billing depth: mixed payment methods, partial payments, equal / by-item / custom splits, moving tables without double charges, refunds with history, register shift open/close with cash counted vs expected.
5. Inventory: receive stock, transfers between stock locations (no revenue), wastage and breakage (separate from sales), stock counts and variance, reorder requests.
6. Manager and approvals: floor overview, staff moves, handovers, discount/void/comp requests with limits, approve or reject within delegated authority, complaints.
7. Finance: sales by operation and station, collections reconciliation against register activity, cost of goods, stock variance, audit trail and day close.
8. End-to-end checks, including the Eni Stores VIP journey: ₦24,000 personal tab, ₦360,000 VIP tab, six ₦60,000 shares, ₦84,000 owed by Emmanuel, ₦384,000 total, partial payments and final balances.

## Technical details
- Serve records are kept in browser storage for now (one store per operation, keyed `griv:serve:<operationId>`), behind a repository interface so Lovable Cloud can replace it later without touching screens. Each device has its own copy: this is not multi-user and gives no backend security, and the app says so in the Serve workspace. Every role screen reads the same store, so a waiter's order immediately appears as the kitchen ticket in the same browser (other tabs update through storage events).
- Records: tables, zones, stations, registers, menu items, portions, recipes, guest sessions, tabs, orders, order items, tickets, bills, bill allocations, payments, register shifts, stock locations, stock items, stock movements, approvals, audit events, staff assignments.
- Business rules (totals, splits, routing, stock consumption, permissions) live in a pure module `src/lib/serve/` with unit tests; every write goes through one store action with an idempotency key so a double tap never creates two orders or two payments (idempotency keys).
- Stock is deducted once, when an item is marked served/sold; transfers create paired movements and no sale; payments are separate from sales events.
- Role permissions are per action (e.g. `bill.settle`, `discount.approve`, `recipe.edit`) and checked in the domain service on every action, not just hidden in the UI (a simulated check until the backend takes over).
- Tablet-first layouts for floor, bar, kitchen and cashier screens.
- Eni Stores / Club Uranium scenarios: a "load sample Serve setup" action that fills an operation the user owns with clearly fictional tables, menu and stock, instead of shared fake records.

## Report
Completion report per section 29 of the brief, with screenshots of all eight workspaces.
