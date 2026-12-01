/**
 * SAMPLE DATA — fictional Nova Retail invoices; amounts in major currency units.
 *
 * The record shape and the one totals model live in `./invoice-model`; this module owns the
 * shared store, whose base records come from the simulation layer (src/lib/sim) so an
 * invoice's payments are the same ledger rows Transactions shows.
 */
import { createSimStore } from "@/lib/sim/store";
import { getDataset, BASE_COMMERCE } from "@/lib/sim/dataset";
import type { Invoice } from "./invoice-model";

export * from "./invoice-model";

/** The original literal invoices; the full simulated collection lives in invoicesStore. */
export const INVOICES: Invoice[] = BASE_COMMERCE.invoices;

/** Shared invoice store so the listing, editor and details page stay in sync. */
export const invoicesStore = createSimStore<Invoice[]>(
  "invoices",
  (env) => getDataset(env).invoices,
  { overlay: true },
);
export const useInvoices = () => invoicesStore.use();
export const getInvoice = (id: string) => invoicesStore.get().find((r) => r.id === id);
/** Insert or replace an invoice record. */
export const upsertInvoice = (r: Invoice) =>
  invoicesStore.set((all) => (all.some((x) => x.id === r.id) ? all.map((x) => (x.id === r.id ? r : x)) : [r, ...all]));
