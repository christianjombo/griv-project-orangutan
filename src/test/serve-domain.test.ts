import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { routeTree } from "@/routeTree.gen";
import {
  addMenuItem,
  advanceProcurement,
  applyBillDiscount,
  buildEniStoresVipReadyState,
  buildScenarioState,
  cancelOrderItem,
  closeFinanceDay,
  closeGuestSession,
  closeRegisterShift,
  computeFinanceSummary,
  computeGuestObligations,
  createDirectBarSale,
  createProcurementRequest,
  createStockTransfer,
  decideApproval,
  generateBillForTab,
  linkGuestToVipSession,
  logComplaint,
  markOrderItemUnavailable,
  mergeTabsAuthorized,
  moveGuestTable,
  openGuestSession,
  openRegisterShift,
  progressTicket,
  receiveStock,
  recordPayment,
  recordRefund,
  recordStockCount,
  recordWaste,
  requestApproval,
  SERVE_SIMULATOR_META,
  ServeDomainError,
  splitBill,
  submitOrder,
  updateMenuItemRecipe,
  type ServeContextMeta,
} from "@/lib/serve";

const ENI_META: ServeContextMeta = {
  operationId: "op_eni_bar",
  operationName: "Eni Bar & Lounge",
  businessId: "biz_eni",
  businessName: "Eni Stores",
  locationId: "loc_uyo",
  locationName: "Uyo Flagship",
  currency: "NGN",
};

describe("Griv Serve — Order routing, idempotency & fulfillment", () => {
  it("splits one order into separate kitchen and bar tickets, stays idempotent on repeat submit, and tracks partial readiness", () => {
    let state = buildScenarioState("eni-stores", ENI_META);
    const { state: s1, tab } = openGuestSession(state, {
      guestName: "Emmanuel",
      partySize: 1,
      tableId: "tbl_bar_01",
      serviceMode: "table",
      staffId: "stf_waiter",
    });
    state = s1;
    const first = submitOrder(state, {
      idempotencyKey: "ord_emmanuel_1",
      tabId: tab.id,
      items: [
        { menuItemId: "mnu_heineken", quantity: 1 },
        { menuItemId: "mnu_grilled_fish", quantity: 1 },
      ],
      staffId: "stf_waiter",
    });
    expect(first.tickets).toHaveLength(2);
    expect(first.tickets.map((t) => t.stationKind).sort()).toEqual(["bar", "grill"]);
    expect(first.tickets.every((t) => t.orderId === first.order.id)).toBe(true);

    // Repeat submission with same idempotencyKey does NOT duplicate orders or tickets
    const dup = submitOrder(first.state, {
      idempotencyKey: "ord_emmanuel_1",
      tabId: tab.id,
      items: [
        { menuItemId: "mnu_heineken", quantity: 1 },
        { menuItemId: "mnu_grilled_fish", quantity: 1 },
      ],
      staffId: "stf_waiter",
    });
    expect(dup.state.orders).toHaveLength(1);
    expect(dup.state.tickets).toHaveLength(2);

    // Marking only the bar ticket ready leaves the order partially_ready
    const barTicket = first.tickets.find((t) => t.stationKind === "bar")!;
    const partial = progressTicket(first.state, {
      ticketId: barTicket.id,
      nextStatus: "ready",
      staffId: "stf_bar",
    });
    expect(partial.orders[0]?.status).toBe("partially_ready");
  });

  it("allows pre-prep cancellation by waiter, blocks post-prep cancellation without approval, and executes after manager approval", () => {
    let state = buildScenarioState("eni-stores", ENI_META);
    const opened = openGuestSession(state, {
      guestName: "Ada",
      partySize: 2,
      tableId: "tbl_bar_02",
      serviceMode: "table",
      staffId: "stf_waiter",
    });
    const ordered = submitOrder(opened.state, {
      idempotencyKey: "ord_cancel_test",
      tabId: opened.tab.id,
      items: [
        { menuItemId: "mnu_heineken", quantity: 1 },
        { menuItemId: "mnu_grilled_fish", quantity: 1 },
      ],
      staffId: "stf_waiter",
    });
    state = ordered.state;
    const drinkItem = state.orderItems.find((i) => i.menuItemId === "mnu_heineken")!;
    const fishItem = state.orderItems.find((i) => i.menuItemId === "mnu_grilled_fish")!;
    const grillTicket = ordered.tickets.find((t) => t.stationKind === "grill")!;

    // Pre-prep cancel by waiter succeeds
    state = cancelOrderItem(state, {
      orderItemId: drinkItem.id,
      reason: "Guest changed mind before pour",
      staffId: "stf_waiter",
    });
    expect(state.orderItems.find((i) => i.id === drinkItem.id)?.status).toBe("cancelled");

    // Start preparing grill ticket -> waiter cannot cancel post-prep directly
    state = progressTicket(state, {
      ticketId: grillTicket.id,
      nextStatus: "preparing",
      staffId: "stf_chef",
    });
    expect(() =>
      cancelOrderItem(state, {
        orderItemId: fishItem.id,
        reason: "Guest left",
        staffId: "stf_waiter",
      }),
    ).toThrow(ServeDomainError);

    // Waiter submits approval request -> Floor Manager approves -> item cancelled
    const req = requestApproval(state, {
      kind: "post_prep_cancel",
      targetId: fishItem.id,
      amount: fishItem.lineTotal,
      reason: "Guest had allergy",
      staffId: "stf_waiter",
    });
    state = decideApproval(req.state, {
      approvalId: req.approval.id,
      decision: "approved",
      note: "Verified on floor",
      staffId: "stf_fm",
    });
    expect(state.orderItems.find((i) => i.id === fishItem.id)?.status).toBe("cancelled");
  });
});

describe("Griv Serve — Inventory correctness (45 ml / 90 ml, transfers, waste, no double deduction)", () => {
  it("deducts 45 ml for single pour and 90 ml (2x) for double pour, and never deducts twice", () => {
    let state = buildScenarioState("eni-stores", ENI_META);
    state = openRegisterShift(state, {
      registerId: "reg_bar",
      openingFloat: 20_000,
      staffId: "stf_bar",
    }).state;
    const beforeMl = state.stockItems.find((s) => s.id === "stk_hennessy")!.balances["sloc_bar"]!;

    const single = createDirectBarSale(state, {
      idempotencyKey: "bar_single_45",
      guestName: "Walk-in 1",
      menuItemId: "mnu_hen_single",
      quantity: 1,
      settlement: "cash",
      staffId: "stf_bar",
    });
    const afterSingle = single.state.stockItems.find((s) => s.id === "stk_hennessy")!.balances["sloc_bar"]!;
    expect(beforeMl - afterSingle).toBe(45);

    const doubleSale = createDirectBarSale(single.state, {
      idempotencyKey: "bar_double_90",
      guestName: "Walk-in 2",
      menuItemId: "mnu_hen_double",
      quantity: 1,
      settlement: "card_simulated",
      staffId: "stf_bar",
    });
    const afterDouble = doubleSale.state.stockItems.find((s) => s.id === "stk_hennessy")!.balances["sloc_bar"]!;
    expect(afterSingle - afterDouble).toBe(90);

    // Repeating ticket handover on an already handed_over ticket does not deduct again
    const tkt = doubleSale.state.tickets[0]!;
    const again = progressTicket(doubleSale.state, {
      ticketId: tkt.id,
      nextStatus: "handed_over",
      staffId: "stf_bar",
    });
    expect(again.stockItems.find((s) => s.id === "stk_hennessy")!.balances["sloc_bar"]).toBe(afterDouble);
  });

  it("records internal transfers with zero customer revenue and separates wastage & counts from sales", () => {
    let state = buildScenarioState("eni-stores", ENI_META);
    const centralBefore = state.stockItems.find((s) => s.id === "stk_hennessy")!.balances["sloc_central"]!;
    const barBefore = state.stockItems.find((s) => s.id === "stk_hennessy")!.balances["sloc_bar"]!;

    // Transfer 6 bottles (4,500 ml) from Central Stockroom to Bar & Lounge
    const trf = createStockTransfer(state, {
      sourceLocationId: "sloc_central",
      destinationLocationId: "sloc_bar",
      stockItemId: "stk_hennessy",
      quantity: 4_500,
      note: "6 bottles Hennessy to Bar & Lounge",
      autoComplete: true,
      staffId: "stf_inv",
    });
    state = trf.state;
    expect(state.stockItems.find((s) => s.id === "stk_hennessy")!.balances["sloc_central"]).toBe(
      centralBefore - 4_500,
    );
    expect(state.stockItems.find((s) => s.id === "stk_hennessy")!.balances["sloc_bar"]).toBe(
      barBefore + 4_500,
    );

    // Goods receipt does not mark supplier invoice paid
    state = receiveStock(state, {
      supplierReference: "SUP-2026-09",
      stockLocationId: "sloc_central",
      stockItemId: "stk_heineken",
      expectedQty: 48,
      deliveredQty: 48,
      acceptedQty: 46,
      rejectedQty: 2,
      staffId: "stf_inv",
    });
    expect(state.stockReceipts[0]?.invoicePaid).toBe(false);

    // Record breakage waste and stock count
    state = recordWaste(state, {
      stockLocationId: "sloc_bar",
      stockItemId: "stk_heineken",
      quantity: 2,
      reason: "Dropped crate behind bar",
      staffId: "stf_inv",
    });
    state = recordStockCount(state, {
      stockLocationId: "sloc_bar",
      stockItemId: "stk_heineken",
      countedQty: 33,
      reason: "Nightly bar count",
      staffId: "stf_inv",
    });

    const fin = computeFinanceSummary(state);
    expect(fin.netRecognizedSales).toBe(0);
    expect(fin.internalTransferRevenue).toBe(0);
    expect(fin.cogsTotal).toBe(0);
    expect(fin.wasteCostTotal).toBe(4_400);
  });
});

describe("Griv Serve — Action-specific permissions & authority limits", () => {
  it("enforces role boundaries and policy limits across waiter, chef, cashier, inventory and managers", () => {
    let state = buildEniStoresVipReadyState(ENI_META);
    const bill = state.bills[0]!;
    const alloc = state.allocations.find((a) => a.billId === bill.id)!;

    // Waiter cannot self-approve discounts
    expect(() =>
      applyBillDiscount(state, { billId: bill.id, percent: 10, reason: "Friend", staffId: "stf_waiter" }),
    ).toThrow(ServeDomainError);

    // Kitchen staff cannot settle customer payments
    expect(() =>
      recordPayment(state, {
        idempotencyKey: "chef_pay_attempt",
        billId: bill.id,
        allocationId: alloc.id,
        method: "cash",
        amount: 10_000,
        staffId: "stf_chef",
      }),
    ).toThrow(ServeDomainError);

    // Cashier cannot edit recipes
    expect(() =>
      updateMenuItemRecipe(state, {
        menuItemId: "mnu_grilled_fish",
        recipe: [],
        staffId: "stf_cashier",
      }),
    ).toThrow(ServeDomainError);

    // Floor manager cannot exceed delegated 15% discount cap; GM cannot exceed 50% policy cap
    expect(() =>
      applyBillDiscount(state, { billId: bill.id, percent: 25, reason: "VIP", staffId: "stf_fm" }),
    ).toThrow(ServeDomainError);
    expect(() =>
      applyBillDiscount(state, { billId: bill.id, percent: 60, reason: "Override", staffId: "stf_gm" }),
    ).toThrow(ServeDomainError);

    // Inventory manager can request procurement but CANNOT authorize supplier payment
    state = createProcurementRequest(state, {
      stockLocationId: "sloc_central",
      supplierName: "Akwa Beverage Dist.",
      stockItemId: "stk_heineken",
      quantity: 120,
      staffId: "stf_inv",
    });
    const prc = state.procurements[0]!;
    expect(() =>
      advanceProcurement(state, {
        procurementId: prc.id,
        action: "authorize_payment",
        staffId: "stf_inv",
      }),
    ).toThrow(ServeDomainError);

    // Accountant CAN authorize procurement payment
    state = advanceProcurement(state, {
      procurementId: prc.id,
      action: "authorize_payment",
      staffId: "stf_fin",
    });
    expect(state.procurements[0]?.status).toBe("payment_authorized");
  });
});

describe("Griv Serve — Mandatory Eni Stores VIP Guest Journey & all 10 variants", () => {
  it("verifies exact VIP figures: ₦24,000 personal + ₦360,000 VIP / 6 = ₦60,000 each -> Emmanuel owes ₦84,000, total ₦384,000", () => {
    const state = buildEniStoresVipReadyState(ENI_META);
    const obligations = computeGuestObligations(state);
    const emmanuel = obligations.find((o) => o.guestName === "Emmanuel")!;
    expect(emmanuel.obligations).toHaveLength(2);
    expect(emmanuel.totalDue).toBe(84_000);
    expect(emmanuel.totalOutstanding).toBe(84_000);

    const others = obligations.filter((o) => o.guestName !== "Emmanuel");
    expect(others).toHaveLength(5);
    expect(others.every((o) => o.totalDue === 60_000 && o.totalOutstanding === 60_000)).toBe(true);

    const totalObligations = obligations.reduce((s, o) => s + o.totalDue, 0);
    expect(totalObligations).toBe(384_000);

    // Cross-operation attribution preserved without duplicating revenue
    const fin = computeFinanceSummary(state);
    expect(fin.netRecognizedSales).toBe(384_000);
    expect(fin.totalCollections).toBe(0);
    expect(fin.outstandingReceivables).toBe(384_000);
    const grillAttr = fin.attribution.find((a) => a.stationName === "Grill Station");
    expect(grillAttr?.sellingOperationName).toBe("Eni Bar & Lounge (Sample)");
    expect(grillAttr?.fulfillingOperationName).toBe("Eni Restaurant Kitchen (Cross-Op)");
    expect(grillAttr?.recognizedSales).toBe(18_000);
  });

  it("handles VIP variants: mixed tender, partial payment, one guest paying two shares, re-split block, refunds, shift close & day close", () => {
    let state = buildEniStoresVipReadyState(ENI_META);
    const vipBill = state.bills.find((b) => b.totalDue === 360_000)!;
    const personalBill = state.bills.find((b) => b.totalDue === 24_000)!;
    const emmPersonalAlloc = state.allocations.find((a) => a.billId === personalBill.id)!;
    const vipAllocs = state.allocations.filter((a) => a.billId === vipBill.id);
    const emmVipAlloc = vipAllocs.find((a) => a.payerName === "Emmanuel")!;
    const chidiAlloc = vipAllocs.find((a) => a.payerName === "Chidi")!;
    const ucheAlloc = vipAllocs.find((a) => a.payerName === "Uche")!;
    const damiAlloc = vipAllocs.find((a) => a.payerName === "Damilola")!;
    const tobiAlloc = vipAllocs.find((a) => a.payerName === "Tobi")!;
    const kemiAlloc = vipAllocs.find((a) => a.payerName === "Kemi")!;

    // Variant 5: Emmanuel pays personal tab in cash (₦24k) and his VIP share split ₦25k cash + ₦35k simulated card
    state = recordPayment(state, {
      idempotencyKey: "p_emm_personal",
      billId: personalBill.id,
      allocationId: emmPersonalAlloc.id,
      method: "cash",
      amount: 24_000,
      staffId: "stf_cashier",
    }).state;
    state = recordPayment(state, {
      idempotencyKey: "p_emm_vip_cash",
      billId: vipBill.id,
      allocationId: emmVipAlloc.id,
      method: "cash",
      amount: 25_000,
      staffId: "stf_cashier",
    }).state;
    // Variant 9: Partial payment keeps allocation & bill open
    expect(state.allocations.find((a) => a.id === emmVipAlloc.id)?.status).toBe("partially_paid");
    expect(state.bills.find((b) => b.id === vipBill.id)?.status).toBe("partially_paid");

    // Variant 10: Attempting to re-split a partially settled bill is rejected
    expect(() =>
      splitBill(state, {
        billId: vipBill.id,
        mode: "equal",
        payerNames: ["A", "B"],
        staffId: "stf_cashier",
      }),
    ).toThrow(ServeDomainError);

    // Finish Emmanuel's VIP share electronically
    state = recordPayment(state, {
      idempotencyKey: "p_emm_vip_card",
      billId: vipBill.id,
      allocationId: emmVipAlloc.id,
      method: "card_simulated",
      amount: 35_000,
      staffId: "stf_cashier",
    }).state;

    // Variant 4: Chidi pays both Chidi's and Uche's shares
    state = recordPayment(state, {
      idempotencyKey: "p_chidi_own",
      billId: vipBill.id,
      allocationId: chidiAlloc.id,
      method: "transfer_simulated",
      amount: 60_000,
      payerName: "Chidi",
      staffId: "stf_cashier",
    }).state;
    state = recordPayment(state, {
      idempotencyKey: "p_chidi_for_uche",
      billId: vipBill.id,
      allocationId: ucheAlloc.id,
      method: "transfer_simulated",
      amount: 60_000,
      payerName: "Chidi (for Uche)",
      staffId: "stf_cashier",
    }).state;

    // Remaining 3 guests pay
    for (const [idx, alloc] of [damiAlloc, tobiAlloc, kemiAlloc].entries()) {
      state = recordPayment(state, {
        idempotencyKey: `p_rest_${idx}`,
        billId: vipBill.id,
        allocationId: alloc.id,
        method: idx === 0 ? "cash" : "card_simulated",
        amount: 60_000,
        staffId: "stf_cashier",
      }).state;
    }

    // All bills settled, sessions can now close cleanly
    expect(state.bills.every((b) => b.status === "settled")).toBe(true);
    for (const ses of state.sessions) {
      state = closeGuestSession(state, { sessionId: ses.id, staffId: "stf_cashier" });
    }

    // Reconcile register shift: float 50,000 + cash (24,000 + 25,000 + 60,000 = 109,000) = 159,000
    const shift = state.shifts[0]!;
    expect(shift.expectedCash).toBe(159_000);
    state = closeRegisterShift(state, {
      shiftId: shift.id,
      countedCash: 158_500,
      notes: "₦500 coin shortage noted",
      staffId: "stf_cashier",
    });
    expect(state.shifts[0]?.cashVariance).toBe(-500);

    // Finance summary & day close
    const fin = computeFinanceSummary(state);
    expect(fin.netRecognizedSales).toBe(384_000);
    expect(fin.cashCollections).toBe(109_000);
    expect(fin.simulatedCardCollections + fin.simulatedTransferCollections).toBe(275_000);
    expect(fin.totalCollections).toBe(384_000);
    expect(fin.outstandingReceivables).toBe(0);
    expect(fin.registerCashVarianceTotal).toBe(-500);

    // Refund with audit trail
    const lastPay = state.payments[0]!;
    state = recordRefund(state, {
      idempotencyKey: "rfd_1",
      paymentId: lastPay.id,
      amount: 10_000,
      reason: "Overcharge dispute credit",
      staffId: "stf_fm",
    });
    expect(computeFinanceSummary(state).refundsTotal).toBe(10_000);

    state = closeFinanceDay(state, { businessDate: "2026-12-01", staffId: "stf_fin" });
    expect(state.dayCloses).toHaveLength(1);
  });

  it("supports table move without duplicating charges, authorized tab merge, unavailable items and guest disputes", () => {
    let state = buildScenarioState("eni-stores", ENI_META);
    const sA = openGuestSession(state, {
      guestName: "Emmanuel",
      partySize: 1,
      tableId: "tbl_bar_01",
      serviceMode: "table",
      staffId: "stf_waiter",
    });
    state = sA.state;
    const oA = submitOrder(state, {
      idempotencyKey: "o_move_1",
      tabId: sA.tab.id,
      items: [
        { menuItemId: "mnu_heineken", quantity: 1 },
        { menuItemId: "mnu_peppersoup", quantity: 1 },
      ],
      staffId: "stf_waiter",
    });
    state = oA.state;

    // Variant 6: Unavailable item before prep removes it from charges
    const soupItem = state.orderItems.find((i) => i.menuItemId === "mnu_peppersoup")!;
    state = markOrderItemUnavailable(state, {
      orderItemId: soupItem.id,
      reason: "Out of goat meat",
      alsoDisableMenu: true,
      staffId: "stf_chef",
    });
    expect(computeFinanceSummary(state).netRecognizedSales).toBe(6_000);

    // Move table -> charges remain exactly ₦6,000
    state = moveGuestTable(state, {
      sessionId: sA.session.id,
      toTableId: "tbl_bar_02",
      staffId: "stf_waiter",
    });
    expect(computeFinanceSummary(state).netRecognizedSales).toBe(6_000);
    expect(state.tables.find((t) => t.id === "tbl_bar_01")?.status).toBe("available");
    expect(state.tables.find((t) => t.id === "tbl_bar_02")?.activeSessionId).toBe(sA.session.id);

    // Variant 3: Authorized merge of personal tab into VIP tab without duplicating revenue
    const sVip = openGuestSession(state, {
      guestName: "VIP Table 04",
      partySize: 6,
      tableId: "tbl_vip_04",
      serviceMode: "vip",
      staffId: "stf_waiter",
    });
    state = linkGuestToVipSession(sVip.state, {
      originalSessionId: sA.session.id,
      vipSessionId: sVip.session.id,
      staffId: "stf_waiter",
    });
    state = mergeTabsAuthorized(state, {
      sourceTabId: sA.tab.id,
      targetTabId: sVip.tab.id,
      reason: "Guest requested combined settlement",
      staffId: "stf_fm",
    });
    expect(computeFinanceSummary(state).netRecognizedSales).toBe(6_000);
    expect(state.tabs.find((t) => t.id === sA.tab.id)?.status).toBe("merged");

    // Variant 8: Charge dispute complaint logged
    state = logComplaint(state, {
      sessionId: sVip.session.id,
      guestName: "Emmanuel",
      category: "charge_dispute",
      summary: "Questioned bottle quantity",
      staffId: "stf_waiter",
    });
    expect(state.complaints).toHaveLength(1);

    // Add custom menu item works in setup
    state = addMenuItem(state, {
      name: "Suya Skewers",
      category: "food",
      price: 5_500,
      stationId: "stn_grill",
      staffId: "stf_gm",
    });
    expect(state.menu.some((m) => m.name === "Suya Skewers")).toBe(true);
  });

  it("exposes direct unauthenticated Serve simulator routes isolated under sim_eni_serve", () => {
    expect(SERVE_SIMULATOR_META.operationId).toBe("sim_eni_serve");
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/serve").at(-1)?.routeId).toBe("/serve/");
    for (const slug of [
      "floor",
      "bar",
      "kitchen",
      "cashier",
      "floor-manager",
      "inventory",
      "manager",
      "finance",
      "setup",
    ]) {
      expect(router.matchRoutes(`/serve/${slug}`).at(-1)?.routeId).toBe("/serve/$workspace");
    }
  });
});