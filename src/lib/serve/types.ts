import type { Currency } from "@/lib/money";

export type ServeRole =
  | "waiter"
  | "bartender"
  | "chef"
  | "cashier"
  | "floor_manager"
  | "inventory_manager"
  | "general_manager"
  | "accountant";

export type ServeWorkspaceSlug =
  | "setup"
  | "floor"
  | "bar"
  | "kitchen"
  | "cashier"
  | "floor-manager"
  | "inventory"
  | "manager"
  | "finance";

export type ServeAction =
  | "setup.manage"
  | "session.open"
  | "session.transfer"
  | "session.close"
  | "order.create"
  | "order.cancel_pre_prep"
  | "order.cancel_post_prep"
  | "ticket.progress"
  | "ticket.handover"
  | "bar.direct_sale"
  | "menu.availability"
  | "menu.price_edit"
  | "recipe.edit"
  | "shift.open_close"
  | "bill.manage"
  | "bill.settle"
  | "bill.refund"
  | "discount.apply"
  | "approval.decide"
  | "tab.merge"
  | "stock.receive"
  | "stock.transfer"
  | "stock.waste"
  | "stock.count"
  | "stock.procure_request"
  | "stock.approve_purchase"
  | "stock.authorize_payment"
  | "staff.assign"
  | "complaint.manage"
  | "finance.reconcile"
  | "finance.adjust"
  | "finance.day_close";

export type ServiceMode = "table" | "counter" | "open_tab" | "vip" | "takeaway";
export type StationKind = "kitchen" | "bar" | "grill" | "pastry" | "pass";
export type ZoneKind = "dining" | "bar" | "vip" | "lounge" | "outdoor" | "counter";
export type MenuCategory = "food" | "drink" | "bottle" | "spirit_pour" | "cocktail" | "dessert";
export type PaymentMethod = "cash" | "card_simulated" | "transfer_simulated";
export type ScenarioId = "eni-stores" | "single-restaurant" | "club-uranium";

export interface ServeContextMeta {
  operationId: string;
  operationName: string;
  businessId: string;
  businessName: string;
  locationId: string;
  locationName: string;
  currency: Currency;
  merchant?: boolean;
}

export interface ServeZone {
  id: string;
  name: string;
  kind: ZoneKind;
  operationId: string;
  active: boolean;
}

export interface ServeTable {
  id: string;
  name: string;
  zoneId: string;
  seats: number;
  status: "available" | "occupied" | "reserved" | "cleaning";
  activeSessionId: string | null;
}

export interface ServeStation {
  id: string;
  name: string;
  kind: StationKind;
  operationId: string;
  operationName: string;
  active?: boolean;
}

export interface ServeRegister {
  paymentMethods?: PaymentMethod[];
  cashHandling?: string;
  id: string;
  name: string;
  stationId: string | null;
  activeShiftId: string | null;
}

export interface ServeStaffMember {
  accountOwner?: boolean;
  id: string;
  name: string;
  role: ServeRole;
  operationIds: string[];
  stationIds: string[];
  zoneIds: string[];
  maxDiscountPct: number;
  maxVoidAmount: number;
  maxRefundAmount: number;
  active: boolean;
}

export interface RecipeIngredient {
  stockItemId: string;
  quantity: number;
}

export interface ServeMenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  price: number;
  stationId: string;
  sellingOperationId: string;
  sellingOperationName: string;
  fulfillingOperationName: string;
  available: boolean;
  stockItemId: string | null;
  portionMl: number | null;
  recipe: RecipeIngredient[];
  costEstimate: number;
  modifiers: string[];
  description?: string;
}

export interface TableTransferRecord {
  at: string;
  fromTableId: string | null;
  toTableId: string | null;
  fromZoneId: string | null;
  toZoneId: string | null;
  byStaffId: string;
  note: string;
}

export interface GuestSession {
  id: string;
  guestName: string;
  partySize: number;
  tableId: string | null;
  zoneId: string | null;
  serviceMode: ServiceMode;
  waiterId: string;
  status: "open" | "checkout_requested" | "closed";
  startedAt: string;
  closedAt: string | null;
  linkedSessionIds: string[];
  transferHistory: TableTransferRecord[];
}

export interface GuestTab {
  id: string;
  sessionId: string;
  label: string;
  ownerGuestName: string;
  status: "open" | "merged" | "settled" | "closed";
  mergedIntoTabId: string | null;
  transferredFromSessionId: string | null;
  createdAt: string;
  closedAt: string | null;
}

export type OrderItemStatus =
  | "queued"
  | "preparing"
  | "ready"
  | "served"
  | "unavailable"
  | "cancelled";

export interface ServeOrder {
  id: string;
  idempotencyKey: string;
  tabId: string;
  sessionId: string;
  createdByStaffId: string;
  sellingOperationId: string;
  sellingOperationName: string;
  status: "submitted" | "in_progress" | "partially_ready" | "ready" | "served" | "cancelled";
  createdAt: string;
  notes: string;
}

export interface ServeOrderItem {
  id: string;
  orderId: string;
  tabId: string;
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  modifiers: string[];
  description?: string;
  notes: string;
  stationId: string;
  stationName: string;
  sellingOperationName: string;
  fulfillingOperationName: string;
  status: OrderItemStatus;
  stockDeducted: boolean;
  cancelReason?: string;
  approvalId?: string;
}

export type TicketStatus = "new" | "accepted" | "preparing" | "ready" | "handed_over" | "cancelled";

export interface FulfillmentTicket {
  id: string;
  orderId: string;
  orderItemIds: string[];
  stationId: string;
  stationName: string;
  stationKind: StationKind;
  sellingOperationName: string;
  fulfillingOperationName: string;
  tableLabel: string;
  tabLabel: string;
  guestName: string;
  status: TicketStatus;
  createdAt: string;
  acceptedAt: string | null;
  readyAt: string | null;
  handedOverAt: string | null;
  handedOverToStaffId: string | null;
}

export interface BillAllocation {
  id: string;
  billId: string;
  payerName: string;
  guestKey: string;
  amountDue: number;
  amountPaid: number;
  itemIds: string[];
  status: "unpaid" | "partially_paid" | "paid";
}

export interface ServeBill {
  id: string;
  tabIds: string[];
  label: string;
  subtotal: number;
  discountAmount: number;
  discountReason: string | null;
  discountApprovalId: string | null;
  totalDue: number;
  paidAmount: number;
  status: "open" | "partially_paid" | "settled" | "refunded" | "voided";
  splitMode: "none" | "equal" | "by_item" | "custom";
  createdAt: string;
  closedAt: string | null;
}

export interface ServePayment {
  id: string;
  idempotencyKey: string;
  billId: string;
  allocationId: string;
  registerShiftId: string | null;
  payerName: string;
  method: PaymentMethod;
  amount: number;
  status: "recorded_cash" | "simulated_verified" | "refunded";
  isSimulated: boolean;
  recordedByStaffId: string;
  createdAt: string;
  reference: string;
}

export interface ServeRefund {
  id: string;
  idempotencyKey: string;
  paymentId: string;
  billId: string;
  amount: number;
  reason: string;
  approvalId: string | null;
  recordedByStaffId: string;
  createdAt: string;
}

export interface RegisterShift {
  id: string;
  registerId: string;
  registerName: string;
  staffId: string;
  staffName: string;
  status: "open" | "closed";
  openedAt: string;
  closedAt: string | null;
  openingFloat: number;
  expectedCash: number;
  countedCash: number | null;
  cashVariance: number | null;
  simulatedElectronicTotal: number;
  notes: string;
}

export interface StockLocation {
  id: string;
  name: string;
  kind: "central_stockroom" | "bar_store" | "kitchen_store" | "vip_store";
  ownerEntity: string;
  operationId: string | null;
}

export interface StockItem {
  id: string;
  sku: string;
  name: string;
  unit: "ml" | "unit" | "g" | "portion";
  bottleSizeMl?: number;
  unitCost: number;
  reorderLevel: number;
  defaultLocationId: string;
  balances: Record<string, number>;
}

export interface StockMovement {
  id: string;
  idempotencyKey: string;
  kind:
    | "receipt"
    | "sale_consumption"
    | "transfer_out"
    | "transfer_in"
    | "waste"
    | "count_adjustment";
  stockItemId: string;
  stockLocationId: string;
  counterpartyLocationId: string | null;
  quantityDelta: number;
  unitCost: number;
  totalCost: number;
  referenceType: "order_item" | "transfer" | "receipt" | "waste" | "count";
  referenceId: string;
  reason: string;
  byStaffId: string;
  approvalId: string | null;
  createdAt: string;
}

export interface StockTransfer {
  id: string;
  stockOwner: string;
  sourceLocationId: string;
  destinationLocationId: string;
  items: { stockItemId: string; quantity: number }[];
  status: "requested" | "approved" | "dispatched" | "received" | "rejected";
  requestedByStaffId: string;
  approvedByStaffId: string | null;
  createdAt: string;
  dispatchedAt: string | null;
  receivedAt: string | null;
  note: string;
}

export interface StockReceiptRecord {
  id: string;
  supplierReference: string;
  stockLocationId: string;
  stockItemId: string;
  expectedQty: number;
  deliveredQty: number;
  acceptedQty: number;
  rejectedQty: number;
  batchCode: string;
  unitCost: number;
  invoicePaid: false;
  receivedByStaffId: string;
  createdAt: string;
}

export interface ProcurementRequest {
  id: string;
  stockLocationId: string;
  supplierName: string;
  items: { stockItemId: string; quantity: number; estimatedCost: number }[];
  status: "requested" | "approved_for_purchase" | "payment_authorized" | "received" | "rejected";
  requestedByStaffId: string;
  approvedByStaffId: string | null;
  paymentAuthorizedByStaffId: string | null;
  createdAt: string;
  note: string;
}

export type ApprovalKind =
  | "discount"
  | "post_prep_cancel"
  | "refund"
  | "tab_merge"
  | "tab_transfer"
  | "waste";

export interface ApprovalRequest {
  id: string;
  kind: ApprovalKind;
  status: "pending" | "approved" | "rejected";
  requestedByStaffId: string;
  targetId: string;
  amount: number;
  percent?: number;
  reason: string;
  payload: Record<string, string | number | boolean | null>;
  decidedByStaffId: string | null;
  decisionNote: string | null;
  createdAt: string;
  decidedAt: string | null;
}

export interface GuestComplaint {
  id: string;
  sessionId: string | null;
  guestName: string;
  category: "charge_dispute" | "service_delay" | "quality" | "other";
  summary: string;
  status: "open" | "investigating" | "resolved";
  resolutionNote: string;
  createdByStaffId: string;
  resolvedByStaffId: string | null;
  createdAt: string;
}

export interface ShiftHandover {
  id: string;
  fromStaffId: string;
  toStaffId: string;
  zoneId: string | null;
  openSessionIds: string[];
  notes: string;
  createdAt: string;
}

export interface FinanceAdjustment {
  id: string;
  reason: string;
  amount: number;
  accountCategory: "sales_correction" | "cogs_adjustment" | "variance_writeoff" | "dispute_credit";
  referenceId: string;
  byStaffId: string;
  createdAt: string;
}

export interface FinanceDayClose {
  id: string;
  businessDate: string;
  closedByStaffId: string;
  recognizedSalesTotal: number;
  cashCollections: number;
  simulatedElectronicCollections: number;
  refundsTotal: number;
  cogsTotal: number;
  wasteCostTotal: number;
  cashVarianceTotal: number;
  notes: string;
  createdAt: string;
}

export interface AuditEvent {
  id: string;
  at: string;
  actorStaffId: string;
  actorName: string;
  actorRole: ServeRole;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  details?: Record<string, string | number | boolean | null>;
}

export interface ServePolicy {
  maxManagerDiscountPct: number;
  maxGmDiscountPct: number;
  maxManagerRefundAmount: number;
  maxGmRefundAmount: number;
  deductInventoryOn: "served";
}

export interface ServeState {
  serviceConfiguration?: { modes: ServiceMode[]; settlement: "per_order" | "running_tab"; allowSplit: boolean };
  version: 1;
  meta: ServeContextMeta;
  scenarioTag: ScenarioId | null;
  activeStaffId: string;
  policy: ServePolicy;
  zones: ServeZone[];
  tables: ServeTable[];
  stations: ServeStation[];
  registers: ServeRegister[];
  staff: ServeStaffMember[];
  menu: ServeMenuItem[];
  sessions: GuestSession[];
  tabs: GuestTab[];
  orders: ServeOrder[];
  orderItems: ServeOrderItem[];
  tickets: FulfillmentTicket[];
  bills: ServeBill[];
  allocations: BillAllocation[];
  payments: ServePayment[];
  refunds: ServeRefund[];
  shifts: RegisterShift[];
  stockLocations: StockLocation[];
  stockItems: StockItem[];
  stockMovements: StockMovement[];
  stockTransfers: StockTransfer[];
  stockReceipts: StockReceiptRecord[];
  procurements: ProcurementRequest[];
  approvals: ApprovalRequest[];
  complaints: GuestComplaint[];
  handovers: ShiftHandover[];
  financeAdjustments: FinanceAdjustment[];
  dayCloses: FinanceDayClose[];
  audit: AuditEvent[];
}

export class ServeDomainError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "ServeDomainError";
    this.code = code;
  }
}