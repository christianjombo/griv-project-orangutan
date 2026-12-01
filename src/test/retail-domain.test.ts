import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { routeTree } from "@/routeTree.gen";
import {
  addAlternateBarcode,
  addRetailProduct,
  advanceCrossOperationTransfer,
  approvePurchaseOrder,
  authorizeSupplierPayable,
  buildRetailScenarioState,
  closeRetailPeriod,
  closeRetailShift,
  completeRetailSale,
  computeRetailFinanceSummary,
  createPurchaseOrder,
  decidePriceChange,
  openRetailShift,
  processRetailReturn,
  proposePriceChange,
  putAwayGoodsReceipt,
  receivePurchaseOrder,
  recordCashPaidOut,
  recordRetailWaste,
  recordSupplierInvoice,
  replenishShelf,
  requestCrossOperationStockTransfer,
  resolveProductByBarcode,
  RETAIL_SIMULATOR_META,
  RetailDomainError,
  reviewShiftVariance,
  suspendOrAssistBasket,
  voidRetailSale,
  type RetailContextMeta,
} from "@/lib/retail";
import { applyIdempotentMovement } from "@/lib/shared-inventory";

const ENI_RETAIL_META: RetailContextMeta = {
  operationId: "op_eni_supermarket",
  operationName: "Eni Supermarket",
  businessId: "biz_eni",
  businessName: "Eni Stores",
  locationId: "loc_uyo",
  locationName: "Uyo Flagship",
  currency: "NGN",
};

describe("Griv Retail — Catalog, Barcodes & Price Integrity", () => {
  it("resolves primary & alternate barcodes, blocks duplicates, and preserves historical sale prices after approved price updates", () => {
    let state = buildRetailScenarioState("eni-supermarket", ENI_RETAIL_META);
    expect(resolveProductByBarcode(state.products, "615100001001")?.id).toBe("prd_water");
    expect(resolveProductByBarcode(state.products, "WATER75")?.id).toBe("prd_water");
    expect(resolveProductByBarcode(state.products, "UNKNOWN-999")).toBeNull();

    state = addAlternateBarcode(state, {
      productId: "prd_milk",
      barcode: "MILK-ALT-99",
      staffId: "rstf_proc",
    });
    expect(resolveProductByBarcode(state.products, "MILK-ALT-99")?.id).toBe("prd_milk");
    expect(() =>
      addRetailProduct(state, {
        sku: "DUP-1",
        name: "Duplicate Barcode Test",
        category: "Groceries",
        primaryBarcode: "615100001001",
        packSize: 1,
        costPrice: 100,
        sellingPrice: 200,
        supplierId: "sup_groc",
        staffId: "rstf_proc",
      }),
    ).toThrow(RetailDomainError);

    // Complete a sale at ₦500, then approve a price change to ₦650: yesterday's sale stays ₦500
    const sold = completeRetailSale(state, {
      clientRequestId: "sale_price_hist",
      registerId: "reg_lane_1",
      lines: [{ productId: "prd_water", quantity: 2 }],
      tenders: [{ method: "cash", amount: 1_000 }],
      staffId: "rstf_cashier",
    });
    state = sold.state;
    const prop = proposePriceChange(state, {
      productId: "prd_water",
      proposedPrice: 650,
      reason: "Supplier tariff increase",
      staffId: "rstf_proc",
    });
    state = decidePriceChange(prop.state, {
      proposalId: prop.proposal.id,
      decision: "approved",
      staffId: "rstf_mgr",
    });
    expect(state.products.find((p) => p.id === "prd_water")?.sellingPrice).toBe(650);
    expect(state.sales.find((s) => s.id === sold.sale.id)?.lines[0]?.effectiveUnitPrice).toBe(500);
    expect(state.sales.find((s) => s.id === sold.sale.id)?.totalDue).toBe(1_000);
  });
});

describe("Griv Retail — Mandatory Section 16 Supermarket Checkout (₦32,500) & Idempotency", () => {
  it("processes 3 water + 2 milk + 1 rice + 4 soft drinks = ₦32,500 split ₦20,000 cash + ₦12,500 simulated electronic with no duplicate on retry", () => {
    const state = buildRetailScenarioState("eni-supermarket", ENI_RETAIL_META);
    const waterBefore = state.inventory.items.find((i) => i.id === "stk_water")!.balances["sloc_mkt_floor"]!;
    const milkBefore = state.inventory.items.find((i) => i.id === "stk_milk")!.balances["sloc_mkt_floor"]!;
    const riceBefore = state.inventory.items.find((i) => i.id === "stk_rice")!.balances["sloc_mkt_floor"]!;
    const drinkBefore = state.inventory.items.find((i) => i.id === "stk_softdrink")!.balances["sloc_mkt_floor"]!;

    const payload = {
      clientRequestId: "eni_checkout_32500",
      registerId: "reg_lane_1",
      lines: [
        { productId: "prd_water", quantity: 3 },
        { productId: "prd_milk", quantity: 2 },
        { productId: "prd_rice", quantity: 1 },
        { productId: "prd_softdrink", quantity: 4 },
      ],
      tenders: [
        { method: "cash" as const, amount: 20_000 },
        { method: "card_simulated" as const, amount: 12_500 },
      ],
      staffId: "rstf_cashier",
    };
    const first = completeRetailSale(state, payload);
    expect(first.idempotentHit).toBe(false);
    expect(first.sale.totalDue).toBe(32_500);
    expect(first.sale.changeDue).toBe(0);
    expect(first.sale.tenders.find((t) => t.method === "cash")?.amount).toBe(20_000);
    expect(first.sale.tenders.find((t) => t.method === "card_simulated")?.amount).toBe(12_500);
    expect(first.sale.tenders.find((t) => t.method === "card_simulated")?.isSimulated).toBe(true);

    // Stock reduced exactly once
    expect(first.state.inventory.items.find((i) => i.id === "stk_water")!.balances["sloc_mkt_floor"]).toBe(waterBefore - 3);
    expect(first.state.inventory.items.find((i) => i.id === "stk_milk")!.balances["sloc_mkt_floor"]).toBe(milkBefore - 2);
    expect(first.state.inventory.items.find((i) => i.id === "stk_rice")!.balances["sloc_mkt_floor"]).toBe(riceBefore - 1);
    expect(first.state.inventory.items.find((i) => i.id === "stk_softdrink")!.balances["sloc_mkt_floor"]).toBe(drinkBefore - 4);

    // Shift totals: ₦10,000 float + ₦20,000 cash = ₦30,000 expected cash; ₦12,500 simulated electronic
    const shift = first.state.shifts.find((sh) => sh.id === first.sale.shiftId)!;
    expect(shift.expectedCash).toBe(30_000);
    expect(shift.electronicSalesTotal).toBe(12_500);

    // Retry submission MUST NOT create a second sale or deduct stock again
    const retry = completeRetailSale(first.state, payload);
    expect(retry.idempotentHit).toBe(true);
    expect(retry.sale.id).toBe(first.sale.id);
    expect(retry.state.sales).toHaveLength(1);
    expect(retry.state.inventory.items.find((i) => i.id === "stk_water")!.balances["sloc_mkt_floor"]).toBe(waterBefore - 3);
  });
});

describe("Griv Retail — Section 17 Procurement to Sale & 3-Way Invoice Match", () => {
  it("converts 10 cartons (240 bottles), puts away 120, replenishes 48 with ₦0 revenue, sells 3, and 3-way matches invoice", () => {
    let state = buildRetailScenarioState("eni-supermarket", ENI_RETAIL_META);
    const waterBeforeTotal = Object.values(
      state.inventory.items.find((i) => i.id === "stk_water")!.balances,
    ).reduce((a, b) => a + b, 0);
    const po = state.purchaseOrders[0]!; // Seeded approved PO: 10 cartons water (packSize 24)
    expect(po.status).toBe("approved");

    // Receive 10 cartons -> 240 bottles in Receiving Bay; invoicePaid strictly false
    const rec = receivePurchaseOrder(state, {
      idempotencyKey: "grn_water_10ctn",
      poId: po.id,
      lines: [{ productId: "prd_water", deliveredPurchaseQty: 10, acceptedPurchaseQty: 10 }],
      staffId: "rstf_recv",
    });
    state = rec.state;
    expect(rec.receipt.invoicePaid).toBe(false);
    expect(rec.receipt.lines[0]?.acceptedBaseQty).toBe(240);
    expect(state.inventory.items.find((i) => i.id === "stk_water")!.balances["sloc_mkt_receiving"]).toBe(240);

    // Duplicate receiving submission is idempotent
    const dupRec = receivePurchaseOrder(state, {
      idempotencyKey: "grn_water_10ctn",
      poId: po.id,
      lines: [{ productId: "prd_water", deliveredPurchaseQty: 10, acceptedPurchaseQty: 10 }],
      staffId: "rstf_recv",
    });
    expect(dupRec.idempotentHit).toBe(true);
    expect(dupRec.state.goodsReceipts).toHaveLength(1);

    // Put-away 5 cartons (120 bottles) Receiving -> Stockroom
    state = putAwayGoodsReceipt(state, {
      receiptId: rec.receipt.id,
      productId: "prd_water",
      baseQty: 120,
      destinationLocationId: "sloc_mkt_stockroom",
      staffId: "rstf_recv",
    });
    expect(state.inventory.items.find((i) => i.id === "stk_water")!.balances["sloc_mkt_receiving"]).toBe(120);

    // Replenish 48 bottles Stockroom -> Sales Floor (total owned unchanged, ₦0 customer revenue)
    const beforeReplTotal = Object.values(
      state.inventory.items.find((i) => i.id === "stk_water")!.balances,
    ).reduce((a, b) => a + b, 0);
    state = replenishShelf(state, {
      productId: "prd_water",
      quantity: 48,
      sourceLocationId: "sloc_mkt_stockroom",
      destinationLocationId: "sloc_mkt_floor",
      staffId: "rstf_repl",
    });
    const afterReplTotal = Object.values(
      state.inventory.items.find((i) => i.id === "stk_water")!.balances,
    ).reduce((a, b) => a + b, 0);
    expect(afterReplTotal).toBe(beforeReplTotal);
    expect(computeRetailFinanceSummary(state).netSales).toBe(0);

    // Sell 3 bottles at Checkout
    state = completeRetailSale(state, {
      clientRequestId: "sale_3_water",
      registerId: "reg_lane_1",
      lines: [{ productId: "prd_water", quantity: 3 }],
      tenders: [{ method: "cash", amount: 1_500 }],
      staffId: "rstf_cashier",
    }).state;
    const finalWaterTotal = Object.values(
      state.inventory.items.find((i) => i.id === "stk_water")!.balances,
    ).reduce((a, b) => a + b, 0);
    expect(finalWaterTotal).toBe(waterBeforeTotal + 240 - 3);

    // 3-way supplier invoice match & payable authorization
    const matchedInv = recordSupplierInvoice(state, {
      invoiceNumber: "SUP-2026-88",
      poId: po.id,
      goodsReceiptId: rec.receipt.id,
      invoicedAmount: rec.receipt.totalAcceptedCost,
      staffId: "rstf_fin",
    });
    expect(matchedInv.invoice.threeWayStatus).toBe("matched");
    state = authorizeSupplierPayable(matchedInv.state, {
      invoiceId: matchedInv.invoice.id,
      staffId: "rstf_fin",
    });
    expect(state.supplierInvoices[0]?.payableStatus).toBe("authorized_for_payment");
  });
});

describe("Griv Retail — Section 18 Returns & Exchanges (Sellable, Damaged, Exchange)", () => {
  it("handles Case A sellable return, Case B damaged quarantine, and Case C ₦12,000 → ₦15,000 exchange (₦3,000 difference)", () => {
    let state = buildRetailScenarioState("eni-supermarket", ENI_RETAIL_META);
    const blenderBefore = state.inventory.items.find((i) => i.id === "stk_blender")!.balances["sloc_mkt_floor"]!;
    const kettleBefore = state.inventory.items.find((i) => i.id === "stk_kettle")!.balances["sloc_mkt_floor"]!;

    // Sell 3 blenders at ₦12,000 each
    const sold = completeRetailSale(state, {
      clientRequestId: "sale_blenders_3",
      registerId: "reg_lane_1",
      lines: [{ productId: "prd_blender", quantity: 3 }],
      tenders: [{ method: "cash", amount: 36_000 }],
      staffId: "rstf_cashier",
    });
    state = sold.state;
    expect(state.inventory.items.find((i) => i.id === "stk_blender")!.balances["sloc_mkt_floor"]).toBe(blenderBefore - 3);

    // Case A: Sellable return restores 1 to Sales Floor
    const retA = processRetailReturn(state, {
      idempotencyKey: "ret_case_a",
      saleId: sold.sale.id,
      productId: "prd_blender",
      quantity: 1,
      disposition: "sellable",
      refundMethod: "cash",
      reason: "Unopened box",
      staffId: "rstf_cashier",
    });
    state = retA.state;
    expect(retA.record.refundAmount).toBe(12_000);
    expect(state.inventory.items.find((i) => i.id === "stk_blender")!.balances["sloc_mkt_floor"]).toBe(blenderBefore - 2);

    // Case B: Damaged return goes to quarantine, NOT sellable floor
    const retB = processRetailReturn(state, {
      idempotencyKey: "ret_case_b",
      saleId: sold.sale.id,
      productId: "prd_blender",
      quantity: 1,
      disposition: "damaged",
      refundMethod: "cash",
      reason: "Cracked pitcher",
      staffId: "rstf_cashier",
    });
    state = retB.state;
    expect(state.inventory.items.find((i) => i.id === "stk_blender")!.balances["sloc_mkt_floor"]).toBe(blenderBefore - 2);
    expect(state.inventory.items.find((i) => i.id === "stk_blender")!.balances["sloc_mkt_damaged"]).toBe(1);

    // Case C: Exchange ₦12,000 blender for ₦15,000 kettle -> ₦3,000 difference due
    const retC = processRetailReturn(state, {
      idempotencyKey: "ret_case_c",
      saleId: sold.sale.id,
      productId: "prd_blender",
      quantity: 1,
      disposition: "exchange",
      refundMethod: "exchange_credit",
      exchangeProductId: "prd_kettle",
      exchangeQuantity: 1,
      additionalPaymentMethod: "cash",
      reason: "Upgrade to stainless kettle",
      staffId: "rstf_cashier",
    });
    state = retC.state;
    expect(retC.record.netDifferenceDue).toBe(3_000);
    expect(retC.record.refundAmount).toBe(0);
    expect(state.inventory.items.find((i) => i.id === "stk_blender")!.balances["sloc_mkt_floor"]).toBe(blenderBefore - 1);
    expect(state.inventory.items.find((i) => i.id === "stk_kettle")!.balances["sloc_mkt_floor"]).toBe(kettleBefore - 1);
  });
});

describe("Griv Retail — Section 20 Register Shift Close Variance (₦135,000 expected vs ₦132,000 counted)", () => {
  it("calculates exact ₦135,000 expected cash excluding ₦300,000 electronic sales and flags -₦3,000 shortage for review", () => {
    let state = buildRetailScenarioState("eni-supermarket", ENI_RETAIL_META);
    const shiftId = state.registers.find((r) => r.id === "reg_lane_1")!.activeShiftId!;

    // Cash sales: ₦150,000 (10 kettles @ ₦15,000); Electronic sales: ₦300,000 (20 kettles @ ₦15,000)
    const sale1 = completeRetailSale(state, {
      clientRequestId: "shift_cash_150k",
      registerId: "reg_lane_1",
      lines: [{ productId: "prd_kettle", quantity: 10 }],
      tenders: [{ method: "cash", amount: 150_000 }],
      staffId: "rstf_cashier",
    });
    state = sale1.state;
    state = completeRetailSale(state, {
      clientRequestId: "shift_elec_300k",
      registerId: "reg_lane_1",
      lines: [{ productId: "prd_kettle", quantity: 20 }],
      tenders: [{ method: "pos_simulated", amount: 300_000 }],
      staffId: "rstf_cashier",
    }).state;
    // Cash refund ₦20,000 (sell 20 soft drinks for ₦20,000? Let's return 1 blender + 8 soft drinks? Even simpler: sell 20 soft drinks on cash? Wait: cash sales must stay ₦150,000 total! Let's sell 10 kettles (₦150k), and refund ₦20k cash on an override or 15 water? Let's return 1 kettle (₦15k) + 5 soft drinks? Better: sell 100 soft drinks (₦100k) + 100 water (₦50k) = ₦150k, then return 20 soft drinks = ₦20k cash refund!)
    // Reset cleanly with exact ₦150,000 cash sales (150 soft drinks @ ₦1,000)
    state = buildRetailScenarioState("eni-supermarket", ENI_RETAIL_META);
    const sCash = completeRetailSale(state, {
      clientRequestId: "shift_cash_exact_150k",
      registerId: "reg_lane_1",
      lines: [{ productId: "prd_softdrink", quantity: 150 }],
      tenders: [{ method: "cash", amount: 150_000 }],
      staffId: "rstf_cashier",
    });
    state = sCash.state;
    state = completeRetailSale(state, {
      clientRequestId: "shift_elec_exact_300k",
      registerId: "reg_lane_1",
      lines: [{ productId: "prd_kettle", quantity: 20 }],
      tenders: [{ method: "card_simulated", amount: 300_000 }],
      staffId: "rstf_cashier",
    }).state;
    state = processRetailReturn(state, {
      idempotencyKey: "shift_refund_20k",
      saleId: sCash.sale.id,
      productId: "prd_softdrink",
      quantity: 20,
      disposition: "sellable",
      refundMethod: "cash",
      reason: "Customer returned 20 bottles",
      staffId: "rstf_cashier",
    }).state;
    const activeShiftId = state.registers.find((r) => r.id === "reg_lane_1")!.activeShiftId!;
    state = recordCashPaidOut(state, {
      shiftId: activeShiftId,
      amount: 5_000,
      reason: "Authorized delivery bike dispatch",
      staffId: "rstf_sup",
    });

    // Close with ₦132,000 counted -> expected ₦135,000, variance -₦3,000
    state = closeRetailShift(state, {
      shiftId: activeShiftId,
      countedCash: 132_000,
      notes: "Short ₦3,000 at close",
      staffId: "rstf_cashier",
    });
    const closed = state.shifts.find((sh) => sh.id === activeShiftId)!;
    expect(closed.openingFloat).toBe(10_000);
    expect(closed.cashSalesTotal).toBe(150_000);
    expect(closed.cashRefundsTotal).toBe(20_000);
    expect(closed.cashPaidOutsTotal).toBe(5_000);
    expect(closed.electronicSalesTotal).toBe(300_000);
    expect(closed.expectedCash).toBe(135_000);
    expect(closed.countedCash).toBe(132_000);
    expect(closed.cashVariance).toBe(-3_000);
    expect(closed.status).toBe("variance_review");

    state = reviewShiftVariance(state, {
      shiftId: activeShiftId,
      outcome: "Reviewed with cashier; shortage logged",
      staffId: "rstf_sup",
    });
    expect(state.shifts.find((sh) => sh.id === activeShiftId)?.status).toBe("reconciled");
    void shiftId;
  });
});

describe("Griv Retail — Section 19 Mandatory Cross-Product Eni Stores Shared Inventory Workflow", () => {
  it("transfers 24 bottles Supermarket (100→76) to Bar & Lounge (0→24) at ₦0 revenue, Bar sells 6 (24→18), and blocks cross-legal-entity internal dispatch", () => {
    let state = buildRetailScenarioState("eni-supermarket", ENI_RETAIL_META);
    const drinkBefore = state.inventory.items.find((i) => i.id === "stk_eni_drink")!;
    expect(drinkBefore.balances["sloc_mkt_stockroom"]).toBe(100);
    expect(drinkBefore.balances["sloc_bar"]).toBe(0);

    // 1. Request -> 2. Approve -> 3. Dispatch -> 4. Receive 24 bottles
    const req = requestCrossOperationStockTransfer(state, {
      sourceLocationId: "sloc_mkt_stockroom",
      destinationLocationId: "sloc_bar",
      stockItemId: "stk_eni_drink",
      quantity: 24,
      note: "Bar & Lounge restock from Supermarket",
      staffId: "rstf_recv",
    });
    expect(req.requisition.isCrossLegalEntity).toBe(false);
    state = advanceCrossOperationTransfer(req.state, {
      requisitionId: req.requisition.id,
      step: "approve",
      staffId: "rstf_mgr",
    });
    state = advanceCrossOperationTransfer(state, {
      requisitionId: req.requisition.id,
      step: "dispatch",
      staffId: "rstf_recv",
    });
    state = advanceCrossOperationTransfer(state, {
      requisitionId: req.requisition.id,
      step: "receive",
      staffId: "rstf_recv",
    });

    const afterTransfer = state.inventory.items.find((i) => i.id === "stk_eni_drink")!;
    expect(afterTransfer.balances["sloc_mkt_stockroom"]).toBe(76);
    expect(afterTransfer.balances["sloc_bar"]).toBe(24);
    expect(
      (afterTransfer.balances["sloc_mkt_stockroom"] ?? 0) + (afterTransfer.balances["sloc_bar"] ?? 0),
    ).toBe(100);
    // Zero customer sales revenue from internal transfer
    expect(computeRetailFinanceSummary(state).netSales).toBe(0);
    expect(computeRetailFinanceSummary(state).internalTransferRevenue).toBe(0);

    // Bar & Lounge (Griv Serve) sells 6 bottles on the same shared inventory ledger
    const barSale = applyIdempotentMovement(state.inventory, {
      idempotencyKey: "serve_bar_sale_6_eni_drink",
      kind: "sale_consumption",
      stockItemId: "stk_eni_drink",
      stockLocationId: "sloc_bar",
      quantityDelta: -6,
      sourceProduct: "serve",
      operationId: "sim_eni_serve",
      referenceType: "order_item",
      referenceId: "oi_bar_6",
      reason: "Bar & Lounge guest sale: 6x Eni Signature Malt",
      byStaffId: "stf_bar",
    });
    state = { ...state, inventory: barSale.state };
    expect(state.inventory.items.find((i) => i.id === "stk_eni_drink")!.balances["sloc_bar"]).toBe(18);
    expect(state.inventory.items.find((i) => i.id === "stk_eni_drink")!.balances["sloc_mkt_stockroom"]).toBe(76);
    // No additional Supermarket retail sale was created when Bar sold the 6 bottles
    expect(state.sales).toHaveLength(0);
    expect(computeRetailFinanceSummary(state).netSales).toBe(0);

    // Different legal owner transfer is flagged and blocked from simple internal dispatch
    const crossReq = requestCrossOperationStockTransfer(state, {
      sourceLocationId: "sloc_mkt_stockroom",
      destinationLocationId: "sloc_external_lounge",
      stockItemId: "stk_eni_drink",
      quantity: 12,
      staffId: "rstf_recv",
    });
    expect(crossReq.requisition.isCrossLegalEntity).toBe(true);
    expect(crossReq.requisition.commercialPolicy).toBe("intercompany_billing_required");
    const approvedCross = advanceCrossOperationTransfer(crossReq.state, {
      requisitionId: crossReq.requisition.id,
      step: "approve",
      staffId: "rstf_mgr",
    });
    expect(() =>
      advanceCrossOperationTransfer(approvedCross, {
        requisitionId: crossReq.requisition.id,
        step: "dispatch",
        staffId: "rstf_recv",
      }),
    ).toThrow(RetailDomainError);
  });
});

describe("Griv Retail — Permissions, Scenarios & Routes", () => {
  it("enforces role boundaries across cashier, sales associate, receiving, supervisor, procurement, manager and finance", () => {
    let state = buildRetailScenarioState("eni-supermarket", ENI_RETAIL_META);

    // Cashier cannot exceed 5% discount without approval
    expect(() =>
      completeRetailSale(state, {
        clientRequestId: "disc_over_cap",
        registerId: "reg_lane_1",
        lines: [{ productId: "prd_rice", quantity: 1 }],
        discountPct: 12,
        tenders: [{ method: "cash", amount: 18_000 }],
        staffId: "rstf_cashier",
      }),
    ).toThrow(RetailDomainError);

    // Sales Associate cannot complete checkout sales, but CAN hand off assisted basket
    expect(() =>
      completeRetailSale(state, {
        clientRequestId: "assoc_sale_blocked",
        registerId: "reg_lane_1",
        lines: [{ productId: "prd_water", quantity: 1 }],
        tenders: [{ method: "cash", amount: 500 }],
        staffId: "rstf_assoc",
      }),
    ).toThrow(RetailDomainError);
    state = suspendOrAssistBasket(state, {
      label: "Aisle 3 Assist",
      source: "sales_associate_assisted",
      lines: [
        {
          lineId: "l1",
          productId: "prd_rice",
          sku: "GRC-RIC-10KG",
          name: "Royal Stallion Rice",
          barcodeScanned: "615100001003",
          quantity: 1,
          unitLabel: "bag",
          originalUnitPrice: 18_000,
          effectiveUnitPrice: 18_000,
          lineDiscount: 0,
          taxRatePct: 0,
          lineTotal: 18_000,
        },
      ],
      staffId: "rstf_assoc",
    }).state;
    expect(state.suspendedBaskets).toHaveLength(1);

    // Cashier cannot void completed sales; Supervisor can
    const sale = completeRetailSale(state, {
      clientRequestId: "void_test_sale",
      registerId: "reg_lane_1",
      lines: [{ productId: "prd_water", quantity: 2 }],
      tenders: [{ method: "cash", amount: 1_000 }],
      staffId: "rstf_cashier",
    });
    state = sale.state;
    expect(() =>
      voidRetailSale(state, { saleId: sale.sale.id, reason: "Mistake", staffId: "rstf_cashier" }),
    ).toThrow(RetailDomainError);
    state = voidRetailSale(state, { saleId: sale.sale.id, reason: "Duplicate scan", staffId: "rstf_sup" });
    expect(state.sales.find((s) => s.id === sale.sale.id)?.status).toBe("voided");

    // Wastage & Period Close
    state = recordRetailWaste(state, {
      productId: "prd_water",
      stockLocationId: "sloc_mkt_floor",
      quantity: 2,
      reason: "Leaking bottle",
      staffId: "rstf_repl",
    });
    state = closeRetailPeriod(state, { periodLabel: "2026-12-01", staffId: "rstf_fin" });
    expect(state.periodCloses).toHaveLength(1);

    // Small shop has 50 sample products; Multi-branch has 2 locations & branch pricing
    const small = buildRetailScenarioState("small-shop", ENI_RETAIL_META);
    expect(small.products).toHaveLength(50);
    const multi = buildRetailScenarioState("multi-branch", ENI_RETAIL_META);
    expect(multi.registers).toHaveLength(2);
    expect(multi.products[0]?.locationPrices["loc_branch_calabar"]).toBeGreaterThan(0);

    // PO creation + approval works cleanly
    const poCreated = createPurchaseOrder(state, {
      supplierId: "sup_groc",
      lines: [{ productId: "prd_rice", orderedPurchaseQty: 5 }],
      staffId: "rstf_proc",
    });
    const poApproved = approvePurchaseOrder(poCreated.state, {
      poId: poCreated.po.id,
      staffId: "rstf_mgr",
    });
    expect(poApproved.purchaseOrders.find((p) => p.id === poCreated.po.id)?.status).toBe("approved");

    // Direct simulator routes resolve cleanly
    expect(RETAIL_SIMULATOR_META.locationId).toBe("sim_loc_uyo");
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/retail").at(-1)?.routeId).toBe("/retail/");
    for (const slug of [
      "cashier",
      "sales-floor",
      "replenishment",
      "receiving",
      "supervisor",
      "manager",
      "procurement",
      "finance",
      "setup",
    ]) {
      expect(router.matchRoutes(`/retail/${slug}`).at(-1)?.routeId).toBe("/retail/$workspace");
    }
    void openRetailShift;
  });
});