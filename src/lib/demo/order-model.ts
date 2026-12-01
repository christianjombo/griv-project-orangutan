/**
 * The pure order model: record shape plus the one total used by Orders, Online Store,
 * POS and the dashboard's e-commerce section.
 *
 * Kept free of store imports so the shared simulation layer (src/lib/sim) can build order
 * records without importing the order store back. `src/lib/demo/orders.ts` re-exports
 * everything here.
 */
import { taxRatesStore } from "./tax-rates";

export const fulfilments = [
  "Unfulfilled",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
  "Returned",
] as const;

export const payments = [
  "Paid",
  "Awaiting payment",
  "Refunded",
  "Partially refunded",
  "Failed",
] as const;

export type Order = {
  id: string;
  customerId: string;
  date: string;
  channel: "Online Store" | "POS";
  payment: (typeof payments)[number];
  fulfilment: (typeof fulfilments)[number];
  items: { name: string; sku: string; variant: string; price: number; quantity: number }[];
  discount: number;
  delivery: number;
  carrier: string;
  tracking: string;
  notes: string[];
  events: { label: string; time: string; note?: string }[];
  refundPending: boolean;
};

/** The merchant's configured exclusive tax rate — never a hardcoded percentage. */
export function orderTaxRate() {
  const exclusive = taxRatesStore.get().find((t) => !t.inclusive);
  return exclusive ? exclusive.rate / 100 : 0;
}

/** Orders are sold in NGN only; totals never mix currencies. */
export function totals(o: Order) {
  const subtotal = o.items.reduce((n, i) => n + i.price * i.quantity, 0);
  const vat = Math.round((subtotal - o.discount) * orderTaxRate() * 100) / 100;
  return { subtotal, vat, total: subtotal - o.discount + vat + o.delivery };
}
