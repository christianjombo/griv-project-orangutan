import {
  appendAudit,
  consumeInventoryForOrderItem,
  deriveOrderStatus,
  makeId,
  normalizeGuestKey,
  nowIso,
  refreshOpenBillsForTabs,
  requirePermission,
} from "./helpers";
import { SERVE_ROLES } from "./permissions";
import {
  ServeDomainError,
  type FulfillmentTicket,
  type GuestSession,
  type GuestTab,
  type MenuCategory,
  type PaymentMethod,
  type RecipeIngredient,
  type ServeMenuItem,
  type ServeOrder,
  type ServeOrderItem,
  type ServeRole,
  type ServeState,
  type ServiceMode,
  type StationKind,
  type TicketStatus,
  type ZoneKind,
} from "./types";

export function addZone(
  state: ServeState,
  input: { name: string; kind: ZoneKind; staffId?: string },
): ServeState {
  const actor = requirePermission(state, "setup.manage", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const name = input.name.trim();
  if (!name) throw new ServeDomainError("INVALID_INPUT", "Zone name is required.");
  const zone = {
    id: makeId("zn"),
    name,
    kind: input.kind,
    operationId: state.meta.operationId,
    active: true,
  };
  return {
    ...state,
    zones: [...state.zones, zone],
    audit: appendAudit(state, actor, "zone.create", "zone", zone.id, `Created zone ${name}`),
  };
}

export function addTable(
  state: ServeState,
  input: { name: string; zoneId: string; seats: number; staffId?: string },
): ServeState {
  const actor = requirePermission(state, "setup.manage", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const name = input.name.trim();
  if (!name) throw new ServeDomainError("INVALID_INPUT", "Table name is required.");
  if (!Number.isFinite(input.seats) || input.seats < 1 || input.seats > 40) {
    throw new ServeDomainError("INVALID_INPUT", "Seats must be between 1 and 40.");
  }
  if (!state.zones.some((z) => z.id === input.zoneId)) {
    throw new ServeDomainError("NOT_FOUND", "Select a valid zone.");
  }
  const table = {
    id: makeId("tbl"),
    name,
    zoneId: input.zoneId,
    seats: Math.round(input.seats),
    status: "available" as const,
    activeSessionId: null,
  };
  return {
    ...state,
    tables: [...state.tables, table],
    audit: appendAudit(state, actor, "table.create", "table", table.id, `Added table ${name}`),
  };
}

export function addStation(
  state: ServeState,
  input: { name: string; kind: StationKind; fulfillingOperationName?: string; staffId?: string },
): ServeState {
  const actor = requirePermission(state, "setup.manage", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const name = input.name.trim();
  if (!name) throw new ServeDomainError("INVALID_INPUT", "Station name is required.");
  const station = {
    id: makeId("stn"),
    name,
    kind: input.kind,
    operationId: state.meta.operationId,
    operationName: input.fulfillingOperationName?.trim() || state.meta.operationName,
  };
  return {
    ...state,
    stations: [...state.stations, station],
    audit: appendAudit(
      state,
      actor,
      "station.create",
      "station",
      station.id,
      `Added ${input.kind} station ${name}`,
    ),
  };
}

export function addMenuItem(
  state: ServeState,
  input: {
    name: string;
    category: MenuCategory;
    price: number;
    stationId: string;
    stockItemId?: string | null;
    portionMl?: number | null;
    recipe?: RecipeIngredient[];
    modifiers?: string[];
    staffId?: string;
  },
): ServeState {
  const actor = requirePermission(state, "setup.manage", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const name = input.name.trim();
  if (!name) throw new ServeDomainError("INVALID_INPUT", "Menu item name is required.");
  if (!Number.isFinite(input.price) || input.price <= 0) {
    throw new ServeDomainError("INVALID_INPUT", "Selling price must be greater than zero.");
  }
  const station = state.stations.find((s) => s.id === input.stationId);
  if (!station) throw new ServeDomainError("NOT_FOUND", "Select a valid fulfillment station.");

  const item: ServeMenuItem = {
    id: makeId("mnu"),
    name,
    category: input.category,
    price: Math.round(input.price),
    stationId: station.id,
    sellingOperationId: state.meta.operationId,
    sellingOperationName: state.meta.operationName,
    fulfillingOperationName: station.operationName,
    available: true,
    stockItemId: input.stockItemId ?? null,
    portionMl: input.portionMl ?? null,
    recipe: input.recipe ?? [],
    costEstimate: Math.round(input.price * 0.35),
    modifiers: input.modifiers ?? [],
  };
  return {
    ...state,
    menu: [...state.menu, item],
    audit: appendAudit(state, actor, "menu.create", "menu_item", item.id, `Added menu item ${name}`),
  };
}

export function updateMenuItemAvailability(
  state: ServeState,
  input: { menuItemId: string; available: boolean; reason?: string; staffId?: string },
): ServeState {
  const actor = requirePermission(state, "menu.availability", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const item = state.menu.find((m) => m.id === input.menuItemId);
  if (!item) throw new ServeDomainError("NOT_FOUND", "Menu item not found.");
  return {
    ...state,
    menu: state.menu.map((m) =>
      m.id === input.menuItemId ? { ...m, available: input.available } : m,
    ),
    audit: appendAudit(
      state,
      actor,
      "menu.availability",
      "menu_item",
      item.id,
      `Marked ${item.name} ${input.available ? "available" : "unavailable"}${input.reason ? `: ${input.reason}` : ""}`,
    ),
  };
}

export function updateMenuItemPrice(
  state: ServeState,
  input: { menuItemId: string; price: number; staffId?: string },
): ServeState {
  const actor = requirePermission(state, "menu.price_edit", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  if (!Number.isFinite(input.price) || input.price <= 0) {
    throw new ServeDomainError("INVALID_INPUT", "Price must be positive.");
  }
  const item = state.menu.find((m) => m.id === input.menuItemId);
  if (!item) throw new ServeDomainError("NOT_FOUND", "Menu item not found.");
  const nextPrice = Math.round(input.price);
  return {
    ...state,
    menu: state.menu.map((m) => (m.id === item.id ? { ...m, price: nextPrice } : m)),
    audit: appendAudit(
      state,
      actor,
      "menu.price_edit",
      "menu_item",
      item.id,
      `Updated ${item.name} price from ${item.price} to ${nextPrice}`,
    ),
  };
}

export function updateMenuItemRecipe(
  state: ServeState,
  input: {
    menuItemId: string;
    recipe: RecipeIngredient[];
    portionMl?: number | null;
    staffId?: string;
  },
): ServeState {
  const actor = requirePermission(state, "recipe.edit", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const item = state.menu.find((m) => m.id === input.menuItemId);
  if (!item) throw new ServeDomainError("NOT_FOUND", "Menu item not found.");
  return {
    ...state,
    menu: state.menu.map((m) =>
      m.id === item.id
        ? {
            ...m,
            recipe: input.recipe,
            ...(input.portionMl !== undefined ? { portionMl: input.portionMl } : {}),
          }
        : m,
    ),
    audit: appendAudit(
      state,
      actor,
      "recipe.edit",
      "menu_item",
      item.id,
      `Updated recipe/portion mapping for ${item.name}`,
    ),
  };
}

export function assignStaffMember(
  state: ServeState,
  input: {
    staffMemberId?: string;
    name: string;
    role: ServeRole;
    stationIds: string[];
    zoneIds: string[];
    maxDiscountPct?: number;
    staffId?: string;
  },
): ServeState {
  const actor = requirePermission(state, "staff.assign", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const name = input.name.trim();
  if (!name) throw new ServeDomainError("INVALID_INPUT", "Staff name is required.");
  const defaults = SERVE_ROLES[input.role];
  const id = input.staffMemberId ?? makeId("stf");
  const exists = state.staff.some((s) => s.id === id);
  const record = {
    id,
    name,
    role: input.role,
    operationIds: [state.meta.operationId],
    stationIds: input.stationIds,
    zoneIds: input.zoneIds,
    maxDiscountPct: input.maxDiscountPct ?? defaults.defaultMaxDiscountPct,
    maxVoidAmount: defaults.defaultMaxVoidAmount,
    maxRefundAmount: defaults.defaultMaxRefundAmount,
    active: true,
  };
  return {
    ...state,
    staff: exists ? state.staff.map((s) => (s.id === id ? record : s)) : [...state.staff, record],
    audit: appendAudit(
      state,
      actor,
      "staff.assign",
      "staff",
      id,
      `${exists ? "Updated" : "Assigned"} ${name} as ${defaults.label}`,
    ),
  };
}

export function openGuestSession(
  state: ServeState,
  input: {
    guestName: string;
    partySize: number;
    tableId: string | null;
    zoneId?: string | null;
    serviceMode: ServiceMode;
    tabLabel?: string;
    staffId?: string;
  },
): { state: ServeState; session: GuestSession; tab: GuestTab } {
  const actor = requirePermission(state, "session.open", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  if (state.meta.merchant && !state.serviceConfiguration?.modes.includes(input.serviceMode)) throw new ServeDomainError("SETUP_REQUIRED", "This service mode is not configured for this operation.");
  const guestName = input.guestName.trim() || "Walk-in Guest";
  if (!Number.isFinite(input.partySize) || input.partySize < 1 || input.partySize > 50) {
    throw new ServeDomainError("INVALID_INPUT", "Party size must be between 1 and 50.");
  }
  let resolvedZoneId = input.zoneId ?? null;
  if (input.tableId) {
    const table = state.tables.find((t) => t.id === input.tableId);
    if (!table) throw new ServeDomainError("NOT_FOUND", "Table not found.");
    if (table.activeSessionId) {
      throw new ServeDomainError("TABLE_OCCUPIED", `${table.name} already has an active session.`);
    }
    resolvedZoneId = table.zoneId;
  }
  const sessionId = makeId("ses");
  const tabId = makeId("tab");
  const tableName = input.tableId
    ? state.tables.find((t) => t.id === input.tableId)?.name ?? "Table"
    : input.serviceMode === "counter"
      ? "Bar Counter"
      : "Open Tab";
  const now = nowIso();
  const session: GuestSession = {
    id: sessionId,
    guestName,
    partySize: Math.round(input.partySize),
    tableId: input.tableId,
    zoneId: resolvedZoneId,
    serviceMode: input.serviceMode,
    waiterId: actor.id,
    status: "open",
    startedAt: now,
    closedAt: null,
    linkedSessionIds: [],
    transferHistory: [],
  };
  const tab: GuestTab = {
    id: tabId,
    sessionId,
    label: input.tabLabel?.trim() || `${tableName} · ${guestName}`,
    ownerGuestName: guestName,
    status: "open",
    mergedIntoTabId: null,
    transferredFromSessionId: null,
    createdAt: now,
    closedAt: null,
  };
  const nextState: ServeState = {
    ...state,
    tables: input.tableId
      ? state.tables.map((t) =>
          t.id === input.tableId ? { ...t, status: "occupied", activeSessionId: sessionId } : t,
        )
      : state.tables,
    sessions: [session, ...state.sessions],
    tabs: [tab, ...state.tabs],
    audit: appendAudit(
      state,
      actor,
      "session.open",
      "session",
      sessionId,
      `Opened ${input.serviceMode} session for ${guestName} (${tableName})`,
    ),
  };
  return { state: nextState, session, tab };
}

/**
 * Moves a guest session to a new table without duplicating, erasing, or altering
 * any existing tab charges.
 */
export function moveGuestTable(
  state: ServeState,
  input: { sessionId: string; toTableId: string; note?: string; staffId?: string },
): ServeState {
  const actor = requirePermission(state, "session.transfer", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const session = state.sessions.find((s) => s.id === input.sessionId);
  if (!session || session.status === "closed") {
    throw new ServeDomainError("NOT_FOUND", "Active session not found.");
  }
  const dest = state.tables.find((t) => t.id === input.toTableId);
  if (!dest) throw new ServeDomainError("NOT_FOUND", "Destination table not found.");
  if (dest.activeSessionId && dest.activeSessionId !== session.id) {
    throw new ServeDomainError("TABLE_OCCUPIED", `${dest.name} is already occupied.`);
  }
  const transfer = {
    at: nowIso(),
    fromTableId: session.tableId,
    toTableId: dest.id,
    fromZoneId: session.zoneId,
    toZoneId: dest.zoneId,
    byStaffId: actor.id,
    note: input.note?.trim() || `Moved to ${dest.name}`,
  };
  return {
    ...state,
    tables: state.tables.map((t) => {
      if (t.id === session.tableId) return { ...t, status: "available", activeSessionId: null };
      if (t.id === dest.id) return { ...t, status: "occupied", activeSessionId: session.id };
      return t;
    }),
    sessions: state.sessions.map((s) =>
      s.id === session.id
        ? {
            ...s,
            tableId: dest.id,
            zoneId: dest.zoneId,
            transferHistory: [...s.transferHistory, transfer],
          }
        : s,
    ),
    audit: appendAudit(
      state,
      actor,
      "session.move_table",
      "session",
      session.id,
      `Moved ${session.guestName} to ${dest.name} (existing tab preserved without duplication)`,
    ),
  };
}

/**
 * Links a guest who started at the bar/dining into a VIP group session while preserving
 * their earlier personal tab as a separate obligation (never erasing or auto-merging it).
 */
export function linkGuestToVipSession(
  state: ServeState,
  input: {
    originalSessionId: string;
    vipSessionId: string;
    note?: string;
    staffId?: string;
  },
): ServeState {
  const actor = requirePermission(state, "session.transfer", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const orig = state.sessions.find((s) => s.id === input.originalSessionId);
  const vip = state.sessions.find((s) => s.id === input.vipSessionId);
  if (!orig || !vip) throw new ServeDomainError("NOT_FOUND", "Session not found.");
  if (orig.id === vip.id) throw new ServeDomainError("INVALID_INPUT", "Cannot link a session to itself.");
  const transfer = {
    at: nowIso(),
    fromTableId: orig.tableId,
    toTableId: vip.tableId,
    fromZoneId: orig.zoneId,
    toZoneId: vip.zoneId,
    byStaffId: actor.id,
    note: input.note?.trim() || `Joined VIP session (${vip.guestName}); personal tab kept separate`,
  };
  return {
    ...state,
    tables: orig.tableId
      ? state.tables.map((t) =>
          t.id === orig.tableId ? { ...t, status: "available", activeSessionId: null } : t,
        )
      : state.tables,
    sessions: state.sessions.map((s) => {
      if (s.id === orig.id) {
        return {
          ...s,
          tableId: null,
          linkedSessionIds: Array.from(new Set([...s.linkedSessionIds, vip.id])),
          transferHistory: [...s.transferHistory, transfer],
        };
      }
      if (s.id === vip.id) {
        return {
          ...s,
          linkedSessionIds: Array.from(new Set([...s.linkedSessionIds, orig.id])),
        };
      }
      return s;
    }),
    audit: appendAudit(
      state,
      actor,
      "session.vip_link",
      "session",
      orig.id,
      `Linked ${orig.guestName}'s original tab to VIP session ${vip.guestName} without merging balances`,
    ),
  };
}

export function submitOrder(
  state: ServeState,
  input: {
    idempotencyKey: string;
    tabId: string;
    items: { menuItemId: string; quantity: number; modifiers?: string[]; notes?: string }[];
    notes?: string;
    staffId?: string;
  },
): { state: ServeState; order: ServeOrder; tickets: FulfillmentTicket[] } {
  const actor = requirePermission(state, "order.create", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const existing = state.orders.find((o) => o.idempotencyKey === input.idempotencyKey);
  if (existing) {
    return {
      state,
      order: existing,
      tickets: state.tickets.filter((t) => t.orderId === existing.id),
    };
  }
  const tab = state.tabs.find((t) => t.id === input.tabId);
  if (!tab || tab.status === "closed" || tab.status === "merged") {
    throw new ServeDomainError("TAB_CLOSED", "Cannot submit an order to a closed or merged tab.");
  }
  const session = state.sessions.find((s) => s.id === tab.sessionId);
  if (!session) throw new ServeDomainError("NOT_FOUND", "Session not found for tab.");
  if (input.items.length === 0) {
    throw new ServeDomainError("INVALID_INPUT", "Add at least one item before submitting.");
  }

  const orderId = makeId("ord");
  const now = nowIso();
  const newItems: ServeOrderItem[] = [];

  for (const line of input.items) {
    if (!Number.isFinite(line.quantity) || line.quantity < 1) {
      throw new ServeDomainError("INVALID_INPUT", "Item quantity must be at least 1.");
    }
    const menuItem = state.menu.find((m) => m.id === line.menuItemId);
    if (!menuItem) throw new ServeDomainError("NOT_FOUND", "Menu item not found.");
    if (!menuItem.available) {
      throw new ServeDomainError("ITEM_UNAVAILABLE", `${menuItem.name} is currently unavailable.`);
    }
    const station = state.stations.find((s) => s.id === menuItem.stationId);
    if (!station) {
      throw new ServeDomainError("NOT_FOUND", `No fulfillment station mapped for ${menuItem.name}.`);
    }
    const qty = Math.round(line.quantity);
    newItems.push({
      id: makeId("oi"),
      orderId,
      tabId: tab.id,
      menuItemId: menuItem.id,
      name: menuItem.name,
      quantity: qty,
      unitPrice: menuItem.price,
      lineTotal: menuItem.price * qty,
      modifiers: line.modifiers ?? [],
      notes: line.notes?.trim() ?? "",
      stationId: station.id,
      stationName: station.name,
      sellingOperationName: menuItem.sellingOperationName,
      fulfillingOperationName: menuItem.fulfillingOperationName,
      status: "queued",
      stockDeducted: false,
    });
  }

  const order: ServeOrder = {
    id: orderId,
    idempotencyKey: input.idempotencyKey,
    tabId: tab.id,
    sessionId: session.id,
    createdByStaffId: actor.id,
    sellingOperationId: state.meta.operationId,
    sellingOperationName: state.meta.operationName,
    status: "submitted",
    createdAt: now,
    notes: input.notes?.trim() ?? "",
  };

  const tableLabel = session.tableId
    ? state.tables.find((t) => t.id === session.tableId)?.name ?? "Table"
    : session.serviceMode === "counter"
      ? "Bar Counter"
      : "Open Tab";

  const byStation = new Map<string, ServeOrderItem[]>();
  for (const item of newItems) {
    const list = byStation.get(item.stationId) ?? [];
    list.push(item);
    byStation.set(item.stationId, list);
  }

  const tickets: FulfillmentTicket[] = [];
  for (const [stationId, stationItems] of byStation.entries()) {
    const station = state.stations.find((s) => s.id === stationId);
    if (!station) continue;
    tickets.push({
      id: makeId("tkt"),
      orderId,
      orderItemIds: stationItems.map((i) => i.id),
      stationId: station.id,
      stationName: station.name,
      stationKind: station.kind,
      sellingOperationName: state.meta.operationName,
      fulfillingOperationName: station.operationName,
      tableLabel,
      tabLabel: tab.label,
      guestName: session.guestName,
      status: "new",
      createdAt: now,
      acceptedAt: null,
      readyAt: null,
      handedOverAt: null,
      handedOverToStaffId: null,
    });
  }

  const withOrder: ServeState = {
    ...state,
    orders: [order, ...state.orders],
    orderItems: [...newItems, ...state.orderItems],
    tickets: [...tickets, ...state.tickets],
    audit: appendAudit(
      state,
      actor,
      "order.submit",
      "order",
      orderId,
      `Submitted ${newItems.length} line(s) for ${tab.label} across ${tickets.length} station ticket(s)`,
    ),
  };
  return {
    state: refreshOpenBillsForTabs(withOrder, [tab.id]),
    order,
    tickets,
  };
}

export function progressTicket(
  state: ServeState,
  input: {
    ticketId: string;
    nextStatus: Exclude<TicketStatus, "new" | "cancelled">;
    handedOverToStaffId?: string;
    staffId?: string;
  },
): ServeState {
  const ticket = state.tickets.find((t) => t.id === input.ticketId);
  if (!ticket) throw new ServeDomainError("NOT_FOUND", "Fulfillment ticket not found.");
  if (ticket.status === "cancelled" || ticket.status === "handed_over") {
    return state;
  }
  const requiredAction = input.nextStatus === "handed_over" ? "ticket.handover" : "ticket.progress";
  const actor = requirePermission(state, requiredAction, {
    ...(input.staffId ? { staffId: input.staffId } : {}),
    stationKind: ticket.stationKind,
  });
  const now = nowIso();
  const itemIds = new Set(ticket.orderItemIds);
  const mappedItemStatus =
    input.nextStatus === "handed_over"
      ? "served"
      : input.nextStatus === "ready"
        ? "ready"
        : "preparing";

  let nextState: ServeState = {
    ...state,
    tickets: state.tickets.map((t) =>
      t.id === ticket.id
        ? {
            ...t,
            status: input.nextStatus,
            acceptedAt: t.acceptedAt ?? (input.nextStatus !== "handed_over" ? now : t.acceptedAt),
            readyAt: input.nextStatus === "ready" || input.nextStatus === "handed_over" ? (t.readyAt ?? now) : t.readyAt,
            handedOverAt: input.nextStatus === "handed_over" ? now : t.handedOverAt,
            handedOverToStaffId:
              input.nextStatus === "handed_over"
                ? (input.handedOverToStaffId ?? actor.id)
                : t.handedOverToStaffId,
          }
        : t,
    ),
    orderItems: state.orderItems.map((i) => {
      if (!itemIds.has(i.id) || i.status === "cancelled" || i.status === "unavailable") return i;
      return { ...i, status: mappedItemStatus };
    }),
  };

  if (input.nextStatus === "handed_over") {
    for (const oiId of ticket.orderItemIds) {
      nextState = consumeInventoryForOrderItem(nextState, oiId, actor);
    }
  }

  const siblings = nextState.orderItems.filter((i) => i.orderId === ticket.orderId);
  const orderStatus = deriveOrderStatus(siblings);
  nextState = {
    ...nextState,
    orders: nextState.orders.map((o) =>
      o.id === ticket.orderId ? { ...o, status: orderStatus } : o,
    ),
    audit: appendAudit(
      nextState,
      actor,
      `ticket.${input.nextStatus}`,
      "ticket",
      ticket.id,
      `${ticket.stationName} ticket for ${ticket.tableLabel} → ${input.nextStatus}`,
    ),
  };
  return nextState;
}

export function markOrderItemUnavailable(
  state: ServeState,
  input: { orderItemId: string; reason: string; alsoDisableMenu?: boolean; staffId?: string },
): ServeState {
  const actor = requirePermission(state, "menu.availability", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const item = state.orderItems.find((i) => i.id === input.orderItemId);
  if (!item) throw new ServeDomainError("NOT_FOUND", "Order item not found.");
  if (item.status === "served") {
    throw new ServeDomainError("INVALID_STATE", "Served items cannot be marked unavailable.");
  }
  let nextState: ServeState = {
    ...state,
    orderItems: state.orderItems.map((i) =>
      i.id === item.id
        ? { ...i, status: "unavailable", cancelReason: input.reason.trim() || "Out of stock" }
        : i,
    ),
    menu: input.alsoDisableMenu
      ? state.menu.map((m) => (m.id === item.menuItemId ? { ...m, available: false } : m))
      : state.menu,
  };
  const siblings = nextState.orderItems.filter((i) => i.orderId === item.orderId);
  nextState = {
    ...nextState,
    orders: nextState.orders.map((o) =>
      o.id === item.orderId ? { ...o, status: deriveOrderStatus(siblings) } : o,
    ),
    audit: appendAudit(
      nextState,
      actor,
      "order_item.unavailable",
      "order_item",
      item.id,
      `Marked ${item.name} unavailable (${input.reason.trim() || "Out of stock"}) — removed from charges`,
    ),
  };
  return refreshOpenBillsForTabs(nextState, [item.tabId]);
}

export function cancelOrderItem(
  state: ServeState,
  input: { orderItemId: string; reason: string; approvalId?: string; staffId?: string },
): ServeState {
  const item = state.orderItems.find((i) => i.id === input.orderItemId);
  if (!item) throw new ServeDomainError("NOT_FOUND", "Order item not found.");
  if (item.status === "cancelled") return state;
  const isPostPrep = item.status === "preparing" || item.status === "ready" || item.status === "served";
  const actor = requirePermission(
    state,
    isPostPrep ? "order.cancel_post_prep" : "order.cancel_pre_prep",
    {
      ...(input.staffId ? { staffId: input.staffId } : {}),
      ...(isPostPrep ? { amount: item.lineTotal } : {}),
    },
  );
  let nextState: ServeState = {
    ...state,
    orderItems: state.orderItems.map((i) =>
      i.id === item.id
        ? {
            ...i,
            status: "cancelled",
            cancelReason: input.reason.trim() || "Cancelled",
            ...(input.approvalId ? { approvalId: input.approvalId } : {}),
          }
        : i,
    ),
  };
  const siblings = nextState.orderItems.filter((i) => i.orderId === item.orderId);
  nextState = {
    ...nextState,
    orders: nextState.orders.map((o) =>
      o.id === item.orderId ? { ...o, status: deriveOrderStatus(siblings) } : o,
    ),
    tickets: nextState.tickets.map((t) => {
      if (!t.orderItemIds.includes(item.id)) return t;
      const stillActive = t.orderItemIds.some((id) => {
        const found = nextState.orderItems.find((x) => x.id === id);
        return found && found.status !== "cancelled" && found.status !== "unavailable";
      });
      return stillActive ? t : { ...t, status: "cancelled" };
    }),
    audit: appendAudit(
      nextState,
      actor,
      isPostPrep ? "order_item.cancel_post_prep" : "order_item.cancel_pre_prep",
      "order_item",
      item.id,
      `Cancelled ${item.quantity}x ${item.name} (${isPostPrep ? "post-prep" : "pre-prep"}): ${input.reason.trim() || "Cancelled"}`,
    ),
  };
  return refreshOpenBillsForTabs(nextState, [item.tabId]);
}

export function requestSessionCheckout(
  state: ServeState,
  input: { sessionId: string; staffId?: string },
): ServeState {
  const actor = requirePermission(state, "session.open", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const session = state.sessions.find((s) => s.id === input.sessionId);
  if (!session || session.status === "closed") {
    throw new ServeDomainError("NOT_FOUND", "Active session not found.");
  }
  return {
    ...state,
    sessions: state.sessions.map((s) =>
      s.id === session.id ? { ...s, status: "checkout_requested" } : s,
    ),
    audit: appendAudit(
      state,
      actor,
      "session.checkout_requested",
      "session",
      session.id,
      `Checkout requested for ${session.guestName}`,
    ),
  };
}

export function closeGuestSession(
  state: ServeState,
  input: { sessionId: string; staffId?: string },
): ServeState {
  const actor = requirePermission(state, "session.close", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const session = state.sessions.find((s) => s.id === input.sessionId);
  if (!session) throw new ServeDomainError("NOT_FOUND", "Session not found.");
  const sessionTabs = state.tabs.filter((t) => t.sessionId === session.id && t.status !== "merged");
  for (const tab of sessionTabs) {
    const activeItemsTotal = state.orderItems
      .filter((i) => i.tabId === tab.id && i.status !== "cancelled" && i.status !== "unavailable")
      .reduce((s, i) => s + i.lineTotal, 0);
    if (activeItemsTotal > 0) {
      const bill = state.bills.find(
        (b) => b.tabIds.includes(tab.id) && b.status !== "voided",
      );
      if (!bill || bill.status !== "settled") {
        throw new ServeDomainError(
          "UNSETTLED_OBLIGATION",
          `Cannot close session while ${tab.label} still has unpaid charges.`,
        );
      }
    }
  }
  const now = nowIso();
  return {
    ...state,
    tables: session.tableId
      ? state.tables.map((t) =>
          t.id === session.tableId ? { ...t, status: "available", activeSessionId: null } : t,
        )
      : state.tables,
    tabs: state.tabs.map((t) =>
      t.sessionId === session.id && t.status !== "merged"
        ? { ...t, status: "closed", closedAt: now }
        : t,
    ),
    sessions: state.sessions.map((s) =>
      s.id === session.id ? { ...s, status: "closed", closedAt: now } : s,
    ),
    audit: appendAudit(
      state,
      actor,
      "session.close",
      "session",
      session.id,
      `Closed guest session for ${session.guestName}`,
    ),
  };
}

export function createDirectBarSale(
  state: ServeState,
  input: {
    idempotencyKey: string;
    guestName: string;
    menuItemId: string;
    quantity: number;
    settlement: "open_tab" | PaymentMethod;
    registerShiftId?: string | null;
    staffId?: string;
  },
): { state: ServeState; billId: string | null; tabId: string } {
  const actor = requirePermission(state, "bar.direct_sale", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const existing = state.orders.find((o) => o.idempotencyKey === input.idempotencyKey);
  if (existing) {
    const existingBill = state.bills.find((b) => b.tabIds.includes(existing.tabId));
    return { state, billId: existingBill?.id ?? null, tabId: existing.tabId };
  }
  const opened = openGuestSession(state, {
    guestName: input.guestName.trim() || "Bar Walk-in",
    partySize: 1,
    tableId: null,
    serviceMode: input.settlement === "open_tab" ? "open_tab" : "counter",
    tabLabel: `Bar · ${input.guestName.trim() || "Walk-in"}`,
    staffId: actor.id,
  });
  const ordered = submitOrder(opened.state, {
    idempotencyKey: input.idempotencyKey,
    tabId: opened.tab.id,
    items: [{ menuItemId: input.menuItemId, quantity: input.quantity }],
    notes: "Direct bar counter service",
    staffId: actor.id,
  });
  let next = ordered.state;
  for (const tkt of ordered.tickets) {
    next = progressTicket(next, { ticketId: tkt.id, nextStatus: "handed_over", staffId: actor.id });
  }
  if (input.settlement === "open_tab") {
    return { state: next, billId: null, tabId: opened.tab.id };
  }
  const subtotal = next.orderItems
    .filter((i) => i.tabId === opened.tab.id && i.status !== "cancelled")
    .reduce((s, i) => s + i.lineTotal, 0);
  const billId = makeId("bill");
  const allocId = makeId("alc");
  const payId = makeId("pay");
  const now = nowIso();
  const isSimulated = input.settlement !== "cash";
  const shiftId =
    input.registerShiftId ?? next.shifts.find((sh) => sh.status === "open")?.id ?? null;
  next = {
    ...next,
    bills: [
      {
        id: billId,
        tabIds: [opened.tab.id],
        label: opened.tab.label,
        subtotal,
        discountAmount: 0,
        discountReason: null,
        discountApprovalId: null,
        totalDue: subtotal,
        paidAmount: subtotal,
        status: "settled",
        splitMode: "none",
        createdAt: now,
        closedAt: now,
      },
      ...next.bills,
    ],
    allocations: [
      {
        id: allocId,
        billId,
        payerName: opened.session.guestName,
        guestKey: normalizeGuestKey(opened.session.guestName),
        amountDue: subtotal,
        amountPaid: subtotal,
        itemIds: next.orderItems.filter((i) => i.tabId === opened.tab.id).map((i) => i.id),
        status: "paid",
      },
      ...next.allocations,
    ],
    payments: [
      {
        id: payId,
        idempotencyKey: `barpay:${input.idempotencyKey}`,
        billId,
        allocationId: allocId,
        registerShiftId: shiftId,
        payerName: opened.session.guestName,
        method: input.settlement,
        amount: subtotal,
        status: isSimulated ? "simulated_verified" : "recorded_cash",
        isSimulated,
        recordedByStaffId: actor.id,
        createdAt: now,
        reference: isSimulated ? `SIM-${payId.slice(-6).toUpperCase()}` : `CASH-${payId.slice(-6).toUpperCase()}`,
      },
      ...next.payments,
    ],
    shifts: shiftId
      ? next.shifts.map((sh) =>
          sh.id === shiftId
            ? {
                ...sh,
                expectedCash: input.settlement === "cash" ? sh.expectedCash + subtotal : sh.expectedCash,
                simulatedElectronicTotal: isSimulated
                  ? sh.simulatedElectronicTotal + subtotal
                  : sh.simulatedElectronicTotal,
              }
            : sh,
        )
      : next.shifts,
    tabs: next.tabs.map((t) => (t.id === opened.tab.id ? { ...t, status: "closed", closedAt: now } : t)),
    sessions: next.sessions.map((s) =>
      s.id === opened.session.id ? { ...s, status: "closed", closedAt: now } : s,
    ),
    audit: appendAudit(
      next,
      actor,
      "bar.direct_sale",
      "bill",
      billId,
      `Direct bar sale for ${opened.session.guestName} settled via ${input.settlement} (${subtotal.toLocaleString("en-NG")})`,
    ),
  };
  return { state: next, billId, tabId: opened.tab.id };
}

export function recordShiftHandover(
  state: ServeState,
  input: { toStaffId: string; zoneId: string | null; notes: string; staffId?: string },
): ServeState {
  const actor = requirePermission(state, "session.open", {
    ...(input.staffId ? { staffId: input.staffId } : {}),
  });
  const target = state.staff.find((s) => s.id === input.toStaffId);
  if (!target) throw new ServeDomainError("NOT_FOUND", "Receiving staff member not found.");
  const openSessions = state.sessions
    .filter((s) => s.status !== "closed" && s.waiterId === actor.id)
    .map((s) => s.id);
  const handover = {
    id: makeId("hnd"),
    fromStaffId: actor.id,
    toStaffId: target.id,
    zoneId: input.zoneId,
    openSessionIds: openSessions,
    notes: input.notes.trim() || "Shift handover completed",
    createdAt: nowIso(),
  };
  return {
    ...state,
    sessions: state.sessions.map((s) =>
      openSessions.includes(s.id) ? { ...s, waiterId: target.id } : s,
    ),
    handovers: [handover, ...state.handovers],
    audit: appendAudit(
      state,
      actor,
      "shift.handover",
      "handover",
      handover.id,
      `Handed over ${openSessions.length} active session(s) to ${target.name}`,
    ),
  };
}