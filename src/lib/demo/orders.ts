/**
 * SAMPLE DATA — fictional Nova Retail orders; changes persist to the browser only.
 *
 * The record shape and the one totals model live in `./order-model`; this module owns the
 * shared store, whose base records come from the simulation layer (src/lib/sim) so a paid
 * order's money is the same ledger row Transactions shows.
 */
import { createSimStore } from "@/lib/sim/store";
import { getDataset } from "@/lib/sim/dataset";
import type { Order } from "./order-model";

export * from "./order-model";

export const orderStore = createSimStore<Order[]>(
  "orders",
  (env) => getDataset(env).orders,
  { overlay: true },
);
export const useOrders = () => orderStore.use();
