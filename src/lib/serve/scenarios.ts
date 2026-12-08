import { generateBillForTab, openRegisterShift, splitBill } from "./billing-ops";
import { SERVE_ROLES } from "./permissions";
import { linkGuestToVipSession, openGuestSession, progressTicket, submitOrder } from "./service-ops";
import type {
  ScenarioId,
  ServeContextMeta,
  ServeMenuItem,
  ServeRole,
  ServeStaffMember,
  ServeState,
  ServeStation,
  ServeTable,
  ServeZone,
  StockItem,
  StockLocation,
} from "./types";

function makeStaff(
  operationId: string,
  roster: { id: string; name: string; role: ServeRole; stationIds?: string[]; zoneIds?: string[] }[],
): ServeStaffMember[] {
  return roster.map((r) => {
    const meta = SERVE_ROLES[r.role];
    return {
      id: r.id,
      name: r.name,
      role: r.role,
      operationIds: [operationId],
      stationIds: r.stationIds ?? [],
      zoneIds: r.zoneIds ?? [],
      maxDiscountPct: meta.defaultMaxDiscountPct,
      maxVoidAmount: meta.defaultMaxVoidAmount,
      maxRefundAmount: meta.defaultMaxRefundAmount,
      active: true,
    };
  });
}

export function createEmptyServeState(meta: ServeContextMeta, ownerName = "Operation Owner"): ServeState {
  const defaultStaff: ServeStaffMember[] = makeStaff(meta.operationId, [
    { id: "stf_gm", name: ownerName, role: "general_manager" },
    { id: "stf_waiter", name: "Floor Server", role: "waiter" },
    { id: "stf_bar", name: "Bar Operator", role: "bartender" },
    { id: "stf_chef", name: "Head Chef", role: "chef" },
    { id: "stf_cashier", name: "Lead Cashier", role: "cashier" },
    { id: "stf_fm", name: "Floor Manager", role: "floor_manager" },
    { id: "stf_inv", name: "Inventory Manager", role: "inventory_manager" },
    { id: "stf_fin", name: "Finance Officer", role: "accountant" },
  ]);
  return {
    version: 1,
    meta,
    scenarioTag: null,
    activeStaffId: meta.merchant ? "" : "stf_gm",
    policy: {
      maxManagerDiscountPct: 15,
      maxGmDiscountPct: 50,
      maxManagerRefundAmount: 50_000,
      maxGmRefundAmount: 500_000,
      deductInventoryOn: "served",
    },
    zones: [],
    tables: [],
    stations: [],
    registers: meta.merchant ? [] : [{ id: "reg_main", name: "Main Register 01", stationId: null, activeShiftId: null }],
    staff: meta.merchant ? [] : defaultStaff,
    menu: [],
    sessions: [],
    tabs: [],
    orders: [],
    orderItems: [],
    tickets: [],
    bills: [],
    allocations: [],
    payments: [],
    refunds: [],
    shifts: [],
    stockLocations: meta.merchant ? [] : [
      {
        id: "sloc_main",
        name: "Main Store",
        kind: "central_stockroom",
        ownerEntity: meta.businessName,
        operationId: meta.operationId,
      },
    ],
    stockItems: [],
    stockMovements: [],
    stockTransfers: [],
    stockReceipts: [],
    procurements: [],
    approvals: [],
    complaints: [],
    handovers: [],
    financeAdjustments: [],
    dayCloses: [],
    audit: [],
  };
}

export function buildScenarioState(
  scenario: ScenarioId,
  meta: ServeContextMeta,
): ServeState {
  const base = createEmptyServeState(meta);
  const opId = meta.operationId;

  if (scenario === "eni-stores") {
    const zones: ServeZone[] = [
      { id: "zn_bar", name: "Main Bar & Lounge", kind: "lounge", operationId: opId, active: true },
      { id: "zn_vip", name: "VIP Section (Bar & Lounge)", kind: "vip", operationId: opId, active: true },
      { id: "zn_dining", name: "Restaurant Dining", kind: "dining", operationId: opId, active: true },
    ];
    const tables: ServeTable[] = [
      { id: "tbl_bar_01", name: "Bar Table 01", zoneId: "zn_bar", seats: 4, status: "available", activeSessionId: null },
      { id: "tbl_bar_02", name: "Bar Table 02", zoneId: "zn_bar", seats: 4, status: "available", activeSessionId: null },
      { id: "tbl_lng_03", name: "Lounge 03", zoneId: "zn_bar", seats: 6, status: "available", activeSessionId: null },
      { id: "tbl_vip_04", name: "VIP Table 04", zoneId: "zn_vip", seats: 6, status: "available", activeSessionId: null },
      { id: "tbl_vip_05", name: "VIP Table 05", zoneId: "zn_vip", seats: 8, status: "available", activeSessionId: null },
      { id: "tbl_din_01", name: "Dining Table 01", zoneId: "zn_dining", seats: 4, status: "available", activeSessionId: null },
    ];
    const stations: ServeStation[] = [
      { id: "stn_bar", name: "Main Bar Station", kind: "bar", operationId: opId, operationName: "Eni Bar & Lounge (Sample)" },
      { id: "stn_vip_bar", name: "VIP Bottle Pass", kind: "bar", operationId: opId, operationName: "Eni Bar & Lounge (Sample)" },
      { id: "stn_grill", name: "Grill Station", kind: "grill", operationId: opId, operationName: "Eni Restaurant Kitchen (Cross-Op)" },
      { id: "stn_kitchen", name: "Main Kitchen", kind: "kitchen", operationId: opId, operationName: "Eni Restaurant Kitchen (Cross-Op)" },
    ];
    const stockLocations: StockLocation[] = [
      { id: "sloc_central", name: "Eni Central Stockroom", kind: "central_stockroom", ownerEntity: "Eni Stores Ltd (Fictional)", operationId: null },
      { id: "sloc_bar", name: "Bar & Lounge Store", kind: "bar_store", ownerEntity: "Eni Stores Ltd (Fictional)", operationId: opId },
      { id: "sloc_kitchen", name: "Restaurant Kitchen Store", kind: "kitchen_store", ownerEntity: "Eni Stores Ltd (Fictional)", operationId: opId },
    ];
    const stockItems: StockItem[] = [
      {
        id: "stk_heineken",
        sku: "DRK-HEI-600",
        name: "Heineken Lager (600ml)",
        unit: "unit",
        unitCost: 2_200,
        reorderLevel: 24,
        defaultLocationId: "sloc_bar",
        balances: { sloc_central: 96, sloc_bar: 36, sloc_kitchen: 0 },
      },
      {
        id: "stk_croaker",
        sku: "FOD-CRK-01",
        name: "Fresh Croaker Fish (Portion)",
        unit: "portion",
        unitCost: 7_500,
        reorderLevel: 10,
        defaultLocationId: "sloc_kitchen",
        balances: { sloc_central: 20, sloc_bar: 0, sloc_kitchen: 18 },
      },
      {
        id: "stk_hennessy",
        sku: "SPR-HEN-750",
        name: "Hennessy VSOP 750ml",
        unit: "ml",
        bottleSizeMl: 750,
        unitCost: 110,
        reorderLevel: 1_500,
        defaultLocationId: "sloc_bar",
        balances: { sloc_central: 6_000, sloc_bar: 2_250, sloc_kitchen: 0 },
      },
      {
        id: "stk_champagne",
        sku: "VIP-CHP-750",
        name: "Moet Imperial Brut 750ml",
        unit: "unit",
        unitCost: 68_000,
        reorderLevel: 6,
        defaultLocationId: "sloc_bar",
        balances: { sloc_central: 18, sloc_bar: 10, sloc_kitchen: 0 },
      },
      {
        id: "stk_platter",
        sku: "FOD-PLT-VIP",
        name: "VIP Grill & Suya Platter Mix",
        unit: "portion",
        unitCost: 14_000,
        reorderLevel: 8,
        defaultLocationId: "sloc_kitchen",
        balances: { sloc_central: 15, sloc_bar: 0, sloc_kitchen: 12 },
      },
      {
        id: "stk_peppersoup",
        sku: "FOD-PSP-01",
        name: "Goat Meat Pepper Soup Pack",
        unit: "portion",
        unitCost: 3_600,
        reorderLevel: 10,
        defaultLocationId: "sloc_kitchen",
        balances: { sloc_central: 20, sloc_bar: 0, sloc_kitchen: 16 },
      },
    ];
    const menu: ServeMenuItem[] = [
      {
        id: "mnu_heineken",
        name: "Heineken",
        category: "drink",
        price: 6_000,
        stationId: "stn_bar",
        sellingOperationId: opId,
        sellingOperationName: "Eni Bar & Lounge (Sample)",
        fulfillingOperationName: "Eni Bar & Lounge (Sample)",
        available: true,
        stockItemId: "stk_heineken",
        portionMl: null,
        recipe: [],
        costEstimate: 2_200,
        modifiers: ["Chilled", "With glass", "Room temp"],
      },
      {
        id: "mnu_grilled_fish",
        name: "Grilled Fish",
        category: "food",
        price: 18_000,
        stationId: "stn_grill",
        sellingOperationId: opId,
        sellingOperationName: "Eni Bar & Lounge (Sample)",
        fulfillingOperationName: "Eni Restaurant Kitchen (Cross-Op)",
        available: true,
        stockItemId: null,
        portionMl: null,
        recipe: [{ stockItemId: "stk_croaker", quantity: 1 }],
        costEstimate: 7_500,
        modifiers: ["Extra spicy", "No pepper", "Bole side", "Yam chips"],
      },
      {
        id: "mnu_hen_single",
        name: "Hennessy Single (45 ml)",
        category: "spirit_pour",
        price: 12_000,
        stationId: "stn_bar",
        sellingOperationId: opId,
        sellingOperationName: "Eni Bar & Lounge (Sample)",
        fulfillingOperationName: "Eni Bar & Lounge (Sample)",
        available: true,
        stockItemId: "stk_hennessy",
        portionMl: 45,
        recipe: [],
        costEstimate: 4_950,
        modifiers: ["Neat", "On the rocks", "With cola"],
      },
      {
        id: "mnu_hen_double",
        name: "Hennessy Double (90 ml)",
        category: "spirit_pour",
        price: 24_000,
        stationId: "stn_bar",
        sellingOperationId: opId,
        sellingOperationName: "Eni Bar & Lounge (Sample)",
        fulfillingOperationName: "Eni Bar & Lounge (Sample)",
        available: true,
        stockItemId: "stk_hennessy",
        portionMl: 90,
        recipe: [],
        costEstimate: 9_900,
        modifiers: ["Neat", "On the rocks"],
      },
      {
        id: "mnu_vip_bottle_pkg",
        name: "VIP Champagne & Hennessy Table Service",
        category: "bottle",
        price: 180_000,
        stationId: "stn_vip_bar",
        sellingOperationId: opId,
        sellingOperationName: "Eni Bar & Lounge (Sample)",
        fulfillingOperationName: "Eni Bar & Lounge (Sample)",
        available: true,
        stockItemId: null,
        portionMl: null,
        recipe: [
          { stockItemId: "stk_champagne", quantity: 1 },
          { stockItemId: "stk_hennessy", quantity: 750 },
        ],
        costEstimate: 150_500,
        modifiers: ["Sparklers", "Ice bucket", "VIP mixers"],
      },
      {
        id: "mnu_vip_platter",
        name: "VIP Grill Platter",
        category: "food",
        price: 36_000,
        stationId: "stn_grill",
        sellingOperationId: opId,
        sellingOperationName: "Eni Bar & Lounge (Sample)",
        fulfillingOperationName: "Eni Restaurant Kitchen (Cross-Op)",
        available: true,
        stockItemId: null,
        portionMl: null,
        recipe: [{ stockItemId: "stk_platter", quantity: 1 }],
        costEstimate: 14_000,
        modifiers: ["Extra pepper sauce", "Share plates x6"],
      },
      {
        id: "mnu_peppersoup",
        name: "Goat Meat Pepper Soup",
        category: "food",
        price: 9_500,
        stationId: "stn_kitchen",
        sellingOperationId: opId,
        sellingOperationName: "Eni Bar & Lounge (Sample)",
        fulfillingOperationName: "Eni Restaurant Kitchen (Cross-Op)",
        available: true,
        stockItemId: null,
        portionMl: null,
        recipe: [{ stockItemId: "stk_peppersoup", quantity: 1 }],
        costEstimate: 3_600,
        modifiers: ["Mild", "Extra hot"],
      },
    ];
    const staff = makeStaff(opId, [
      { id: "stf_waiter", name: "Iniobong Akpan", role: "waiter", zoneIds: ["zn_bar", "zn_vip"] },
      { id: "stf_bar", name: "Kufre Udoh", role: "bartender", stationIds: ["stn_bar", "stn_vip_bar"] },
      { id: "stf_chef", name: "Chef Ekaette", role: "chef", stationIds: ["stn_grill", "stn_kitchen"] },
      { id: "stf_cashier", name: "Nsikan Essien", role: "cashier" },
      { id: "stf_fm", name: "Ubong Effiong", role: "floor_manager", zoneIds: ["zn_bar", "zn_vip", "zn_dining"] },
      { id: "stf_inv", name: "Eno Ekpo", role: "inventory_manager" },
      { id: "stf_gm", name: "Idara Obot", role: "general_manager" },
      { id: "stf_fin", name: "Bassey Okon", role: "accountant" },
    ]);
    return {
      ...base,
      scenarioTag: "eni-stores",
      activeStaffId: "stf_waiter",
      zones,
      tables,
      stations,
      registers: [
        { id: "reg_bar", name: "Main Bar Register 01", stationId: "stn_bar", activeShiftId: null },
        { id: "reg_vip", name: "VIP Cashier Desk", stationId: "stn_vip_bar", activeShiftId: null },
      ],
      staff,
      menu,
      stockLocations,
      stockItems,
    };
  }

  if (scenario === "club-uranium") {
    const zones: ServeZone[] = [
      { id: "zn_floor", name: "Main Dance Floor", kind: "bar", operationId: opId, active: true },
      { id: "zn_vip_deck", name: "VIP Deck", kind: "vip", operationId: opId, active: true },
    ];
    const tables: ServeTable[] = [
      { id: "tbl_booth_1", name: "VIP Booth 01", zoneId: "zn_vip_deck", seats: 8, status: "available", activeSessionId: null },
      { id: "tbl_booth_2", name: "VIP Booth 02", zoneId: "zn_vip_deck", seats: 6, status: "available", activeSessionId: null },
      { id: "tbl_bar_high_1", name: "High Top 01", zoneId: "zn_floor", seats: 4, status: "available", activeSessionId: null },
    ];
    const stations: ServeStation[] = [
      { id: "stn_club_bar", name: "Main Nightclub Bar", kind: "bar", operationId: opId, operationName: "Club Uranium (Sample)" },
      { id: "stn_bottle_pass", name: "VIP Bottle Pass", kind: "bar", operationId: opId, operationName: "Club Uranium (Sample)" },
    ];
    const stockLocations: StockLocation[] = [
      { id: "sloc_club_store", name: "Club Uranium Cellar", kind: "central_stockroom", ownerEntity: "Club Uranium (Fictional)", operationId: opId },
      { id: "sloc_club_bar", name: "Main Bar Well", kind: "bar_store", ownerEntity: "Club Uranium (Fictional)", operationId: opId },
    ];
    const stockItems: StockItem[] = [
      {
        id: "stk_vodka",
        sku: "CLB-VDK-750",
        name: "Belvedere Vodka 750ml",
        unit: "ml",
        bottleSizeMl: 750,
        unitCost: 95,
        reorderLevel: 1_500,
        defaultLocationId: "sloc_club_bar",
        balances: { sloc_club_store: 7_500, sloc_club_bar: 3_000 },
      },
      {
        id: "stk_energy",
        sku: "CLB-MIX-01",
        name: "Energy Mixer Can",
        unit: "unit",
        unitCost: 1_200,
        reorderLevel: 24,
        defaultLocationId: "sloc_club_bar",
        balances: { sloc_club_store: 120, sloc_club_bar: 48 },
      },
    ];
    const menu: ServeMenuItem[] = [
      {
        id: "mnu_vdk_45",
        name: "Vodka Single (45 ml)",
        category: "spirit_pour",
        price: 9_000,
        stationId: "stn_club_bar",
        sellingOperationId: opId,
        sellingOperationName: "Club Uranium (Sample)",
        fulfillingOperationName: "Club Uranium (Sample)",
        available: true,
        stockItemId: "stk_vodka",
        portionMl: 45,
        recipe: [],
        costEstimate: 4_275,
        modifiers: ["Cranberry", "Red Bull", "Ice"],
      },
      {
        id: "mnu_vdk_90",
        name: "Vodka Double (90 ml)",
        category: "spirit_pour",
        price: 17_500,
        stationId: "stn_club_bar",
        sellingOperationId: opId,
        sellingOperationName: "Club Uranium (Sample)",
        fulfillingOperationName: "Club Uranium (Sample)",
        available: true,
        stockItemId: "stk_vodka",
        portionMl: 90,
        recipe: [],
        costEstimate: 8_550,
        modifiers: ["Red Bull", "Lime"],
      },
      {
        id: "mnu_vdk_btl",
        name: "VIP Vodka Bottle + 4 Mixers",
        category: "bottle",
        price: 165_000,
        stationId: "stn_bottle_pass",
        sellingOperationId: opId,
        sellingOperationName: "Club Uranium (Sample)",
        fulfillingOperationName: "Club Uranium (Sample)",
        available: true,
        stockItemId: null,
        portionMl: null,
        recipe: [
          { stockItemId: "stk_vodka", quantity: 750 },
          { stockItemId: "stk_energy", quantity: 4 },
        ],
        costEstimate: 76_050,
        modifiers: ["Sparkler parade", "Chilled bucket"],
      },
    ];
    const staff = makeStaff(opId, [
      { id: "stf_waiter", name: "Mfoniso Host", role: "waiter", zoneIds: ["zn_vip_deck"] },
      { id: "stf_bar", name: "Edidiong Bar", role: "bartender", stationIds: ["stn_club_bar", "stn_bottle_pass"] },
      { id: "stf_chef", name: "Snack Pass", role: "chef" },
      { id: "stf_cashier", name: "Itoro Desk", role: "cashier" },
      { id: "stf_fm", name: "Anietie Floor Mgr", role: "floor_manager" },
      { id: "stf_inv", name: "Nsikak Cellar", role: "inventory_manager" },
      { id: "stf_gm", name: "Uduak GM", role: "general_manager" },
      { id: "stf_fin", name: "Ofonime Finance", role: "accountant" },
    ]);
    return {
      ...base,
      scenarioTag: "club-uranium",
      activeStaffId: "stf_bar",
      zones,
      tables,
      stations,
      registers: [{ id: "reg_club", name: "Club Cashier 01", stationId: "stn_club_bar", activeShiftId: null }],
      staff,
      menu,
      stockLocations,
      stockItems,
    };
  }

  // single-restaurant
  const zones: ServeZone[] = [
    { id: "zn_main", name: "Main Dining Room", kind: "dining", operationId: opId, active: true },
    { id: "zn_patio", name: "Garden Patio", kind: "outdoor", operationId: opId, active: true },
  ];
  const tables: ServeTable[] = [
    { id: "tbl_01", name: "Table 01", zoneId: "zn_main", seats: 2, status: "available", activeSessionId: null },
    { id: "tbl_02", name: "Table 02", zoneId: "zn_main", seats: 4, status: "available", activeSessionId: null },
    { id: "tbl_03", name: "Table 03", zoneId: "zn_main", seats: 6, status: "available", activeSessionId: null },
    { id: "tbl_04", name: "Patio 01", zoneId: "zn_patio", seats: 4, status: "available", activeSessionId: null },
  ];
  const stations: ServeStation[] = [
    { id: "stn_hot", name: "Hot Kitchen", kind: "kitchen", operationId: opId, operationName: meta.operationName },
    { id: "stn_drink", name: "Dining Bar", kind: "bar", operationId: opId, operationName: meta.operationName },
  ];
  const stockLocations: StockLocation[] = [
    { id: "sloc_pantry", name: "Kitchen Pantry", kind: "kitchen_store", ownerEntity: meta.businessName, operationId: opId },
    { id: "sloc_drink", name: "Beverage Store", kind: "bar_store", ownerEntity: meta.businessName, operationId: opId },
  ];
  const stockItems: StockItem[] = [
    {
      id: "stk_jollof",
      sku: "RST-JLF-01",
      name: "Smoky Jollof & Chicken Pack",
      unit: "portion",
      unitCost: 3_200,
      reorderLevel: 12,
      defaultLocationId: "sloc_pantry",
      balances: { sloc_pantry: 30, sloc_drink: 0 },
    },
    {
      id: "stk_chapman",
      sku: "RST-CHP-01",
      name: "Chapman Pitcher Base",
      unit: "portion",
      unitCost: 1_100,
      reorderLevel: 15,
      defaultLocationId: "sloc_drink",
      balances: { sloc_pantry: 0, sloc_drink: 40 },
    },
  ];
  const menu: ServeMenuItem[] = [
    {
      id: "mnu_jollof",
      name: "Smoky Jollof & Grilled Chicken",
      category: "food",
      price: 8_500,
      stationId: "stn_hot",
      sellingOperationId: opId,
      sellingOperationName: meta.operationName,
      fulfillingOperationName: meta.operationName,
      available: true,
      stockItemId: null,
      portionMl: null,
      recipe: [{ stockItemId: "stk_jollof", quantity: 1 }],
      costEstimate: 3_200,
      modifiers: ["Extra plantain", "Coleslaw", "Spicy"],
    },
    {
      id: "mnu_chapman",
      name: "House Chapman",
      category: "drink",
      price: 3_500,
      stationId: "stn_drink",
      sellingOperationId: opId,
      sellingOperationName: meta.operationName,
      fulfillingOperationName: meta.operationName,
      available: true,
      stockItemId: null,
      portionMl: null,
      recipe: [{ stockItemId: "stk_chapman", quantity: 1 }],
      costEstimate: 1_100,
      modifiers: ["Less ice", "Extra cucumber"],
    },
  ];
  const staff = makeStaff(opId, [
    { id: "stf_waiter", name: "Adaeze Server", role: "waiter", zoneIds: ["zn_main", "zn_patio"] },
    { id: "stf_bar", name: "Tunde Drinks", role: "bartender", stationIds: ["stn_drink"] },
    { id: "stf_chef", name: "Chef Chinedu", role: "chef", stationIds: ["stn_hot"] },
    { id: "stf_cashier", name: "Blessing Cashier", role: "cashier" },
    { id: "stf_fm", name: "Sadiq Floor Mgr", role: "floor_manager" },
    { id: "stf_inv", name: "Grace Inventory", role: "inventory_manager" },
    { id: "stf_gm", name: "Ngozi GM", role: "general_manager" },
    { id: "stf_fin", name: "Femi Finance", role: "accountant" },
  ]);
  return {
    ...base,
    scenarioTag: "single-restaurant",
    activeStaffId: "stf_waiter",
    zones,
    tables,
    stations,
    registers: [{ id: "reg_main", name: "Dining Register 01", stationId: null, activeShiftId: null }],
    staff,
    menu,
    stockLocations,
    stockItems,
  };
}

/**
 * Seeds the mandatory Eni Stores VIP journey through the actual domain functions:
 * - Opens Cashier register shift with ₦50,000 float
 * - Step 1: Emmanuel orders Heineken (₦6,000 -> Bar) + Grilled Fish (₦18,000 -> Kitchen) = ₦24,000
 * - Step 2: Emmanuel moves to VIP Table 04 joining 5 friends (personal ₦24,000 tab kept separate)
 * - Step 3: VIP Table 04 group orders 2x VIP Table Service (₦360,000), fulfilled & served
 * - Step 4: VIP bill split equally 6 ways (₦60,000 each); Emmanuel owes ₦24,000 + ₦60,000 = ₦84,000; total = ₦384,000.
 */
export function buildEniStoresVipReadyState(meta: ServeContextMeta): ServeState {
  let state = buildScenarioState("eni-stores", meta);
  state = openRegisterShift(state, {
    registerId: "reg_vip",
    openingFloat: 50_000,
    notes: "Evening VIP service shift",
    staffId: "stf_cashier",
  }).state;

  const emmOpen = openGuestSession(state, {
    guestName: "Emmanuel",
    partySize: 1,
    tableId: "tbl_bar_01",
    serviceMode: "table",
    tabLabel: "Bar Table 01 · Emmanuel (Personal)",
    staffId: "stf_waiter",
  });
  state = emmOpen.state;

  const emmOrder = submitOrder(state, {
    idempotencyKey: "eni_vip_step1_emmanuel",
    tabId: emmOpen.tab.id,
    items: [
      { menuItemId: "mnu_heineken", quantity: 1, modifiers: ["Chilled"] },
      { menuItemId: "mnu_grilled_fish", quantity: 1, modifiers: ["Extra spicy"] },
    ],
    notes: "Bar starter order",
    staffId: "stf_waiter",
  });
  state = emmOrder.state;
  for (const tkt of emmOrder.tickets) {
    const operator = tkt.stationKind === "bar" ? "stf_bar" : "stf_chef";
    state = progressTicket(state, { ticketId: tkt.id, nextStatus: "preparing", staffId: operator });
    state = progressTicket(state, { ticketId: tkt.id, nextStatus: "ready", staffId: operator });
    state = progressTicket(state, { ticketId: tkt.id, nextStatus: "handed_over", staffId: "stf_waiter" });
  }
  state = generateBillForTab(state, {
    tabId: emmOpen.tab.id,
    label: "Emmanuel · Personal Bar Tab",
    staffId: "stf_cashier",
  }).state;

  const vipOpen = openGuestSession(state, {
    guestName: "VIP Table 04 Group",
    partySize: 6,
    tableId: "tbl_vip_04",
    serviceMode: "vip",
    tabLabel: "VIP Table 04 · Group Tab",
    staffId: "stf_waiter",
  });
  state = vipOpen.state;
  state = linkGuestToVipSession(state, {
    originalSessionId: emmOpen.session.id,
    vipSessionId: vipOpen.session.id,
    note: "Emmanuel moved to VIP Table 04; earlier ₦24,000 bar tab preserved separately",
    staffId: "stf_waiter",
  });

  const vipOrder = submitOrder(state, {
    idempotencyKey: "eni_vip_step3_group",
    tabId: vipOpen.tab.id,
    items: [{ menuItemId: "mnu_vip_bottle_pkg", quantity: 2, modifiers: ["Sparklers", "Ice bucket"] }],
    notes: "VIP Table 04 bottle service",
    staffId: "stf_waiter",
  });
  state = vipOrder.state;
  for (const tkt of vipOrder.tickets) {
    state = progressTicket(state, { ticketId: tkt.id, nextStatus: "preparing", staffId: "stf_bar" });
    state = progressTicket(state, { ticketId: tkt.id, nextStatus: "ready", staffId: "stf_bar" });
    state = progressTicket(state, { ticketId: tkt.id, nextStatus: "handed_over", staffId: "stf_waiter" });
  }

  const vipBill = generateBillForTab(state, {
    tabId: vipOpen.tab.id,
    label: "VIP Table 04 · Group Bill",
    staffId: "stf_cashier",
  });
  state = vipBill.state;
  state = splitBill(state, {
    billId: vipBill.bill.id,
    mode: "equal",
    payerNames: ["Emmanuel", "Chidi", "Uche", "Damilola", "Tobi", "Kemi"],
    staffId: "stf_cashier",
  }).state;

  return { ...state, activeStaffId: "stf_cashier" };
}