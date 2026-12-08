import type { ServeState, ServiceMode, StationKind, MenuCategory } from '@/lib/serve/types';
import type { RetailState, RetailPaymentMethod } from '@/lib/retail/types';
import { addMenuItem, addStation, addTable, addZone } from '@/lib/serve/service-ops';
import { addRetailProduct } from '@/lib/retail/procurement-ops';
import { applyIdempotentMovement } from '@/lib/shared-inventory/ops';
export function saveRetailCatalog(state: RetailState, input: { id: string; name: string; sku: string; barcode: string; category: string; price: number; cost: number; unit: string; tax: number; active: boolean }) {
  if (!input.name.trim() || !input.sku.trim() || !Number.isFinite(input.price) || input.price <= 0 || !Number.isFinite(input.cost) || input.cost < 0 || !Number.isFinite(input.tax) || input.tax < 0 || input.tax > 100) throw new Error('Enter a name, SKU, positive price and valid cost/tax.');
  if (state.products.some(p => p.id !== input.id && (p.sku === input.sku || (input.barcode && p.primaryBarcode === input.barcode)))) throw new Error('SKU and barcode must be unique.');
  let next = state;
  if (!input.id) {
    const floorId = `stock_${state.meta.operationId}_floor`;
    next = { ...state, inventory: { ...state.inventory, locations: state.inventory.locations.some(l => l.id === floorId) ? state.inventory.locations : [...state.inventory.locations, { id: floorId, name: `${state.meta.operationName} sales floor`, kind: 'sales_floor', ownerEntity: state.meta.businessId, operationId: state.meta.operationId, product: 'retail' }] } };
    next = addRetailProduct(next, { name: input.name, sku: input.sku, primaryBarcode: input.barcode || input.sku, category: input.category, sellingPrice: input.price, costPrice: input.cost, sellingUnit: input.unit, packSize: 1, supplierId: '' });
  }
  const id = input.id || next.products.at(-1)?.id;
  return { ...next, products: next.products.map(p => p.id === id ? { ...p, name: input.name.trim(), sku: input.sku.trim(), primaryBarcode: input.barcode || input.sku, category: input.category, sellingPrice: input.price, costPrice: input.cost, sellingUnit: input.unit, taxRatePct: input.tax, active: input.active } : p) };
}
export function saveOpeningStock(state: RetailState, productId: string, locationId: string, quantity: number, unitCost: number) {
  const product = state.products.find(p => p.id === productId);
  const location = state.inventory.locations.find(l => l.id === locationId && l.operationId === state.meta.operationId);
  if (!product || !location || !Number.isFinite(quantity) || quantity < 0 || !Number.isFinite(unitCost) || unitCost < 0) throw new Error('Choose a product, allocated stock location and non-negative quantity/cost.');
  const item = state.inventory.items.find(i => i.id === product.stockItemId);
  if (!item) throw new Error('Product stock record is missing.');
  const current = item.balances[locationId] ?? 0;
  return { ...state, inventory: applyIdempotentMovement(state.inventory, { idempotencyKey: `opening:${product.id}:${crypto.randomUUID()}`, kind: 'count_adjustment', stockItemId: item.id, stockLocationId: locationId, counterpartyLocationId: null, quantityDelta: quantity - current, unitCost, sourceProduct: 'retail', operationId: state.meta.operationId, referenceType: 'count', referenceId: product.id, reason: 'Opening stock configuration', byStaffId: state.activeStaffId, approvalId: null }).state };
}
export function saveServeCatalog(state: ServeState, input: { id: string; name: string; price: number; category: MenuCategory; stationId: string; description: string; modifiers: string[]; portion: number | null; stockItemId: string | null; available: boolean }) {
  if (!input.name.trim() || !Number.isFinite(input.price) || input.price <= 0 || !state.stations.some(s => s.id === input.stationId && s.active !== false)) throw new Error('Enter an item name, positive price and available preparation station.');
  if (input.portion !== null && (!Number.isFinite(input.portion) || input.portion <= 0)) throw new Error('Portion must be positive.');
  if (input.stockItemId && !state.stockItems.some(s => s.id === input.stockItemId)) throw new Error('Select valid allocated stock.');
  let next = state;
  if (!input.id) next = addMenuItem(state, { name: input.name, price: input.price, category: input.category, stationId: input.stationId, portionMl: input.portion, stockItemId: input.stockItemId, modifiers: input.modifiers });
  const id = input.id || next.menu.at(-1)?.id;
  return { ...next, menu: next.menu.map(m => m.id === id ? { ...m, name: input.name.trim(), price: input.price, category: input.category, stationId: input.stationId, description: input.description, modifiers: input.modifiers, portionMl: input.portion, stockItemId: input.stockItemId, available: input.available } : m) };
}
export function saveServeStation(state: ServeState, id: string, name: string, kind: StationKind, active: boolean) {
  if (!name.trim()) throw new Error('Station name is required.');
  if (!id) return addStation(state, { name, kind });
  return { ...state, stations: state.stations.map(s => s.id === id ? { ...s, name: name.trim(), kind, active } : s) };
}
export function saveService(state: ServeState, modes: ServiceMode[], settlement: 'per_order' | 'running_tab', allowSplit: boolean) {
  if (!modes.length) throw new Error('Choose at least one service mode.');
  return { ...state, serviceConfiguration: { modes, settlement, allowSplit } };
}
export function saveServeTable(state: ServeState, id: string, name: string, zoneId: string, seats: number) {
  if (!id) return addTable(state, { name, zoneId, seats });
  if (!name.trim() || seats < 1 || seats > 40 || !state.zones.some(z => z.id === zoneId)) throw new Error('Enter a table name, zone and 1–40 seats.');
  return { ...state, tables: state.tables.map(t => t.id === id ? { ...t, name, zoneId, seats } : t) };
}
export function saveServeZone(state: ServeState, id: string, name: string, vip: boolean) {
  if (!name.trim()) throw new Error('Zone name is required.');
  if (state.zones.some(z => z.id !== id && z.name.toLowerCase() === name.trim().toLowerCase())) throw new Error('This zone already exists. Edit the existing zone.');
  return id ? { ...state, zones: state.zones.map(z => z.id === id ? { ...z, name: name.trim(), kind: vip ? 'vip' as const : 'dining' as const } : z) } : addZone(state, { name, kind: vip ? 'vip' : 'dining' });
}
export function saveRegister<T extends ServeState | RetailState>(state: T, id: string, name: string, methods: RetailPaymentMethod[], cashHandling: string): T {
  if (!name.trim() || !methods.length || !state.meta.locationId) throw new Error('Enter a register name, assigned location and accepted payment methods.');
  const register = { id: id || `reg_${crypto.randomUUID()}`, name: name.trim(), locationId: state.meta.locationId, locationName: state.meta.locationName, stationId: null, activeShiftId: null, paymentMethods: methods.filter(m => m !== 'pos_simulated'), cashHandling };
  return { ...state, registers: id ? state.registers.map(r => r.id === id ? { ...r, name: register.name, paymentMethods: register.paymentMethods, cashHandling } : r) : [...state.registers, register] };
}
