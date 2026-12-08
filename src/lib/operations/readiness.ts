import type { AccountOperation } from '@/lib/account/workspace';
import type { ServeState } from '@/lib/serve/types';
import type { RetailState } from '@/lib/retail/types';
import { templates } from '@/lib/sim/rebuild/model';
export interface SetupTask { id: string; label: string; complete: boolean; detail: string }
export function operationReadiness(op: AccountOperation, serve: ServeState | null, retail: RetailState | null) {
  let tasks: SetupTask[];
  if (templates[op.category].product === 'retail') {
    const valid = retail?.products.filter(p => p.active && p.name.trim() && p.sku.trim() && p.sellingPrice > 0) ?? [];
    tasks = [
      { id: 'catalog', label: 'Product catalog & prices', complete: valid.length > 0, detail: `${valid.length} valid products` },
      { id: 'stock', label: 'Starting stock', complete: valid.length > 0 && valid.every(p => retail?.inventory.movements.some(m => m.stockItemId === p.stockItemId && m.operationId === op.id && m.reason.startsWith('Opening stock'))), detail: 'Record an opening quantity for each active product, including zero.' },
      { id: 'register', label: 'Checkout register', complete: Boolean(op.location_id && retail?.registers.some(r => r.name.trim() && r.locationId === op.location_id && r.paymentMethods?.length)), detail: `${retail?.registers.length ?? 0} registers configured` },
    ];
  } else if (templates[op.category].product === 'serve') {
    const stations = serve?.stations.filter(s => s.name.trim() && s.active !== false) ?? [];
    const menu = serve?.menu.filter(m => m.name.trim() && m.price > 0 && m.available && stations.some(s => s.id === m.stationId)) ?? [];
    const service = serve?.serviceConfiguration;
    const tablesValid = !service?.modes.some(m => ['table','vip'].includes(m)) || Boolean(serve?.tables.some(t => serve.zones.some(z => z.active && z.id === t.zoneId)));
    tasks = [
      { id: 'catalog', label: op.category === 'restaurant' ? 'Menu & pricing' : op.category === 'nightclub' ? 'Bottle catalog & pricing' : 'Drinks & pricing', complete: menu.length > 0, detail: `${menu.length} available items with valid routing` },
      { id: 'service', label: op.category === 'restaurant' ? 'Ordering workflow' : op.category === 'bar' ? 'Tables & service mode' : 'Service & billing', complete: Boolean(service?.modes.length && service.settlement && tablesValid && serve?.registers.some(r => r.name.trim() && r.paymentMethods?.length)), detail: service ? `${service.modes.join(', ')} · ${service.settlement}` : 'Choose service modes, billing and a register.' },
      { id: 'stations', label: op.category === 'restaurant' ? 'Kitchen stations' : op.category === 'bar' ? 'Bar station' : 'Zones & stations', complete: stations.some(s => op.category === 'restaurant' ? s.kind !== 'bar' : s.kind === 'bar') && (op.category !== 'nightclub' || Boolean(serve?.zones.some(z => z.active))), detail: `${stations.length} available preparation stations` },
    ];
  } else {
    // Legacy notes are not validated configuration and cannot imply readiness.
    tasks = templates[op.category].tasks.map((label, i) => ({ id: `resource-${i}`, label, complete: false, detail: 'Detailed product configuration is not available yet.' }));
  }
  const done = tasks.filter(t => t.complete).length;
  const ready = Boolean(op.location_id) && done === tasks.length && tasks.length > 0;
  const activityCount = retail?.sales.filter(s => s.status !== 'voided').length ?? serve?.orders.filter(o => o.status !== 'cancelled').length ?? 0;
  const configuredBefore = Boolean(retail?.products.length || serve?.menu.length || retail?.registers.length || serve?.stations.length || serve?.serviceConfiguration);
  const invalid = Boolean((retail?.products.length && !retail.products.some(p => p.active && p.sellingPrice > 0)) || (serve?.menu.length && !serve.menu.some(m => m.available && m.price > 0 && serve.stations.some(s => s.id === m.stationId && s.active !== false))));
  return { tasks, done, total: tasks.length, ready, activityCount, status: ready ? 'Ready' : invalid ? 'Needs attention' : done > 0 || configuredBefore ? 'Setup in progress' : 'Not configured', next: tasks.find(t => !t.complete) ?? null };
}
