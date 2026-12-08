import type { AccountMembership } from '@/lib/account/workspace';
import type { ServeState, ServeStaffMember, ServeRole } from '@/lib/serve/types';
import type { RetailState, RetailStaffMember, RetailRole } from '@/lib/retail/types';
import { SERVE_ROLES } from '@/lib/serve/permissions';
import { RETAIL_ROLES } from '@/lib/retail/permissions';
export function membersForOperation(members: AccountMembership[], businessId: string, operationId: string) {
  return members.filter(m => m.business_id === businessId && m.status === 'Active' && (m.role === 'owner' || m.role === 'manager' || m.operation_ids.includes(operationId)));
}
export function serveIdentity(state: ServeState, members: AccountMembership[], userId: string): ServeState {
  const staff: ServeStaffMember[] = membersForOperation(members, state.meta.businessId, state.meta.operationId).map(m => {
    const role = (m.workflow_roles?.[state.meta.operationId] as ServeRole | undefined) ?? (m.role === 'owner' || m.role === 'manager' ? 'general_manager' : 'waiter');
    const safeRole = role in SERVE_ROLES ? role : 'waiter';
    const def = SERVE_ROLES[safeRole];
    return { id: m.user_id, name: m.display_name, role: safeRole, accountOwner: m.role === 'owner', operationIds: [state.meta.operationId], stationIds: [], zoneIds: [], maxDiscountPct: def.defaultMaxDiscountPct, maxVoidAmount: def.defaultMaxVoidAmount, maxRefundAmount: def.defaultMaxRefundAmount, active: true };
  });
  return { ...state, staff, activeStaffId: userId };
}
export function retailIdentity(state: RetailState, members: AccountMembership[], userId: string): RetailState {
  const staff: RetailStaffMember[] = membersForOperation(members, state.meta.businessId, state.meta.operationId).map(m => {
    const role = (m.workflow_roles?.[state.meta.operationId] as RetailRole | undefined) ?? (m.role === 'owner' || m.role === 'manager' ? 'store_manager' : 'sales_associate');
    const safeRole = role in RETAIL_ROLES ? role : 'sales_associate';
    const def = RETAIL_ROLES[safeRole];
    return { id: m.user_id, name: m.display_name, role: safeRole, accountOwner: m.role === 'owner', operationIds: [state.meta.operationId], assignedRegisterIds: state.registers.map(r => r.id), maxDiscountPct: def.defaultMaxDiscountPct, maxRefundAmount: def.defaultMaxRefundAmount, maxVoidAmount: def.defaultMaxVoidAmount, maxPoApprovalAmount: def.defaultMaxPoApprovalAmount, active: true };
  });
  return { ...state, staff, activeStaffId: userId };
}
