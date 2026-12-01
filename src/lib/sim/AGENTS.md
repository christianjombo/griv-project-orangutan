# Shared simulation layer

- Commerce (payment links, invoices, orders, virtual accounts, POS receipts) is generated here in `commerce.ts`, not by per-module fixtures. Every payment a link, invoice or order shows is written into the shared ledger carrying `linkId` / `invoiceId` / `orderId`, and a virtual account's collections carry `virtualAccountId`, so the money on those pages is literally the Transactions row behind it.
- POS receipts intentionally get no ledger row: Insights treats them as canonical sales that are never added to financial volume, so recording them as payments too would count the same money twice.
- Record shapes and the single totals model live in `src/lib/demo/invoice-model.ts` and `src/lib/demo/order-model.ts`, which import no stores, so this layer can build records without importing the stores that re-export them.
- The original literal records (`BASE_COMMERCE`) stay first and unchanged in every collection so existing screens, links and tests keep their identities; generated records are appended after them.
