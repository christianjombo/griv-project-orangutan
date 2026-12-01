export type SharedStockLocationKind =
  | "central_stockroom"
  | "receiving_area"
  | "sales_floor"
  | "shelf"
  | "backroom"
  | "damaged_quarantine"
  | "transit"
  | "bar_store"
  | "kitchen_store"
  | "vip_store";

export type SharedStockUnit = "unit" | "ml" | "g" | "kg" | "portion" | "pack";

export type SharedMovementKind =
  | "receipt"
  | "sale_consumption"
  | "return_restock"
  | "return_damaged"
  | "transfer_out"
  | "transfer_in"
  | "replenishment_out"
  | "replenishment_in"
  | "waste"
  | "count_adjustment";

export type SharedMovementReferenceType =
  | "order_item"
  | "retail_sale"
  | "retail_return"
  | "transfer"
  | "replenishment"
  | "receipt"
  | "waste"
  | "count";

export interface SharedStockLocation {
  id: string;
  name: string;
  kind: SharedStockLocationKind;
  ownerEntity: string;
  operationId: string | null;
  product: "retail" | "serve" | "shared";
}

export interface SharedStockItem {
  id: string;
  sku: string;
  name: string;
  unit: SharedStockUnit;
  bottleSizeMl?: number;
  unitCost: number;
  reorderLevel: number;
  defaultLocationId: string;
  balances: Record<string, number>;
  reserved?: Record<string, number>;
}

export interface SharedStockMovement {
  id: string;
  idempotencyKey: string;
  kind: SharedMovementKind;
  stockItemId: string;
  stockLocationId: string;
  counterpartyLocationId: string | null;
  quantityDelta: number;
  unitCost: number;
  totalCost: number;
  sourceProduct: "retail" | "serve" | "shared";
  operationId: string | null;
  referenceType: SharedMovementReferenceType;
  referenceId: string;
  reason: string;
  byStaffId: string;
  approvalId: string | null;
  createdAt: string;
}

export interface InterOperationRequisition {
  id: string;
  sourceLocationId: string;
  destinationLocationId: string;
  sourceOperationId: string | null;
  destinationOperationId: string | null;
  sourceOwnerEntity: string;
  destinationOwnerEntity: string;
  isCrossLegalEntity: boolean;
  commercialPolicy: "internal_transfer" | "intercompany_billing_required";
  items: { stockItemId: string; quantity: number }[];
  status: "requested" | "approved" | "dispatched" | "received" | "rejected";
  requestedByStaffId: string;
  approvedByStaffId: string | null;
  dispatchedByStaffId: string | null;
  receivedByStaffId: string | null;
  createdAt: string;
  dispatchedAt: string | null;
  receivedAt: string | null;
  note: string;
}

export interface SharedInventoryState {
  version: 1;
  locationId: string;
  locations: SharedStockLocation[];
  items: SharedStockItem[];
  movements: SharedStockMovement[];
  requisitions: InterOperationRequisition[];
}

export class SharedInventoryError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "SharedInventoryError";
    this.code = code;
  }
}