/**
 * OPERATIONAL SCOPE CONTRACTS & COMPATIBILITY ADAPTERS (Phase 02).
 *
 * Preserves all existing Nova Retail records unchanged while defining clean scope contracts.
 *
 * Financial separation enforced here:
 * 1. Account ownership   -> AccountOwnership.holderLegalEntityId (which LegalEntity holds the account)
 * 2. Account usage       -> AccountUsage (which business/operation is authorized to use it and for what)
 * 3. Transaction origin  -> TransactionOrigin (which business/operation originated an event)
 *
 * Critical rules:
 * - Never infer unique business or operation origin solely from account ownership or AccountUsage.
 * - Where no explicit origin mapping exists, return `{ status: "unresolved", legalEntityId, accountId }`.
 * - Unresolved financial records MUST remain visible in their legal-entity accounting context and
 *   MUST NEVER be silently excluded from legal-entity financial totals.
 * - Browser-side scoping is NOT backend authorization.
 */
import type { Currency } from "@/lib/money";
import type { LedgerEntry } from "@/lib/demo/ledger";
import type { Payout } from "@/lib/demo/payouts";
import type { Customer } from "@/lib/demo/customers";
import type { Order } from "@/lib/demo/order-model";
import type { Sale } from "@/lib/demo/pos";
import type { Product } from "@/lib/demo/catalog";
import type { Invoice } from "@/lib/demo/invoice-model";
import type { PaymentLink } from "@/lib/demo/payment-links";
import type { VirtualAccount } from "@/lib/demo/virtual-accounts";
import type { AccountUsage, Location, Resource } from "./model";
import type { HierarchyRepository } from "./repository";
import { DEFAULT_BUSINESS_ID } from "./seed";

/** Future-ready transaction attribution contract. */
export type TransactionOrigin =
  | {
      entryId: string;
      status: "resolved";
      businessId: string;
      locationId?: string;
      operationId?: string;
      resourceId?: string;
      basis: "legacy_mapping" | "recorded";
      sourceRef?: string;
    }
  | {
      entryId: string;
      status: "unresolved";
      /** Legal-entity accounting context derived from the account holder so unresolved entries stay in totals. */
      legalEntityId: string | null;
      accountId: string;
      reason: string;
    };

export type LedgerEntryScope = {
  entryId: string;
  accountId: string;
  holderLegalEntityId: string | null;
  holderLegalName: string | null;
  authorizedUsages: readonly AccountUsage[];
  origin: TransactionOrigin;
};

/**
 * Resolve explicit legacy compatibility origin for a ledger entry.
 * Only entries with an explicit commerce/collection foreign key resolve to a business/operation;
 * everything else remains `unresolved` in its legal-entity accounting context.
 */
export function scopeOfLedgerEntry(entry: LedgerEntry, repo: HierarchyRepository): LedgerEntryScope {
  const holderInfo = repo.accountHolder(entry.accountId);
  const authorizedUsages = repo.accountUsagesOf({ accountId: entry.accountId });
  const holderLegalEntityId = holderInfo?.holder.id ?? null;

  let origin: TransactionOrigin;
  if (entry.orderId) {
    origin = {
      entryId: entry.id,
      status: "resolved",
      businessId: DEFAULT_BUSINESS_ID,
      locationId: "loc_1",
      operationId: "op_nova_lekki_online",
      basis: "legacy_mapping",
      sourceRef: entry.orderId,
    };
  } else if (entry.linkId) {
    origin = {
      entryId: entry.id,
      status: "resolved",
      businessId: DEFAULT_BUSINESS_ID,
      basis: "legacy_mapping",
      sourceRef: entry.linkId,
    };
  } else if (entry.invoiceId) {
    origin = {
      entryId: entry.id,
      status: "resolved",
      businessId: DEFAULT_BUSINESS_ID,
      basis: "legacy_mapping",
      sourceRef: entry.invoiceId,
    };
  } else if (entry.virtualAccountId) {
    origin = {
      entryId: entry.id,
      status: "resolved",
      businessId: DEFAULT_BUSINESS_ID,
      basis: "legacy_mapping",
      sourceRef: entry.virtualAccountId,
    };
  } else {
    origin = {
      entryId: entry.id,
      status: "unresolved",
      legalEntityId: holderLegalEntityId,
      accountId: entry.accountId,
      reason: "No explicit business or operation origin recorded; visible under account holder legal-entity accounting context.",
    };
  }

  return {
    entryId: entry.id,
    accountId: entry.accountId,
    holderLegalEntityId,
    holderLegalName: holderInfo?.holder.legalName ?? null,
    authorizedUsages,
    origin,
  };
}

export type CurrencyAccountingTotals = {
  currency: Currency;
  totalCount: number;
  resolvedCount: number;
  unresolvedCount: number;
  totalAmount: number;
  resolvedAmount: number;
  unresolvedAmount: number;
};

export type LegalEntityAccountingSummary = {
  legalEntityId: string;
  totalCount: number;
  resolvedCount: number;
  unresolvedCount: number;
  /** Per-currency totals (never summed across currencies); unresolved records are ALWAYS included in totalAmount. */
  byCurrency: Partial<Record<Currency, CurrencyAccountingTotals>>;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Summarize all ledger records belonging to accounts held by `legalEntityId`.
 * Guarantees unresolved operational attribution remains visible and included in legal-entity totals.
 */
export function summarizeLegalEntityLedger(
  entries: readonly LedgerEntry[],
  legalEntityId: string,
  repo: HierarchyRepository,
): LegalEntityAccountingSummary {
  const byCurrency: Partial<Record<Currency, CurrencyAccountingTotals>> = {};
  let totalCount = 0;
  let resolvedCount = 0;
  let unresolvedCount = 0;

  for (const entry of entries) {
    const scoped = scopeOfLedgerEntry(entry, repo);
    if (scoped.holderLegalEntityId !== legalEntityId) continue;
    totalCount++;
    const isResolved = scoped.origin.status === "resolved";
    if (isResolved) resolvedCount++;
    else unresolvedCount++;

    let bucket = byCurrency[entry.currency];
    if (!bucket) {
      bucket = {
        currency: entry.currency,
        totalCount: 0,
        resolvedCount: 0,
        unresolvedCount: 0,
        totalAmount: 0,
        resolvedAmount: 0,
        unresolvedAmount: 0,
      };
      byCurrency[entry.currency] = bucket;
    }
    bucket.totalCount++;
    bucket.totalAmount = round2(bucket.totalAmount + entry.amount);
    if (isResolved) {
      bucket.resolvedCount++;
      bucket.resolvedAmount = round2(bucket.resolvedAmount + entry.amount);
    } else {
      bucket.unresolvedCount++;
      bucket.unresolvedAmount = round2(bucket.unresolvedAmount + entry.amount);
    }
  }

  return { legalEntityId, totalCount, resolvedCount, unresolvedCount, byCurrency };
}

export function scopeOfPayout(payout: Payout, repo: HierarchyRepository) {
  const holderInfo = repo.accountHolder(payout.source);
  return {
    payoutId: payout.id,
    fundingAccountId: payout.source,
    holderLegalEntityId: holderInfo?.holder.id ?? null,
    initiatingBusinessId: DEFAULT_BUSINESS_ID,
    /** Reserved for Phase 03 identity & authorization assignments. */
    authorizedEmployeeId: null as string | null,
    basis: "legacy_mapping" as const,
  };
}

export function scopeOfCustomer(customer: Customer) {
  return { customerId: customer.id, businessId: DEFAULT_BUSINESS_ID, basis: "legacy_mapping" as const };
}

export function scopeOfOrder(order: Order) {
  return {
    orderId: order.id,
    businessId: DEFAULT_BUSINESS_ID,
    locationId: "loc_1",
    operationId: "op_nova_lekki_online",
    basis: "legacy_mapping" as const,
  };
}

export function scopeOfPosSale(sale: Sale, repo: HierarchyRepository) {
  const registers = repo.resourcesOf({ businessId: DEFAULT_BUSINESS_ID, kind: "register" });
  const matched = sale.till
    ? registers.find((r) => r.name.toLowerCase() === sale.till!.toLowerCase() || r.legacyDeviceId === sale.till)
    : undefined;
  const reg = matched ?? registers.find((r) => r.legacyDeviceId === "dev_1") ?? registers[0];
  return {
    saleId: sale.id,
    businessId: DEFAULT_BUSINESS_ID,
    locationId: reg?.locationId ?? "loc_1",
    operationId: reg?.operationId ?? "op_nova_lekki_retail",
    registerResourceId: reg?.id ?? "res_nova_reg_1",
    basis: "legacy_mapping" as const,
  };
}

export function scopeOfProduct(product: Product) {
  return { productId: product.id, businessId: DEFAULT_BUSINESS_ID, basis: "legacy_mapping" as const };
}

export function scopeOfInventoryStock(sku: string) {
  return {
    sku,
    stockOwnerBusinessId: DEFAULT_BUSINESS_ID,
    stockLocationResourceId: "res_nova_stock_lekki",
    locationId: "loc_1",
    basis: "legacy_mapping" as const,
  };
}

export function scopeOfInvoice(invoice: Invoice) {
  return { invoiceId: invoice.id, businessId: DEFAULT_BUSINESS_ID, operationId: null as string | null, basis: "legacy_mapping" as const };
}

export function scopeOfPaymentLink(link: PaymentLink) {
  return { linkId: link.id, businessId: DEFAULT_BUSINESS_ID, operationId: null as string | null, basis: "legacy_mapping" as const };
}

export function scopeOfVirtualAccount(va: VirtualAccount, repo: HierarchyRepository) {
  const holderInfo = repo.accountHolder("acc_ngn_main");
  return {
    virtualAccountId: va.id,
    holderLegalEntityId: holderInfo?.holder.id ?? null,
    businessId: DEFAULT_BUSINESS_ID,
    basis: "legacy_mapping" as const,
  };
}

/** Legacy POS location (`posLocationsStore`) -> Business Location compatibility adapter. */
export function mapLegacyPosLocationToLocation(posLocationId: string, repo: HierarchyRepository): Location | undefined {
  return repo.locationsOf(DEFAULT_BUSINESS_ID).find((l) => l.id === posLocationId);
}

/** Legacy POS device (`posDevicesStore`) -> Register Resource compatibility adapter. */
export function mapLegacyPosDeviceToResource(deviceId: string, repo: HierarchyRepository): Resource | undefined {
  return repo.resourcesOf({ businessId: DEFAULT_BUSINESS_ID, kind: "register" }).find((r) => r.legacyDeviceId === deviceId);
}