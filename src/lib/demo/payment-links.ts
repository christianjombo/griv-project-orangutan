/**
 * SAMPLE DATA — Nova Retail collection links and fictional confirmed payments.
 *
 * Base records come from the simulation layer (src/lib/sim), where every payment a link
 * shows is also written into the shared ledger with the link's id, so the link's page and
 * Transactions agree.
 */
import { createSimStore } from "@/lib/sim/store";
import { getDataset, BASE_COMMERCE } from "@/lib/sim/dataset";
import { formatMoney, type Currency } from "@/lib/money";
import type { BuilderConfig, RecurringInterval } from "./link-builder";

export type LinkPayment = { reference: string; customer: string; amount: number; date: string; method?: string };

/** Word after the slash in price labels, e.g. Weekly → "week", Quarterly → "3 months". */
export const INTERVAL_SUFFIX: Record<RecurringInterval, string> = {
  Daily: "day",
  Weekly: "week",
  Monthly: "month",
  Quarterly: "3 months",
  Yearly: "year",
};
export type LinkInterval = RecurringInterval;

export const LINK_MODELS = [
  "Fixed amount",
  "Customer enters amount",
  "Monthly subscription",
  "14 day trial then Monthly subscription",
] as const;
export const LINK_STATUSES = ["Active", "Inactive", "Expired"] as const;
export type LinkModel = (typeof LINK_MODELS)[number];

export type PaymentLink = {
  id: string;
  name: string;
  slug: string;
  model: LinkModel;
  amount: number;
  /** Length of the free trial, only for "14 day trial then Monthly subscription". */
  trialDays?: number;
  min: number;
  max: number;
  currency: Currency;
  description: string;
  phone: boolean;
  address: boolean;
  expiry: string;
  redirect: string;
  /** Billing interval for recurring links (Monthly unless the builder saved another one). */
  interval?: LinkInterval;
  /** Call-to-action label from the builder ("Pay" / "Subscribe" when unset). */
  cta?: string;
  /** Full Create/Edit workspace configuration, so editing a link never loses settings. */
  config?: BuilderConfig;
  status: "Active" | "Inactive" | "Expired";
  created: string;
  payments: LinkPayment[];
};

export const linkUrl = (r: PaymentLink) => `https://pay.griv.africa/novaretail/${r.slug}`;

/** The original literal links; the full simulated collection lives in linksStore. */
export const PAYMENT_LINKS: PaymentLink[] = BASE_COMMERCE.links;

/** Shared between the Payment Links list and each link's own page, so edits follow the merchant. */
export const linksStore = createSimStore<PaymentLink[]>(
  "links",
  (env) => getDataset(env).paymentLinks,
  { overlay: true },
);
export const useLinks = () => linksStore.use();
export const getLink = (id: string) => linksStore.get().find((l) => l.id === id);

/** Row-menu actions in display order; Deactivate sits below a divider. */
export const LINK_ACTIONS = [
  { key: "copy-url", label: "Copy url" },
  { key: "preview", label: "Preview payment link" },
  { key: "rename", label: "Change name" },
  { key: "edit", label: "Edit" },
  { key: "copy-live", label: "Copy to live mode" },
  { key: "divider" },
  { key: "deactivate", label: "Deactivate" },
] as const;

/** Price-column text, e.g. "₦12,500", "₦2,500 /month" or "₦15,000 /week · 30-day trial". */
export function priceLabel(r: Pick<PaymentLink, "model" | "amount" | "currency" | "trialDays" | "interval">) {
  const per = INTERVAL_SUFFIX[r.interval ?? "Monthly"];
  if (r.model === "Monthly subscription") return `${formatMoney(r.amount, r.currency)} /${per}`;
  if (r.model === "14 day trial then Monthly subscription")
    return `${formatMoney(r.amount, r.currency)} /${per} · ${r.trialDays ?? 14}-day trial`;
  if (r.model === "Fixed amount") return formatMoney(r.amount, r.currency);
  return "Customer chooses";
}
