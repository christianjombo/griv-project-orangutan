import type { Currency } from "@/lib/money";
import type { SharedInventoryState } from "@/lib/shared-inventory";

export type RetailRole =
  | "cashier"
  | "sales_associate"
  | "replenishment_officer"
  | "receiving_clerk"
  | "supervisor"
  | "store_manager"
  | "procurement_manager"
  | "finance_officer";

export type RetailWorkspaceSlug =
  | "setup"
  | "cashier"
  | "sales-floor"
  | "replenishment"
  | "receiving"
  | "supervisor"
  | "manager"
  | "procurement"
  | "finance";

export type RetailAction =
  | "setup.manage"
  | "register.shift_open_close"
  | "register.paid_out"
  | "basket.manage"
  | "sale.complete"
  | "sale.void"
  | "discount.apply"
  | "return.create"
  | "return.approve"
  | "price.override"
  | "price.propose"
  | "price.approve"
  | "catalog.manage"
  | "floor.assist"
  | "issue.report"
  | "issue.resolve"
  | "replenish.move"
  | "stock.waste"
  | "stock.count"
  | "receiving.accept"
  | "receiving.putaway"
  | "procurement.requisition"
  | "procurement.po_create"
  | "procurement.po_approve"
  | "transfer.interop_request"
  | "transfer.interop_approve"
  | "transfer.interop_dispatch"
  | "transfer.interop_receive"
  | "shift.variance_review"
  | "staff.assign"
  | "approval.decide"
  | "finance.invoice_match"
  | "finance.payable_authorize"
  | "finance.adjust"
  | "finance.period_close";

export type RetailPaymentMethod = "cash" | "card_simulated" | "transfer_simulated" | "pos_simulated";
export type RetailScenarioId = "eni-supermarket" | "small-shop" | "multi-branch";

export interface RetailContextMeta {
  operationId: string;
  operationName: string;
  businessId: string;
  businessName: string;
  locationId: string;
  locationName: string;
  currency: Currency;
  merchant?: boolean;
}

export interface RetailStaffMember {
  accountOwner?: boolean;
  id: string;
  name: string;
  role: RetailRole;
  operationIds: string[];
  assignedRegisterIds: string[];
  maxDiscountPct: number;
  maxRefundAmount: number;
  maxVoidAmount: number;
  maxPoApprovalAmount: number;
  active: boolean;
}

export interface RetailPolicy {
  maxCashierDiscountPct: number;
  maxSupervisorDiscountPct: number;
  maxManagerDiscountPct: number;
  maxCashierReturnAmount: number;
  maxSupervisorReturnAmount: number;
  maxManagerReturnAmount: number;
  cashVarianceTolerance: number;
}

export interface RetailProduct {
  id: string;
  sku: string;
  name: string;
  variantName: string;
  category: string;
  brand: string;
  description: string;
  baseUnit: "unit" | "kg" | "pack";
  sellingUnit: string;
  purchaseUnit: string;
  packSize: number;
  primaryBarcode: string;
  alternateBarcodes: string[];
  costPrice: number;
  sellingPrice: number;
  locationPrices: Record<string, number>;
  taxRatePct: number;
  active: boolean;
  restricted: boolean;
  weighable: boolean;
  supplierId: string;
  stockItemId: string;
  shelfMinQty: number;
  shelfMaxQty: number;
  aisleLocation: string;
}

export interface RetailPromotion {
  id: string;
  name: string;
  productIds: string[];
  discountType: "percent" | "fixed";
  value: number;
  minQty: number;
  startsAt: string;
  endsAt: string;
  active: boolean;
}

export interface PriceChangeProposal {
  id: string;
  productId: string;
  previousPrice: number;
  proposedPrice: number;
  previousCost: number;
  proposedCost: number;
  effectiveAt: string;
  status: "proposed" | "approved" | "rejected";
  reason: string;
  proposedByStaffId: string;
  decidedByStaffId: string | null;
  createdAt: string;
}

export interface RetailRegister {
  paymentMethods?: RetailPaymentMethod[];
  cashHandling?: string;
  id: string;
  name: string;
  locationId: string;
  locationName: string;
  activeShiftId: string | null;
}

export interface CashPaidOut {
  id: string;
  shiftId: string;
  amount: number;
  reason: string;
  authorizedByStaffId: string;
  createdAt: string;
}

export interface RetailRegisterShift {
  id: string;
  registerId: string;
  registerName: string;
  locationId: string;
  cashierStaffId: string;
  cashierName: string;
  status: "open" | "closed" | "variance_review" | "reconciled";
  openedAt: string;
  closedAt: string | null;
  openingFloat: number;
  cashSalesTotal: number;
  cashRefundsTotal: number;
  cashPaidOutsTotal: number;
  electronicSalesTotal: number;
  expectedCash: number;
  countedCash: number | null;
  cashVariance: number | null;
  varianceReviewedByStaffId: string | null;
  varianceReviewOutcome: string | null;
  notes: string;
}

export interface BasketLine {
  lineId: string;
  productId: string;
  sku: string;
  name: string;
  barcodeScanned: string;
  quantity: number;
  unitLabel: string;
  originalUnitPrice: number;
  effectiveUnitPrice: number;
  lineDiscount: number;
  taxRatePct: number;
  lineTotal: number;
}

export interface SuspendedBasket {
  id: string;
  label: string;
  customerName: string;
  source: "cashier_suspended" | "sales_associate_assisted";
  createdByStaffId: string;
  lines: BasketLine[];
  discountPct: number;
  discountReason: string;
  promotionId: string | null;
  createdAt: string;
  resumedAt: string | null;
  status: "held" | "resumed" | "discarded";
}

export interface TenderAllocation {
  id: string;
  method: RetailPaymentMethod;
  amount: number;
  isSimulated: boolean;
  status: "recorded_cash" | "simulated_verified";
  reference: string;
}

export interface SaleLine {
  id: string;
  productId: string;
  stockItemId: string;
  sku: string;
  name: string;
  quantity: number;
  returnedQty: number;
  unitLabel: string;
  originalUnitPrice: number;
  effectiveUnitPrice: number;
  costPriceAtSale: number;
  lineDiscount: number;
  taxAmount: number;
  lineTotal: number;
}

export interface RetailSale {
  id: string;
  clientRequestId: string;
  receiptNumber: string;
  registerId: string;
  shiftId: string;
  locationId: string;
  cashierStaffId: string;
  assistedByStaffId: string | null;
  customerName: string;
  lines: SaleLine[];
  subtotal: number;
  discountTotal: number;
  discountReason: string | null;
  discountApprovalId: string | null;
  promotionId: string | null;
  taxTotal: number;
  totalDue: number;
  tenders: TenderAllocation[];
  cashTendered: number;
  changeDue: number;
  status: "completed" | "partially_returned" | "returned" | "voided";
  createdAt: string;
}

export interface RetailReturn {
  id: string;
  idempotencyKey: string;
  originalSaleId: string;
  originalReceiptNumber: string;
  disposition: "sellable" | "damaged" | "exchange";
  productId: string;
  productName: string;
  quantity: number;
  originalUnitPrice: number;
  refundAmount: number;
  refundMethod: RetailPaymentMethod | "exchange_credit";
  exchangeProductId: string | null;
  exchangeProductName: string | null;
  exchangeUnitPrice: number | null;
  exchangeQuantity: number | null;
  netDifferenceDue: number;
  additionalPaymentMethod: RetailPaymentMethod | null;
  reason: string;
  approvalId: string | null;
  processedByStaffId: string;
  createdAt: string;
}

export interface FloorIssue {
  id: string;
  kind: "out_of_stock" | "price_discrepancy" | "shelf_discrepancy";
  productId: string;
  productName: string;
  shelfPriceFound?: number;
  systemPrice?: number;
  countedShelfQty?: number;
  expectedShelfQty?: number;
  note: string;
  status: "open" | "resolved";
  reportedByStaffId: string;
  resolvedByStaffId: string | null;
  resolutionNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface ShelfLabelTask {
  id: string;
  productId: string;
  productName: string;
  barcode: string;
  priceSnapshot: number;
  reason: string;
  status: "queued" | "printed";
  createdAt: string;
}

export interface RetailSupplier {
  id: string;
  name: string;
  contact: string;
  leadTimeDays: number;
  paymentTerms: string;
  onTimeRatePct: number;
  qualityRatePct: number;
}

export interface PurchaseRequisition {
  id: string;
  supplierId: string;
  lines: { productId: string; purchaseQty: number; packSize: number; unitPurchaseCost: number }[];
  status: "draft" | "submitted" | "converted_to_po" | "rejected";
  requestedByStaffId: string;
  note: string;
  createdAt: string;
}

export interface PurchaseOrderLine {
  productId: string;
  stockItemId: string;
  productName: string;
  purchaseUnit: string;
  packSize: number;
  orderedPurchaseQty: number;
  receivedPurchaseQty: number;
  unitPurchaseCost: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  destinationLocationId: string;
  status: "draft" | "approved" | "partially_received" | "received" | "cancelled";
  lines: PurchaseOrderLine[];
  totalEstimatedCost: number;
  createdByStaffId: string;
  approvedByStaffId: string | null;
  expectedDeliveryDate: string;
  createdAt: string;
  note: string;
}

export interface GoodsReceiptLine {
  productId: string;
  stockItemId: string;
  productName: string;
  packSize: number;
  expectedPurchaseQty: number;
  deliveredPurchaseQty: number;
  acceptedPurchaseQty: number;
  rejectedPurchaseQty: number;
  damagedPurchaseQty: number;
  acceptedBaseQty: number;
  unitPurchaseCost: number;
  batchCode: string;
  expiryDate: string | null;
  putAwayQty: number;
  discrepancyNote: string;
}

export interface GoodsReceipt {
  id: string;
  idempotencyKey: string;
  receiptNumber: string;
  poId: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  receivingLocationId: string;
  lines: GoodsReceiptLine[];
  totalAcceptedCost: number;
  invoicePaid: false;
  receivedByStaffId: string;
  createdAt: string;
}

export interface SupplierInvoice {
  id: string;
  invoiceNumber: string;
  poId: string;
  poNumber: string;
  goodsReceiptId: string;
  supplierId: string;
  supplierName: string;
  invoicedAmount: number;
  poAmount: number;
  receiptAmount: number;
  threeWayStatus: "matched" | "amount_variance" | "pending_receipt";
  payableStatus: "unpaid" | "authorized_for_payment" | "disputed";
  authorizedByStaffId: string | null;
  notes: string;
  createdAt: string;
}

export type RetailApprovalKind = "discount" | "return" | "void" | "price_change" | "purchase_order";

export interface RetailApprovalRequest {
  id: string;
  kind: RetailApprovalKind;
  status: "pending" | "approved" | "rejected";
  requestedByStaffId: string;
  targetId: string;
  amount: number;
  percent?: number;
  reason: string;
  decidedByStaffId: string | null;
  decisionNote: string | null;
  createdAt: string;
  decidedAt: string | null;
}

export interface RetailFinanceAdjustment {
  id: string;
  category: "sales_correction" | "cash_variance_resolution" | "shrinkage_writeoff" | "supplier_recovery";
  amount: number;
  referenceId: string;
  reason: string;
  byStaffId: string;
  createdAt: string;
}

export interface RetailPeriodClose {
  id: string;
  periodLabel: string;
  grossSales: number;
  netSales: number;
  cashCollections: number;
  simulatedElectronicCollections: number;
  refundsTotal: number;
  cogsTotal: number;
  wasteCostTotal: number;
  inventoryValuation: number;
  cashVarianceTotal: number;
  closedByStaffId: string;
  notes: string;
  createdAt: string;
}

export interface RetailAuditEvent {
  id: string;
  at: string;
  actorStaffId: string;
  actorName: string;
  actorRole: RetailRole;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
}

export interface RetailHardwareStatus {
  barcodeKeyboardWedge: "active";
  cameraBarcodeScanner: "not_connected";
  receiptPrinter: "not_connected";
  cashDrawer: "not_connected";
  weighingScale: "not_connected";
  paymentTerminal: "simulated";
}

export interface RetailState {
  version: 1;
  meta: RetailContextMeta;
  scenarioTag: RetailScenarioId | null;
  activeStaffId: string;
  policy: RetailPolicy;
  hardware: RetailHardwareStatus;
  staff: RetailStaffMember[];
  registers: RetailRegister[];
  shifts: RetailRegisterShift[];
  paidOuts: CashPaidOut[];
  suppliers: RetailSupplier[];
  products: RetailProduct[];
  promotions: RetailPromotion[];
  priceProposals: PriceChangeProposal[];
  suspendedBaskets: SuspendedBasket[];
  sales: RetailSale[];
  returns: RetailReturn[];
  issues: FloorIssue[];
  labelTasks: ShelfLabelTask[];
  requisitions: PurchaseRequisition[];
  purchaseOrders: PurchaseOrder[];
  goodsReceipts: GoodsReceipt[];
  supplierInvoices: SupplierInvoice[];
  approvals: RetailApprovalRequest[];
  financeAdjustments: RetailFinanceAdjustment[];
  periodCloses: RetailPeriodClose[];
  inventory: SharedInventoryState;
  audit: RetailAuditEvent[];
}

export class RetailDomainError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "RetailDomainError";
    this.code = code;
  }
}