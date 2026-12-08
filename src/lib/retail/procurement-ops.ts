import { upsertStockItems } from "@/lib/shared-inventory";
import { appendRetailAudit, makeId, nowIso, requireRetailPermission } from "./helpers";
import { RETAIL_ROLES } from "./permissions";
import { computeRetailFinanceSummary } from "./reports";
import {
  RetailDomainError,
  type PriceChangeProposal,
  type PurchaseOrder,
  type PurchaseRequisition,
  type RetailApprovalKind,
  type RetailApprovalRequest,
  type RetailFinanceAdjustment,
  type RetailPeriodClose,
  type RetailProduct,
  type RetailRole,
  type RetailState,
  type ShelfLabelTask,
  type SupplierInvoice,
} from "./types";

export function addRetailProduct(
  state: RetailState,
  input: {
    sku: string;
    name: string;
    variantName?: string;
    category: string;
    brand?: string;
    primaryBarcode: string;
    alternateBarcodes?: string[];
    sellingUnit?: string;
    purchaseUnit?: string;
    packSize: number;
    costPrice: number;
    sellingPrice: number;
    supplierId: string;
    shelfMinQty?: number;
    shelfMaxQty?: number;
    aisleLocation?: string;
    weighable?: boolean;
    staffId?: string;
  },
): RetailState {
  const actor = requireRetailPermission(state, "catalog.manage", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const name = input.name.trim();
  const barcode = input.primaryBarcode.trim();
  if (!name || !barcode) {
    throw new RetailDomainError("INVALID_INPUT", "Product name and primary barcode are required.");
  }
  if (!Number.isFinite(input.sellingPrice) || input.sellingPrice <= 0 || !Number.isFinite(input.costPrice) || input.costPrice < 0) {
    throw new RetailDomainError("INVALID_INPUT", "Selling price must be positive and cost cannot be negative.");
  }
  if (!Number.isFinite(input.packSize) || input.packSize < 1) {
    throw new RetailDomainError("INVALID_INPUT", "Pack size must be at least 1.");
  }
  const dupBarcode = state.products.some(
    (p) =>
      p.primaryBarcode.toLowerCase() === barcode.toLowerCase() ||
      p.alternateBarcodes.some((b) => b.toLowerCase() === barcode.toLowerCase()),
  );
  if (dupBarcode) {
    throw new RetailDomainError("DUPLICATE_BARCODE", `Barcode ${barcode} is already assigned to another product.`);
  }
  const id = makeId("prd");
  const stockItemId = `stk_${id}`;
  const floorLoc = state.inventory.locations.find((l) => l.kind === "sales_floor")?.id ?? "sloc_mkt_floor";
  const stockroomLoc = state.inventory.locations.find((l) => l.kind === "central_stockroom")?.id ?? "sloc_mkt_stockroom";
  const product: RetailProduct = {
    id,
    sku: input.sku.trim() || `SKU-${id.slice(-5).toUpperCase()}`,
    name,
    variantName: input.variantName?.trim() || "Standard",
    category: input.category.trim() || "Groceries",
    brand: input.brand?.trim() || "House Brand",
    description: `${name} (${input.sellingUnit || "unit"})`,
    baseUnit: input.weighable ? "kg" : "unit",
    sellingUnit: input.sellingUnit?.trim() || (input.weighable ? "kg" : "unit"),
    purchaseUnit: input.purchaseUnit?.trim() || (input.packSize > 1 ? "carton" : "unit"),
    packSize: Math.round(input.packSize),
    primaryBarcode: barcode,
    alternateBarcodes: (input.alternateBarcodes ?? []).map((b) => b.trim()).filter(Boolean),
    costPrice: Math.round(input.costPrice),
    sellingPrice: Math.round(input.sellingPrice),
    locationPrices: {},
    taxRatePct: 0,
    active: true,
    restricted: false,
    weighable: Boolean(input.weighable),
    supplierId: input.supplierId || state.suppliers[0]?.id || "sup_default",
    stockItemId,
    shelfMinQty: input.shelfMinQty ?? 10,
    shelfMaxQty: input.shelfMaxQty ?? 40,
    aisleLocation: input.aisleLocation?.trim() || "Aisle 01",
  };
  const nextInventory = upsertStockItems(state.inventory, [
    {
      id: stockItemId,
      sku: product.sku,
      name: product.name,
      unit: product.weighable ? "kg" : "unit",
      unitCost: product.costPrice,
      reorderLevel: product.shelfMinQty * 2,
      defaultLocationId: floorLoc,
      balances: { [floorLoc]: 0, [stockroomLoc]: 0 },
    },
  ]);
  return {
    ...state,
    products: [...state.products, product],
    inventory: nextInventory,
    audit: appendRetailAudit(
      state,
      actor,
      "catalog.product_add",
      "product",
      product.id,
      `Added product ${product.name} (${product.primaryBarcode}, 1 ${product.purchaseUnit} = ${product.packSize} ${product.sellingUnit})`,
    ),
  };
}

export function addAlternateBarcode(
  state: RetailState,
  input: { productId: string; barcode: string; staffId?: string },
): RetailState {
  const actor = requireRetailPermission(state, "catalog.manage", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const code = input.barcode.trim();
  if (!code) throw new RetailDomainError("INVALID_INPUT", "Barcode cannot be empty.");
  const product = state.products.find((p) => p.id === input.productId);
  if (!product) throw new RetailDomainError("NOT_FOUND", "Product not found.");
  const exists = state.products.some(
    (p) =>
      p.primaryBarcode.toLowerCase() === code.toLowerCase() ||
      p.alternateBarcodes.some((b) => b.toLowerCase() === code.toLowerCase()),
  );
  if (exists) throw new RetailDomainError("DUPLICATE_BARCODE", `Barcode ${code} already exists.`);
  return {
    ...state,
    products: state.products.map((p) =>
      p.id === product.id ? { ...p, alternateBarcodes: [...p.alternateBarcodes, code] } : p,
    ),
    audit: appendRetailAudit(
      state,
      actor,
      "catalog.barcode_add",
      "product",
      product.id,
      `Mapped alternate barcode ${code} to ${product.name}`,
    ),
  };
}

export function proposePriceChange(
  state: RetailState,
  input: {
    productId: string;
    proposedPrice: number;
    proposedCost?: number;
    reason: string;
    effectiveAt?: string;
    staffId?: string;
  },
): { state: RetailState; proposal: PriceChangeProposal } {
  const actor = requireRetailPermission(state, "price.propose", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const product = state.products.find((p) => p.id === input.productId);
  if (!product) throw new RetailDomainError("NOT_FOUND", "Product not found.");
  if (!Number.isFinite(input.proposedPrice) || input.proposedPrice <= 0) {
    throw new RetailDomainError("INVALID_INPUT", "Proposed selling price must be positive.");
  }
  const proposal: PriceChangeProposal = {
    id: makeId("prc"),
    productId: product.id,
    previousPrice: product.sellingPrice,
    proposedPrice: Math.round(input.proposedPrice),
    previousCost: product.costPrice,
    proposedCost: input.proposedCost !== undefined ? Math.round(input.proposedCost) : product.costPrice,
    effectiveAt: input.effectiveAt || nowIso(),
    status: "proposed",
    reason: input.reason.trim() || "Supplier cost / category margin review",
    proposedByStaffId: actor.id,
    decidedByStaffId: null,
    createdAt: nowIso(),
  };
  return {
    proposal,
    state: {
      ...state,
      priceProposals: [proposal, ...state.priceProposals],
      audit: appendRetailAudit(
        state,
        actor,
        "price.propose",
        "price_proposal",
        proposal.id,
        `Proposed price update for ${product.name}: ₦${product.sellingPrice.toLocaleString("en-NG")} → ₦${proposal.proposedPrice.toLocaleString("en-NG")}`,
      ),
    },
  };
}

export function decidePriceChange(
  state: RetailState,
  input: { proposalId: string; decision: "approved" | "rejected"; staffId?: string },
): RetailState {
  const actor = requireRetailPermission(state, "price.approve", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const prop = state.priceProposals.find((p) => p.id === input.proposalId);
  if (!prop || prop.status !== "proposed") {
    throw new RetailDomainError("INVALID_STATE", "Pending price proposal not found.");
  }
  const product = state.products.find((p) => p.id === prop.productId);
  const labelTasks: ShelfLabelTask[] =
    input.decision === "approved" && product
      ? [
          {
            id: makeId("lbl"),
            productId: product.id,
            productName: product.name,
            barcode: product.primaryBarcode,
            priceSnapshot: prop.proposedPrice,
            reason: `Approved price change (₦${prop.previousPrice.toLocaleString("en-NG")} → ₦${prop.proposedPrice.toLocaleString("en-NG")})`,
            status: "queued",
            createdAt: nowIso(),
          },
          ...state.labelTasks,
        ]
      : state.labelTasks;
  return {
    ...state,
    products:
      input.decision === "approved"
        ? state.products.map((p) =>
            p.id === prop.productId
              ? { ...p, sellingPrice: prop.proposedPrice, costPrice: prop.proposedCost }
              : p,
          )
        : state.products,
    priceProposals: state.priceProposals.map((p) =>
      p.id === prop.id ? { ...p, status: input.decision, decidedByStaffId: actor.id } : p,
    ),
    labelTasks,
    audit: appendRetailAudit(
      state,
      actor,
      `price.${input.decision}`,
      "price_proposal",
      prop.id,
      `${input.decision === "approved" ? "Approved" : "Rejected"} price change on ${product?.name ?? prop.productId} (historical sales preserved)`,
    ),
  };
}

export function createPurchaseRequisition(
  state: RetailState,
  input: {
    supplierId: string;
    productId: string;
    purchaseQty: number;
    note?: string;
    staffId?: string;
  },
): { state: RetailState; requisition: PurchaseRequisition } {
  const actor = requireRetailPermission(state, "procurement.requisition", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const product = state.products.find((p) => p.id === input.productId);
  if (!product) throw new RetailDomainError("NOT_FOUND", "Product not found.");
  if (!Number.isFinite(input.purchaseQty) || input.purchaseQty <= 0) {
    throw new RetailDomainError("INVALID_INPUT", "Purchase quantity must be positive.");
  }
  const req: PurchaseRequisition = {
    id: makeId("prq"),
    supplierId: input.supplierId || product.supplierId,
    lines: [
      {
        productId: product.id,
        purchaseQty: Math.round(input.purchaseQty),
        packSize: product.packSize,
        unitPurchaseCost: product.costPrice * product.packSize,
      },
    ],
    status: "submitted",
    requestedByStaffId: actor.id,
    note: input.note?.trim() || "Reorder replenishment",
    createdAt: nowIso(),
  };
  return {
    requisition: req,
    state: {
      ...state,
      requisitions: [req, ...state.requisitions],
      audit: appendRetailAudit(
        state,
        actor,
        "procurement.requisition",
        "purchase_requisition",
        req.id,
        `Created purchase requisition for ${Math.round(input.purchaseQty)} ${product.purchaseUnit} of ${product.name}`,
      ),
    },
  };
}

export function createPurchaseOrder(
  state: RetailState,
  input: {
    supplierId: string;
    lines: { productId: string; orderedPurchaseQty: number; unitPurchaseCost?: number }[];
    destinationLocationId?: string;
    expectedDeliveryDate?: string;
    note?: string;
    requisitionId?: string;
    autoApprove?: boolean;
    staffId?: string;
  },
): { state: RetailState; po: PurchaseOrder } {
  const actor = requireRetailPermission(state, "procurement.po_create", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const supplier = state.suppliers.find((s) => s.id === input.supplierId);
  if (!supplier) throw new RetailDomainError("NOT_FOUND", "Supplier not found.");
  if (input.lines.length === 0) {
    throw new RetailDomainError("INVALID_INPUT", "Add at least one line to the purchase order.");
  }
  const poLines = input.lines.map((l) => {
    const product = state.products.find((p) => p.id === l.productId);
    if (!product) throw new RetailDomainError("NOT_FOUND", `Product ${l.productId} not found.`);
    if (!Number.isFinite(l.orderedPurchaseQty) || l.orderedPurchaseQty <= 0) {
      throw new RetailDomainError("INVALID_INPUT", "PO quantities must be positive.");
    }
    const unitPurchaseCost =
      l.unitPurchaseCost !== undefined ? Math.round(l.unitPurchaseCost) : product.costPrice * product.packSize;
    return {
      productId: product.id,
      stockItemId: product.stockItemId,
      productName: product.name,
      purchaseUnit: product.purchaseUnit,
      packSize: product.packSize,
      orderedPurchaseQty: Math.round(l.orderedPurchaseQty),
      receivedPurchaseQty: 0,
      unitPurchaseCost,
    };
  });
  const totalEstimatedCost = poLines.reduce(
    (s, l) => s + l.orderedPurchaseQty * l.unitPurchaseCost,
    0,
  );
  const poId = makeId("po");
  const poNumber = `PO-${String(state.purchaseOrders.length + 5001)}`;
  const po: PurchaseOrder = {
    id: poId,
    poNumber,
    supplierId: supplier.id,
    supplierName: supplier.name,
    destinationLocationId:
      input.destinationLocationId ??
      state.inventory.locations.find((l) => l.kind === "central_stockroom")?.id ??
      "sloc_mkt_stockroom",
    status: "draft",
    lines: poLines,
    totalEstimatedCost,
    createdByStaffId: actor.id,
    approvedByStaffId: null,
    expectedDeliveryDate: input.expectedDeliveryDate || new Date(Date.now() + supplier.leadTimeDays * 86_400_000).toISOString().slice(0, 10),
    createdAt: nowIso(),
    note: input.note?.trim() || "Standard replenishment PO",
  };
  let next: RetailState = {
    ...state,
    purchaseOrders: [po, ...state.purchaseOrders],
    requisitions: input.requisitionId
      ? state.requisitions.map((r) =>
          r.id === input.requisitionId ? { ...r, status: "converted_to_po" } : r,
        )
      : state.requisitions,
    audit: appendRetailAudit(
      state,
      actor,
      "procurement.po_create",
      "purchase_order",
      po.id,
      `Created ${poNumber} to ${supplier.name} for ₦${totalEstimatedCost.toLocaleString("en-NG")} (not an expense payment)`,
    ),
  };
  if (input.autoApprove) {
    next = approvePurchaseOrder(next, { poId: po.id, staffId: actor.id });
  }
  return {
    state: next,
    po: next.purchaseOrders.find((p) => p.id === po.id) ?? po,
  };
}

export function approvePurchaseOrder(
  state: RetailState,
  input: { poId: string; staffId?: string },
): RetailState {
  const po = state.purchaseOrders.find((p) => p.id === input.poId);
  if (!po || po.status !== "draft") {
    throw new RetailDomainError("INVALID_STATE", "Draft Purchase Order not found.");
  }
  const actor = requireRetailPermission(state, "procurement.po_approve", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
    amount: po.totalEstimatedCost,
  });
  return {
    ...state,
    purchaseOrders: state.purchaseOrders.map((p) =>
      p.id === po.id ? { ...p, status: "approved", approvedByStaffId: actor.id } : p,
    ),
    audit: appendRetailAudit(
      state,
      actor,
      "procurement.po_approve",
      "purchase_order",
      po.id,
      `Approved ${po.poNumber} (₦${po.totalEstimatedCost.toLocaleString("en-NG")}) for supplier delivery`,
    ),
  };
}

/**
 * Three-way match: Purchase Order vs Goods Receipt vs Supplier Invoice.
 * Creates a payable record; never executes cash disbursement automatically.
 */
export function recordSupplierInvoice(
  state: RetailState,
  input: {
    invoiceNumber: string;
    poId: string;
    goodsReceiptId: string;
    invoicedAmount: number;
    notes?: string;
    staffId?: string;
  },
): { state: RetailState; invoice: SupplierInvoice } {
  const actor = requireRetailPermission(state, "finance.invoice_match", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const po = state.purchaseOrders.find((p) => p.id === input.poId);
  const grn = state.goodsReceipts.find((r) => r.id === input.goodsReceiptId);
  if (!po || !grn) {
    throw new RetailDomainError("NOT_FOUND", "Both Purchase Order and Goods Receipt are required for three-way matching.");
  }
  if (!Number.isFinite(input.invoicedAmount) || input.invoicedAmount <= 0) {
    throw new RetailDomainError("INVALID_INPUT", "Invoiced amount must be positive.");
  }
  const amt = Math.round(input.invoicedAmount);
  const matched = amt === grn.totalAcceptedCost;
  const invoice: SupplierInvoice = {
    id: makeId("sinv"),
    invoiceNumber: input.invoiceNumber.trim() || `INV-${Date.now().toString().slice(-5)}`,
    poId: po.id,
    poNumber: po.poNumber,
    goodsReceiptId: grn.id,
    supplierId: po.supplierId,
    supplierName: po.supplierName,
    invoicedAmount: amt,
    poAmount: po.totalEstimatedCost,
    receiptAmount: grn.totalAcceptedCost,
    threeWayStatus: matched ? "matched" : "amount_variance",
    payableStatus: matched ? "unpaid" : "disputed",
    authorizedByStaffId: null,
    notes:
      input.notes?.trim() ||
      (matched
        ? "3-way matched (PO = GRN = Invoice)"
        : `Variance of ₦${(amt - grn.totalAcceptedCost).toLocaleString("en-NG")} vs accepted goods receipt`),
    createdAt: nowIso(),
  };
  return {
    invoice,
    state: {
      ...state,
      supplierInvoices: [invoice, ...state.supplierInvoices],
      audit: appendRetailAudit(
        state,
        actor,
        "finance.invoice_match",
        "supplier_invoice",
        invoice.id,
        `Matched ${invoice.invoiceNumber} against ${po.poNumber} & ${grn.receiptNumber}: ${invoice.threeWayStatus}`,
      ),
    },
  };
}

export function authorizeSupplierPayable(
  state: RetailState,
  input: { invoiceId: string; staffId?: string },
): RetailState {
  const actor = requireRetailPermission(state, "finance.payable_authorize", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const inv = state.supplierInvoices.find((i) => i.id === input.invoiceId);
  if (!inv) throw new RetailDomainError("NOT_FOUND", "Supplier invoice not found.");
  if (inv.threeWayStatus !== "matched") {
    throw new RetailDomainError(
      "VARIANCE_BLOCK",
      "Resolve the 3-way match variance before authorizing supplier payable.",
    );
  }
  return {
    ...state,
    supplierInvoices: state.supplierInvoices.map((i) =>
      i.id === inv.id
        ? { ...i, payableStatus: "authorized_for_payment", authorizedByStaffId: actor.id }
        : i,
    ),
    audit: appendRetailAudit(
      state,
      actor,
      "finance.payable_authorize",
      "supplier_invoice",
      inv.id,
      `Authorized payable for ${inv.invoiceNumber} (₦${inv.invoicedAmount.toLocaleString("en-NG")}) — external supplier disbursement not executed here`,
    ),
  };
}

export function requestRetailApproval(
  state: RetailState,
  input: {
    kind: RetailApprovalKind;
    targetId: string;
    amount: number;
    percent?: number;
    reason: string;
    staffId?: string;
  },
): { state: RetailState; approval: RetailApprovalRequest } {
  const actor = state.staff.find((s) => s.id === (input.staffId ?? state.activeStaffId)) ?? state.staff[0];
  if (!actor) throw new RetailDomainError("NO_STAFF", "Staff profile missing.");
  const approval: RetailApprovalRequest = {
    id: makeId("rapr"),
    kind: input.kind,
    status: "pending",
    requestedByStaffId: actor.id,
    targetId: input.targetId,
    amount: Math.round(input.amount),
    ...(input.percent !== undefined ? { percent: input.percent } : {}),
    reason: input.reason.trim() || "Supervisor exception review",
    decidedByStaffId: null,
    decisionNote: null,
    createdAt: nowIso(),
    decidedAt: null,
  };
  return {
    approval,
    state: {
      ...state,
      approvals: [approval, ...state.approvals],
      audit: appendRetailAudit(
        state,
        actor,
        "approval.request",
        "approval",
        approval.id,
        `Requested ${input.kind} approval (${input.percent ? `${input.percent}%` : `₦${approval.amount.toLocaleString("en-NG")}`}): ${approval.reason}`,
      ),
    },
  };
}

export function decideRetailApproval(
  state: RetailState,
  input: { approvalId: string; decision: "approved" | "rejected"; note?: string; staffId?: string },
): RetailState {
  const apr = state.approvals.find((a) => a.id === input.approvalId);
  if (!apr || apr.status !== "pending") {
    throw new RetailDomainError("INVALID_STATE", "Pending approval not found.");
  }
  const actor = requireRetailPermission(state, "approval.decide", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  if (state.meta.merchant && apr.requestedByStaffId === actor.id) throw new RetailDomainError("SEPARATE_APPROVER", "Another authorized person must review your request.");
  if (input.decision === "approved") {
    if (apr.kind === "discount" && apr.percent !== undefined) {
      requireRetailPermission(state, "discount.apply", { staffId: actor.id, percent: apr.percent });
    }
    if (apr.kind === "return") {
      requireRetailPermission(state, "return.approve", { staffId: actor.id, amount: apr.amount });
    }
  }
  return {
    ...state,
    approvals: state.approvals.map((a) =>
      a.id === apr.id
        ? {
            ...a,
            status: input.decision,
            decidedByStaffId: actor.id,
            decisionNote: input.note?.trim() || input.decision,
            decidedAt: nowIso(),
          }
        : a,
    ),
    audit: appendRetailAudit(
      state,
      actor,
      `approval.${input.decision}`,
      "approval",
      apr.id,
      `${input.decision === "approved" ? "Approved" : "Rejected"} ${apr.kind} request (${apr.reason})`,
    ),
  };
}

export function assignRetailStaff(
  state: RetailState,
  input: {
    staffMemberId?: string;
    name: string;
    role: RetailRole;
    assignedRegisterIds?: string[];
    staffId?: string;
  },
): RetailState {
  const actor = requireRetailPermission(state, "staff.assign", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const name = input.name.trim();
  if (!name) throw new RetailDomainError("INVALID_INPUT", "Staff name is required.");
  const def = RETAIL_ROLES[input.role];
  const id = input.staffMemberId ?? makeId("rstf");
  const exists = state.staff.some((s) => s.id === id);
  const record = {
    id,
    name,
    role: input.role,
    operationIds: [state.meta.operationId],
    assignedRegisterIds: input.assignedRegisterIds ?? state.registers.map((r) => r.id),
    maxDiscountPct: def.defaultMaxDiscountPct,
    maxRefundAmount: def.defaultMaxRefundAmount,
    maxVoidAmount: def.defaultMaxVoidAmount,
    maxPoApprovalAmount: def.defaultMaxPoApprovalAmount,
    active: true,
  };
  return {
    ...state,
    staff: exists ? state.staff.map((s) => (s.id === id ? record : s)) : [...state.staff, record],
    audit: appendRetailAudit(
      state,
      actor,
      "staff.assign",
      "staff",
      id,
      `${exists ? "Updated" : "Assigned"} ${name} as ${def.label}`,
    ),
  };
}

export function recordRetailFinanceAdjustment(
  state: RetailState,
  input: {
    category: RetailFinanceAdjustment["category"];
    amount: number;
    referenceId?: string;
    reason: string;
    staffId?: string;
  },
): RetailState {
  const actor = requireRetailPermission(state, "finance.adjust", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  if (!input.reason.trim()) throw new RetailDomainError("INVALID_INPUT", "Adjustment reason is required.");
  if (!Number.isFinite(input.amount) || input.amount === 0) {
    throw new RetailDomainError("INVALID_INPUT", "Adjustment amount cannot be zero.");
  }
  const adj: RetailFinanceAdjustment = {
    id: makeId("radj"),
    category: input.category,
    amount: Math.round(input.amount),
    referenceId: input.referenceId?.trim() || "MANUAL",
    reason: input.reason.trim(),
    byStaffId: actor.id,
    createdAt: nowIso(),
  };
  return {
    ...state,
    financeAdjustments: [adj, ...state.financeAdjustments],
    audit: appendRetailAudit(
      state,
      actor,
      "finance.adjust",
      "finance_adjustment",
      adj.id,
      `Posted ${adj.category} adjustment of ₦${adj.amount.toLocaleString("en-NG")}: ${adj.reason}`,
    ),
  };
}

export function closeRetailPeriod(
  state: RetailState,
  input: { periodLabel: string; notes?: string; staffId?: string },
): RetailState {
  const actor = requireRetailPermission(state, "finance.period_close", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const summary = computeRetailFinanceSummary(state);
  const close: RetailPeriodClose = {
    id: makeId("rcls"),
    periodLabel: input.periodLabel.trim() || new Date().toISOString().slice(0, 10),
    grossSales: summary.grossSales,
    netSales: summary.netSales,
    cashCollections: summary.cashCollections,
    simulatedElectronicCollections: summary.simulatedElectronicCollections,
    refundsTotal: summary.refundsTotal,
    cogsTotal: summary.cogsTotal,
    wasteCostTotal: summary.wasteCostTotal,
    inventoryValuation: summary.inventoryValuation,
    cashVarianceTotal: summary.registerCashVarianceTotal,
    closedByStaffId: actor.id,
    notes: input.notes?.trim() || "Retail operational period reconciled and closed",
    createdAt: nowIso(),
  };
  return {
    ...state,
    periodCloses: [close, ...state.periodCloses],
    audit: appendRetailAudit(
      state,
      actor,
      "finance.period_close",
      "period_close",
      close.id,
      `Closed retail period ${close.periodLabel}: net sales ₦${close.netSales.toLocaleString("en-NG")}, stock value ₦${close.inventoryValuation.toLocaleString("en-NG")}`,
    ),
  };
}