import type {
  ServeAction,
  ServePolicy,
  ServeRole,
  ServeStaffMember,
  ServeWorkspaceSlug,
  StationKind,
} from "./types";

export interface RoleMeta {
  role: ServeRole;
  label: string;
  shortLabel: string;
  workspace: ServeWorkspaceSlug;
  summary: string;
  defaultMaxDiscountPct: number;
  defaultMaxVoidAmount: number;
  defaultMaxRefundAmount: number;
}

export const SERVE_ROLES: Record<ServeRole, RoleMeta> = {
  waiter: {
    role: "waiter",
    label: "Waiter / Server",
    shortLabel: "Floor",
    workspace: "floor",
    summary: "Tables, guest sessions, orders, ticket handover and checkout requests.",
    defaultMaxDiscountPct: 0,
    defaultMaxVoidAmount: 0,
    defaultMaxRefundAmount: 0,
  },
  bartender: {
    role: "bartender",
    label: "Bartender / Bar Operator",
    shortLabel: "Bar",
    workspace: "bar",
    summary: "Bar ticket queue, direct counter sales, 45 ml / 90 ml spirit pours and bar close.",
    defaultMaxDiscountPct: 0,
    defaultMaxVoidAmount: 0,
    defaultMaxRefundAmount: 0,
  },
  chef: {
    role: "chef",
    label: "Chef / Kitchen Staff",
    shortLabel: "Kitchen",
    workspace: "kitchen",
    summary: "Kitchen display queue, prep status progression, 86 unavailable items and notes.",
    defaultMaxDiscountPct: 0,
    defaultMaxVoidAmount: 0,
    defaultMaxRefundAmount: 0,
  },
  cashier: {
    role: "cashier",
    label: "Cashier / Payment Operator",
    shortLabel: "Cashier",
    workspace: "cashier",
    summary: "Register shifts, bills, splits, cash and simulated electronic collections.",
    defaultMaxDiscountPct: 0,
    defaultMaxVoidAmount: 0,
    defaultMaxRefundAmount: 0,
  },
  floor_manager: {
    role: "floor_manager",
    label: "Floor Manager",
    shortLabel: "Floor Mgr",
    workspace: "floor-manager",
    summary: "Live floor supervision, delegated approvals, staff assignments and guest disputes.",
    defaultMaxDiscountPct: 15,
    defaultMaxVoidAmount: 50_000,
    defaultMaxRefundAmount: 50_000,
  },
  inventory_manager: {
    role: "inventory_manager",
    label: "Inventory Manager",
    shortLabel: "Inventory",
    workspace: "inventory",
    summary: "Stock receipts, inter-location transfers, recipes, waste, counts and requisitions.",
    defaultMaxDiscountPct: 0,
    defaultMaxVoidAmount: 0,
    defaultMaxRefundAmount: 0,
  },
  general_manager: {
    role: "general_manager",
    label: "General Manager",
    shortLabel: "General Mgr",
    workspace: "manager",
    summary: "Commercial performance, pricing, delegated authority, workforce and escalations.",
    defaultMaxDiscountPct: 50,
    defaultMaxVoidAmount: 500_000,
    defaultMaxRefundAmount: 500_000,
  },
  accountant: {
    role: "accountant",
    label: "Accountant / Finance Officer",
    shortLabel: "Finance",
    workspace: "finance",
    summary: "Sales recognition, collections reconciliation, COGS, variance, closeout and audit.",
    defaultMaxDiscountPct: 0,
    defaultMaxVoidAmount: 0,
    defaultMaxRefundAmount: 500_000,
  },
};

export const WORKSPACE_TO_ROLE: Record<Exclude<ServeWorkspaceSlug, "setup">, ServeRole> = {
  floor: "waiter",
  bar: "bartender",
  kitchen: "chef",
  cashier: "cashier",
  "floor-manager": "floor_manager",
  inventory: "inventory_manager",
  manager: "general_manager",
  finance: "accountant",
};

const ROLE_ACTIONS: Record<ServeRole, ServeAction[]> = {
  waiter: [
    "session.open",
    "session.transfer",
    "session.close",
    "order.create",
    "order.cancel_pre_prep",
    "ticket.handover",
    "complaint.manage",
  ],
  bartender: [
    "session.open",
    "session.transfer",
    "session.close",
    "order.create",
    "order.cancel_pre_prep",
    "ticket.progress",
    "ticket.handover",
    "bar.direct_sale",
    "menu.availability",
    "shift.open_close",
    "bill.manage",
    "bill.settle",
    "stock.waste",
  ],
  chef: ["ticket.progress", "ticket.handover", "menu.availability"],
  cashier: ["shift.open_close", "bill.manage", "bill.settle", "session.close"],
  floor_manager: [
    "setup.manage",
    "session.open",
    "session.transfer",
    "session.close",
    "order.create",
    "order.cancel_pre_prep",
    "order.cancel_post_prep",
    "ticket.progress",
    "ticket.handover",
    "bar.direct_sale",
    "menu.availability",
    "shift.open_close",
    "bill.manage",
    "bill.settle",
    "bill.refund",
    "discount.apply",
    "approval.decide",
    "tab.merge",
    "staff.assign",
    "complaint.manage",
  ],
  inventory_manager: [
    "menu.availability",
    "recipe.edit",
    "stock.receive",
    "stock.transfer",
    "stock.waste",
    "stock.count",
    "stock.procure_request",
  ],
  general_manager: [
    "setup.manage",
    "session.open",
    "session.transfer",
    "session.close",
    "order.create",
    "order.cancel_pre_prep",
    "order.cancel_post_prep",
    "ticket.progress",
    "ticket.handover",
    "bar.direct_sale",
    "menu.availability",
    "menu.price_edit",
    "recipe.edit",
    "shift.open_close",
    "bill.manage",
    "bill.settle",
    "bill.refund",
    "discount.apply",
    "approval.decide",
    "tab.merge",
    "stock.receive",
    "stock.transfer",
    "stock.waste",
    "stock.count",
    "stock.procure_request",
    "stock.approve_purchase",
    "stock.authorize_payment",
    "staff.assign",
    "complaint.manage",
    "finance.reconcile",
    "finance.day_close",
  ],
  accountant: [
    "bill.refund",
    "stock.authorize_payment",
    "finance.reconcile",
    "finance.adjust",
    "finance.day_close",
  ],
};

export interface PermissionCheck {
  allowed: boolean;
  reason?: string;
}

export function canPerform(
  staff: ServeStaffMember | undefined,
  action: ServeAction,
  policy: ServePolicy,
  opts?: {
    operationId?: string;
    amount?: number;
    percent?: number;
    stationKind?: StationKind;
  },
): PermissionCheck {
  if (!staff || !staff.active) {
    return { allowed: false, reason: "Active staff assignment is required." };
  }
  if (
    opts?.operationId &&
    staff.role !== "general_manager" &&
    staff.role !== "accountant" &&
    staff.operationIds.length > 0 &&
    !staff.operationIds.includes(opts.operationId)
  ) {
    return {
      allowed: false,
      reason: `${staff.name} is not assigned to this operation.`,
    };
  }
  const allowedActions = ROLE_ACTIONS[staff.role];
  if (!allowedActions.includes(action) && !staff.accountOwner) {
    return {
      allowed: false,
      reason: `${SERVE_ROLES[staff.role].label} is not authorized for ${action}.`,
    };
  }
  if (action === "ticket.progress" && opts?.stationKind) {
    if (staff.role === "chef" && opts.stationKind === "bar") {
      return { allowed: false, reason: "Kitchen staff cannot progress Bar station tickets." };
    }
    if (staff.role === "bartender" && opts.stationKind !== "bar" && opts.stationKind !== "pass") {
      return { allowed: false, reason: "Bar operators cannot progress Kitchen station tickets." };
    }
  }
  if (action === "discount.apply" && opts?.percent !== undefined) {
    const policyCap =
      staff.role === "general_manager" ? policy.maxGmDiscountPct : policy.maxManagerDiscountPct;
    const limit = Math.min(staff.maxDiscountPct, policyCap);
    if (opts.percent > limit) {
      return {
        allowed: false,
        reason: `Discount of ${opts.percent}% exceeds ${staff.name}'s ${limit}% authority limit.`,
      };
    }
  }
  if (action === "bill.refund" && opts?.amount !== undefined) {
    const policyCap =
      staff.role === "floor_manager" ? policy.maxManagerRefundAmount : policy.maxGmRefundAmount;
    const limit = Math.min(staff.maxRefundAmount, policyCap);
    if (opts.amount > limit) {
      return {
        allowed: false,
        reason: `Refund amount exceeds ${staff.name}'s authority cap (${limit.toLocaleString("en-NG")}).`,
      };
    }
  }
  if (action === "order.cancel_post_prep" && opts?.amount !== undefined) {
    if (opts.amount > staff.maxVoidAmount) {
      return {
        allowed: false,
        reason: `Post-prep cancellation exceeds ${staff.name}'s void authority.`,
      };
    }
  }
  return { allowed: true };
}

export function accessibleWorkspacesForStaff(
  staff: ServeStaffMember | undefined,
  canManageBusiness: boolean,
): ServeWorkspaceSlug[] {
  if (canManageBusiness || staff?.role === "general_manager") {
    return [
      "floor",
      "bar",
      "kitchen",
      "cashier",
      "floor-manager",
      "inventory",
      "manager",
      "finance",
      "setup",
    ];
  }
  if (!staff) return ["floor"];
  const base: ServeWorkspaceSlug[] = [SERVE_ROLES[staff.role].workspace];
  if (staff.role === "floor_manager") {
    base.push("floor", "bar", "kitchen", "cashier", "setup");
  }
  return Array.from(new Set(base));
}