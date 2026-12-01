/**
 * SAMPLE DATA — Nova Retail Lekki shop sales; no provider connectivity.
 *
 * Base receipts come from the simulation layer (src/lib/sim). POS receipts deliberately get
 * no ledger row: Insights treats them as canonical sales that are never added to financial
 * volume, so recording them as payments too would count the same money twice.
 */
import { createSimStore } from "@/lib/sim/store";
import { getDataset, BASE_COMMERCE } from "@/lib/sim/dataset";

export type SaleLine = { sku: string; name: string; label: string; price: number; qty: number };
export type Sale = {
  id: string;
  time: string;
  lines: SaleLine[];
  subtotal: number;
  discount: number;
  vat: number;
  total: number;
  customer: string;
  method: "Cash" | "Bank transfer";
  status: "Completed" | "Awaiting confirmation" | "Failed" | "Cancelled";
  tendered: number;
  staffId?: string;
  staffName?: string;
  till?: string;
};

/** The original literal receipt; the full simulated collection lives in salesStore. */
export const POS_SALES: Sale[] = BASE_COMMERCE.posSales;

export const salesStore = createSimStore<Sale[]>(
  "pos-sales",
  (env) => getDataset(env).posSales,
  { overlay: true },
);
export const useSales = () => salesStore.use();
