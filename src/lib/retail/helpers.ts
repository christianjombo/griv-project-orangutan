import { canRetailPerform } from "./permissions";
import {
  RetailDomainError,
  type RetailAction,
  type RetailAuditEvent,
  type RetailProduct,
  type RetailStaffMember,
  type RetailState,
} from "./types";

let seq = 1;

export function makeId(prefix: string): string {
  seq += 1;
  return `${prefix}_${Date.now().toString(36)}_${seq.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function getRetailActor(state: RetailState, staffId?: string): RetailStaffMember {
  const id = staffId ?? state.activeStaffId;
  const found = state.staff.find((s) => s.id === id) ?? state.staff[0];
  if (!found) {
    throw new RetailDomainError("NO_STAFF", "No retail staff configured for this operation.");
  }
  return found;
}

export function requireRetailPermission(
  state: RetailState,
  action: RetailAction,
  opts?: { staffId?: string; amount?: number; percent?: number; registerId?: string },
): RetailStaffMember {
  const actor = getRetailActor(state, opts?.staffId);
  const check = canRetailPerform(actor, action, state.policy, {
    operationId: state.meta.operationId,
    ...(opts?.amount !== undefined ? { amount: opts.amount } : {}),
    ...(opts?.percent !== undefined ? { percent: opts.percent } : {}),
    ...(opts?.registerId ? { registerId: opts.registerId } : {}),
  });
  if (!check.allowed) {
    throw new RetailDomainError("FORBIDDEN", check.reason ?? "Action not permitted.");
  }
  return actor;
}

export function appendRetailAudit(
  state: RetailState,
  actor: RetailStaffMember,
  action: string,
  entityType: string,
  entityId: string,
  summary: string,
): RetailAuditEvent[] {
  const evt: RetailAuditEvent = {
    id: makeId("raud"),
    at: nowIso(),
    actorStaffId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action,
    entityType,
    entityId,
    summary,
  };
  return [evt, ...state.audit];
}

export function resolveProductByBarcode(
  products: RetailProduct[],
  rawBarcode: string,
): RetailProduct | null {
  const code = rawBarcode.trim().toLowerCase();
  if (!code) return null;
  return (
    products.find(
      (p) =>
        p.active &&
        (p.primaryBarcode.toLowerCase() === code ||
          p.sku.toLowerCase() === code ||
          p.alternateBarcodes.some((b) => b.toLowerCase() === code)),
    ) ?? null
  );
}

export function effectivePriceForLocation(product: RetailProduct, locationId: string): number {
  return product.locationPrices[locationId] ?? product.sellingPrice;
}

export function findStockLocationId(
  state: RetailState,
  kind: "sales_floor" | "backroom" | "central_stockroom" | "receiving_area" | "damaged_quarantine",
): string {
  const exact = state.inventory.locations.find((l) => l.kind === kind);
  if (exact) return exact.id;
  return state.inventory.locations[0]?.id ?? "sloc_mkt_floor";
}

export function productStockAt(state: RetailState, product: RetailProduct, locationId: string): number {
  const item = state.inventory.items.find((i) => i.id === product.stockItemId);
  return item?.balances[locationId] ?? 0;
}

export function productTotalStock(state: RetailState, product: RetailProduct): number {
  const item = state.inventory.items.find((i) => i.id === product.stockItemId);
  if (!item) return 0;
  return Object.entries(item.balances)
    .filter(([locId]) => {
      const loc = state.inventory.locations.find((l) => l.id === locId);
      return loc ? loc.kind !== "damaged_quarantine" : true;
    })
    .reduce((sum, [, qty]) => sum + qty, 0);
}