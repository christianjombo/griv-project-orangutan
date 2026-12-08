import type {
  RetailAction,
  RetailPolicy,
  RetailRole,
  RetailStaffMember,
  RetailWorkspaceSlug,
} from "./types";

export interface RetailRoleDefinition {
  role: RetailRole;
  label: string;
  shortLabel: string;
  defaultWorkspace: RetailWorkspaceSlug;
  description: string;
  actions: RetailAction[];
  defaultMaxDiscountPct: number;
  defaultMaxRefundAmount: number;
  defaultMaxVoidAmount: number;
  defaultMaxPoApprovalAmount: number;
}

export const RETAIL_ROLES: Record<RetailRole, RetailRoleDefinition> = {
  cashier: {
    role: "cashier",
    label: "Retail Cashier",
    shortLabel: "Cashier",
    defaultWorkspace: "cashier",
    description: "Barcode checkout, basket suspension, payments, receipts, eligible returns, register shifts.",
    actions: [
      "register.shift_open_close",
      "basket.manage",
      "sale.complete",
      "discount.apply",
      "return.create",
      "issue.report",
    ],
    defaultMaxDiscountPct: 5,
    defaultMaxRefundAmount: 20_000,
    defaultMaxVoidAmount: 0,
    defaultMaxPoApprovalAmount: 0,
  },
  sales_associate: {
    role: "sales_associate",
    label: "Retail Sales Associate",
    shortLabel: "Sales Floor",
    defaultWorkspace: "sales-floor",
    description: "Product & stock lookup, assisted baskets handed to cashier, price & out-of-stock reporting.",
    actions: ["floor.assist", "basket.manage", "issue.report"],
    defaultMaxDiscountPct: 0,
    defaultMaxRefundAmount: 0,
    defaultMaxVoidAmount: 0,
    defaultMaxPoApprovalAmount: 0,
  },
  replenishment_officer: {
    role: "replenishment_officer",
    label: "Shelf Replenishment Officer",
    shortLabel: "Replenish",
    defaultWorkspace: "replenishment",
    description: "Backroom-to-shelf restocking, shelf discrepancies, expiry/damage logging, shelf labels.",
    actions: ["replenish.move", "stock.waste", "stock.count", "issue.report", "transfer.interop_request"],
    defaultMaxDiscountPct: 0,
    defaultMaxRefundAmount: 0,
    defaultMaxVoidAmount: 0,
    defaultMaxPoApprovalAmount: 0,
  },
  receiving_clerk: {
    role: "receiving_clerk",
    label: "Receiving / Stock Clerk",
    shortLabel: "Receiving",
    defaultWorkspace: "receiving",
    description: "Receive PO deliveries, log partial/over/damaged goods, put away stock, dispatch/receive transfers.",
    actions: [
      "receiving.accept",
      "receiving.putaway",
      "replenish.move",
      "stock.waste",
      "stock.count",
      "issue.report",
      "transfer.interop_request",
      "transfer.interop_dispatch",
      "transfer.interop_receive",
    ],
    defaultMaxDiscountPct: 0,
    defaultMaxRefundAmount: 0,
    defaultMaxVoidAmount: 0,
    defaultMaxPoApprovalAmount: 0,
  },
  supervisor: {
    role: "supervisor",
    label: "Retail Supervisor",
    shortLabel: "Supervisor",
    defaultWorkspace: "supervisor",
    description: "Checkout oversight, discount/return/void approvals within limit, price issues, register variances.",
    actions: [
      "register.shift_open_close",
      "register.paid_out",
      "basket.manage",
      "sale.complete",
      "sale.void",
      "discount.apply",
      "return.create",
      "return.approve",
      "price.override",
      "issue.report",
      "issue.resolve",
      "shift.variance_review",
      "staff.assign",
      "approval.decide",
      "transfer.interop_approve",
    ],
    defaultMaxDiscountPct: 15,
    defaultMaxRefundAmount: 75_000,
    defaultMaxVoidAmount: 100_000,
    defaultMaxPoApprovalAmount: 0,
  },
  store_manager: {
    role: "store_manager",
    label: "Store Manager",
    shortLabel: "Store Mgr",
    defaultWorkspace: "manager",
    description: "Store KPIs, workforce, inventory control, procurement oversight, commercial approvals, branches.",
    actions: [
      "setup.manage",
      "register.shift_open_close",
      "register.paid_out",
      "sale.void",
      "discount.apply",
      "return.create",
      "return.approve",
      "price.override",
      "price.approve",
      "catalog.manage",
      "issue.report",
      "issue.resolve",
      "replenish.move",
      "stock.waste",
      "stock.count",
      "receiving.putaway",
      "procurement.po_approve",
      "transfer.interop_request",
      "transfer.interop_approve",
      "transfer.interop_dispatch",
      "transfer.interop_receive",
      "shift.variance_review",
      "staff.assign",
      "approval.decide",
    ],
    defaultMaxDiscountPct: 35,
    defaultMaxRefundAmount: 300_000,
    defaultMaxVoidAmount: 500_000,
    defaultMaxPoApprovalAmount: 2_000_000,
  },
  procurement_manager: {
    role: "procurement_manager",
    label: "Procurement / Category Manager",
    shortLabel: "Procurement",
    defaultWorkspace: "procurement",
    description: "Catalog & barcode setup, reorder proposals, requisitions, purchase orders, cost/price proposals.",
    actions: [
      "catalog.manage",
      "price.propose",
      "procurement.requisition",
      "procurement.po_create",
      "procurement.po_approve",
      "transfer.interop_request",
      "transfer.interop_approve",
    ],
    defaultMaxDiscountPct: 0,
    defaultMaxRefundAmount: 0,
    defaultMaxVoidAmount: 0,
    defaultMaxPoApprovalAmount: 1_500_000,
  },
  finance_officer: {
    role: "finance_officer",
    label: "Retail Finance Officer",
    shortLabel: "Finance",
    defaultWorkspace: "finance",
    description: "Sales & register reconciliation, stock valuation, 3-way invoice matching, payables, period close.",
    actions: [
      "shift.variance_review",
      "finance.invoice_match",
      "finance.payable_authorize",
      "finance.adjust",
      "finance.period_close",
      "return.approve",
    ],
    defaultMaxDiscountPct: 0,
    defaultMaxRefundAmount: 500_000,
    defaultMaxVoidAmount: 0,
    defaultMaxPoApprovalAmount: 5_000_000,
  },
};

export const RETAIL_WORKSPACE_TO_ROLE: Record<Exclude<RetailWorkspaceSlug, "setup">, RetailRole> = {
  cashier: "cashier",
  "sales-floor": "sales_associate",
  replenishment: "replenishment_officer",
  receiving: "receiving_clerk",
  supervisor: "supervisor",
  manager: "store_manager",
  procurement: "procurement_manager",
  finance: "finance_officer",
};

export function canRetailPerform(
  actor: RetailStaffMember,
  action: RetailAction,
  policy: RetailPolicy,
  ctx?: { operationId?: string; amount?: number; percent?: number; registerId?: string },
): { allowed: boolean; reason?: string } {
  if (!actor.active) {
    return { allowed: false, reason: `${actor.name} is inactive.` };
  }
  if (ctx?.operationId && actor.operationIds.length > 0 && !actor.operationIds.includes(ctx.operationId)) {
    return { allowed: false, reason: `${actor.name} is not assigned to this retail operation.` };
  }
  const def = RETAIL_ROLES[actor.role];
  if (!def.actions.includes(action) && !actor.accountOwner) {
    return {
      allowed: false,
      reason: `${def.label} (${actor.name}) does not have permission for "${action}".`,
    };
  }
  if (action === "discount.apply" && ctx?.percent !== undefined) {
    const cap = Math.min(actor.maxDiscountPct, policy.maxManagerDiscountPct);
    if (ctx.percent > cap) {
      return {
        allowed: false,
        reason: `${actor.name} can apply up to ${cap}% discount (requested ${ctx.percent}%). Request supervisor approval.`,
      };
    }
  }
  if ((action === "return.create" || action === "return.approve") && ctx?.amount !== undefined) {
    const cap = Math.min(actor.maxRefundAmount, policy.maxManagerReturnAmount);
    if (ctx.amount > cap && action === "return.create" && actor.role === "cashier") {
      return {
        allowed: false,
        reason: `Cashier return limit is ${cap.toLocaleString("en-NG")} (requested ${ctx.amount.toLocaleString("en-NG")}). Supervisor approval required.`,
      };
    }
    if (ctx.amount > actor.maxRefundAmount && action === "return.approve") {
      return {
        allowed: false,
        reason: `${actor.name} can approve returns up to ${actor.maxRefundAmount.toLocaleString("en-NG")}.`,
      };
    }
  }
  if (action === "sale.void" && ctx?.amount !== undefined && ctx.amount > actor.maxVoidAmount) {
    return {
      allowed: false,
      reason: `${actor.name} can void sales up to ${actor.maxVoidAmount.toLocaleString("en-NG")}.`,
    };
  }
  if (action === "procurement.po_approve" && ctx?.amount !== undefined && ctx.amount > actor.maxPoApprovalAmount) {
    return {
      allowed: false,
      reason: `${actor.name} can approve POs up to ${actor.maxPoApprovalAmount.toLocaleString("en-NG")}.`,
    };
  }
  return { allowed: true };
}

export function accessibleRetailWorkspaces(
  actor: RetailStaffMember | undefined,
  canManageBusiness: boolean,
): RetailWorkspaceSlug[] {
  const all: RetailWorkspaceSlug[] = [
    "cashier",
    "sales-floor",
    "replenishment",
    "receiving",
    "supervisor",
    "manager",
    "procurement",
    "finance",
    "setup",
  ];
  if (canManageBusiness || actor?.accountOwner) return all;
  if (!actor) return [];
  if (actor.role === "store_manager") return all;
  const def = RETAIL_ROLES[actor.role];
  return [def.defaultWorkspace];
}