# Owner switcher and adaptive overview

## What you will get

A dark Griv bar across the top of the workspace with four connected parts — Organisation, Business, Location, Operation — and an overview that changes with what you have selected.

```text
[griv] | Organisation   | Business      v | Location      v | Operation      v |   [Jump to] [You]
       | Eni Holdings   | All businesses  | All locations   | All operations   |
```

- The part that defines your current view is highlighted in Peridot, as in your sketch.
- Organisation appears only when your businesses are grouped. Ungrouped businesses simply start at Business.
- Clicking Business, Location or Operation opens one panel with three columns and a search box ("Try restaurant uyo"). You can pick from any column in any order.
- Location and Operation work together: hold "Restaurant" and change the place, or hold "Uyo" and change the operation. A combination that does not exist is shown greyed as "No Restaurant here" rather than hidden.
- "Add or edit places" in the panel opens the existing Business structure page.
- "Jump to" replaces today's search icon and uses the same search.
- Your selection is kept in the page address, so refresh, back and shared links return to the same view.

## The overview at each level

| Selection | What the page shows |
|---|---|
| Organisation, all businesses | Compare table: one row per business with sales today, open orders, people on an open till shift, items needing you. Tabs: Businesses / Operations / Locations |
| One business, all locations | "Side by side" grid: operations down, locations across, each cell showing sales today and items needing you; "Not here" where that operation is not at that place. Tabs: Side by side / Operations / Locations |
| One location or one operation type | The same grid narrowed to that row or column |
| One operation at one location | Focused view: "Orders right now" columns (New, In progress, Ready) for Serve operations, or today's sales and open tills for Retail, plus "People on shift" |

Every level also shows:
- A headline and one-line summary built from recorded figures.
- "Waiting longest": open orders across the selection, oldest first, with where they are and who took them.
- "Needs you": pending approvals and operations that still need setup, each with "Go there" to the existing task page.

Names in the tables are links that narrow the selection, as the underlines in your sketch suggest.

## Keeping the figures honest

Some things in the sketch are not recorded by the app today, so they will not be invented:

- "3% ahead of a usual Tuesday": shown only when earlier weeks of sales exist for the same weekday in that selection. Until then the headline reads, for example, "Eni Stores has taken ₦386k today".
- "Late" orders: there is no promised time on orders, so the page shows how long each has waited instead of a late count.
- "On shift": counted from open till shifts only, and labelled that way; there is no staff clock-in yet.
- Alerts such as "No cook has clocked in" or "Room 204 has no hot water", and buttons like "Message the kitchen", "Find cover", "Assign someone": left out, because staff rota, maintenance requests and messaging do not exist. "Needs you" carries only approvals and setup items.
- Hotel and other operations without detailed setup show "No activity recorded yet" in their cells.
- Sales are never added together across different currencies.

## What stays the same

- Serve and Retail role pages, the operation's Overview / Setup / Operations / Team / Reports sections, and who can open what.
- Staff who are not owners or managers see only the businesses and operations they are assigned to in the switcher.
- The getting-started view for a business with nothing recorded yet (setup progress and operation cards) stays, shown under the new bar.
- Everything remains saved in this browser only.

## Side menu

The dark side menu is replaced by the light one in your sketch: Overview, Needs you (with count), then the existing pages — Business structure, People & access, Business features, Compliance, Developer platform — under "Setup and structure". Orders, Stock and Money from the sketch are not added in this release, because there are no cross-operation pages behind them yet; they are listed under optional ideas.

## Build order

1. Selection rules and tests (which combinations are valid, what each level contains).
2. Figures across businesses, locations and operations, with tests for the honest fallbacks.
3. Top bar and switcher panel, replacing the business dropdown in the side menu.
4. Adaptive overview for the four levels.
5. Walk through as Eni Stores (Supermarket in Uyo; Hotel and Bar & Lounge in Lekki; group Eni Holdings) on desktop and phone, then run the full test suite.

## Technical details

- New `src/lib/operations/scope.ts`: pure `resolveScope({ business, location, operation }, account)` returning the level (organisation / business / location / operation-type / single operation), the matching operations, and per-column option lists with availability. Operation column groups by category so one type can span locations.
- Scope lives in optional search params `biz`, `loc`, `op` on `/workspace` (validated with `fallback()` from `@tanstack/zod-adapter`); `setActiveBusinessId` is still called on business change so Structure, Workforce, Features and Compliance keep working unchanged. `/operations/$operationId` highlights the matching chips from its param.
- `useAccountWorkspace` currently limits `visibleOperations` to the active business; add `accessibleOperations` across all the user's businesses using the same per-business role rule, without changing `visibleOperations`.
- New `src/lib/operations/metrics.ts`: per-operation today's sales (Retail completed sales; Serve from `computeFinanceSummary`), open orders/tickets with age from `createdAt`, open register shifts, pending approvals, same-weekday baseline (null when no prior weeks). `useOperationSummaries` extended to accept the wider operation list.
- UI in `src/components/griv/rebuild/scope/` (`ScopeBar`, `ScopePanel`, `CompareTable`, `SideBySideGrid`, `OperationFocus`, `WaitingLongest`, `NeedsYou`); `Shell.tsx` layout changes to top bar plus light side menu; `Overview.tsx` delegates to the level components and keeps the no-business and getting-started states.
- Phone layout: chips collapse to one "Eni Stores · Uyo · Restaurant" button opening the panel as a full-height sheet with stacked columns; grids scroll horizontally inside their own container.
- Tests in `src/test/owner-scope.test.ts`: scope resolution, unavailable combinations, employee visibility, no cross-currency sums, baseline hidden without history. Rule recorded in `src/lib/operations/AGENTS.md`.

## Optional ideas

- Orders, Stock and Money pages across the current selection.
- Promised times on orders so "late" can be counted.
- Staff clock-in so "people on shift" covers everyone, not only tills.
