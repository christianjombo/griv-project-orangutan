import { useEffect, useSyncExternalStore } from "react";
import type { Category, Role } from "@/lib/sim/rebuild/model";
import {
  dynamicRegistrationPlan,
} from "@/lib/sim/rebuild/registration";
import {
  acceptInvitationInState,
  addLocationInState,
  addOperationInState,
  assignOperationLocationInState,
  createInvitationInState,
  getAuthorizedOrganizations,
  getOnboardingState,
  normalizeEmail,
  saveOperationSetupInState,
  submitAccessRequestInState,
  updateOnboardingState,
  useOnboardingStore,
  type LocalAccessRequest,
  type LocalBusiness,
  type LocalInvitation,
  type LocalLocation,
  type LocalMembership,
  type LocalOperation,
  type LocalOrganization,
  type LocalZone,
  type BusinessOnboardingDraft,
} from "@/lib/onboarding";
import { useAccountSession } from "./auth";
import { operationsVisibleTo, roleInBusiness } from "@/lib/operations/scope";

export type AccountBusiness = LocalBusiness;
export type AccountLocation = LocalLocation;
export type AccountOperation = LocalOperation;
export type AccountMembership = LocalMembership;
export type AccountInvitation = LocalInvitation;
export type AccountZone = LocalZone;
export type AccountOrganization = LocalOrganization;
export type AccountAccessRequest = LocalAccessRequest;

export interface PendingMyInvitation {
  id: string;
  business_id: string;
  business_name: string;
  business_city: string;
  business_country: string;
  invitee_name: string;
  invitee_email: string;
  role: "manager" | "employee" | "developer";
  operation_ids: string[];
  operation_names: string[];
  status: string;
  created_at: string;
}

export const ACCOUNT_WORKSPACE_KEY = ["griv-account-workspace"] as const;
export const MY_INVITATIONS_KEY = ["griv-my-invitations"] as const;

const ACTIVE_BIZ_KEY = "griv:account-active-business";
let activeBizId = "";
let bizHydrated = false;
const bizListeners = new Set<() => void>();

export function setActiveAccountBusinessId(id: string) {
  activeBizId = id;
  try {
    sessionStorage.setItem(ACTIVE_BIZ_KEY, id);
  } catch {
    /* ignore */
  }
  bizListeners.forEach((l) => l());
}

function hydrateActiveBiz() {
  if (bizHydrated) return;
  bizHydrated = true;
  try {
    const saved = sessionStorage.getItem(ACTIVE_BIZ_KEY);
    if (saved) {
      activeBizId = saved;
      bizListeners.forEach((l) => l());
    }
  } catch {
    /* ignore */
  }
}

export function useAccountWorkspace() {
  const { data: session } = useAccountSession();
  const { state, hydrated } = useOnboardingStore();
  const userId = session?.user?.id ?? null;
  const userEmail = session?.user?.email ? normalizeEmail(session.user.email) : "";

  const selectedBiz = useSyncExternalStore(
    (cb) => {
      bizListeners.add(cb);
      return () => bizListeners.delete(cb);
    },
    () => activeBizId,
    () => "",
  );
  useEffect(hydrateActiveBiz, []);

  const visibleBusinessIds = new Set(
    userId
      ? state.businesses
          .filter(
            (b) =>
              b.owner_user_id === userId ||
              state.memberships.some(
                (m) => m.business_id === b.id && m.user_id === userId && m.status === "Active",
              ),
          )
          .map((b) => b.id)
      : [],
  );

  const businesses = state.businesses.filter((b) => visibleBusinessIds.has(b.id));
  const locations = state.locations.filter((l) => visibleBusinessIds.has(l.business_id));
  const operations = state.operations.filter((o) => visibleBusinessIds.has(o.business_id));
  const zones = state.zones.filter((z) => visibleBusinessIds.has(z.businessId));
  const memberships = state.memberships.filter((m) => visibleBusinessIds.has(m.business_id));
  const invitations = state.invitations.filter((i) => visibleBusinessIds.has(i.business_id));
  const organizations = userId ? getAuthorizedOrganizations(state, userId) : [];
  const activeDraft: BusinessOnboardingDraft | null = userId
    ? state.drafts.find((d) => d.ownerUserId === userId && d.status === "in_progress") ?? null
    : null;
  const myAccessRequests = userId
    ? state.accessRequests.filter((r) => r.requesterUserId === userId)
    : [];

  const myPendingInvitations: PendingMyInvitation[] =
    userId && userEmail
      ? state.invitations
          .filter((i) => i.status === "Invited" && (!i.expires_at || i.expires_at > new Date().toISOString()) && normalizeEmail(i.invitee_email) === userEmail)
          .map((i) => {
            const biz = state.businesses.find((b) => b.id === i.business_id);
            const opNames = i.operation_ids
              .map((oid) => state.operations.find((o) => o.id === oid)?.name)
              .filter((v): v is string => Boolean(v));
            return {
              id: i.id,
              business_id: i.business_id,
              business_name: biz?.name ?? "Griv Business",
              business_city: biz?.city ?? "",
              business_country: biz?.country ?? "",
              invitee_name: i.invitee_name,
              invitee_email: i.invitee_email,
              role: i.role,
              operation_ids: i.operation_ids,
              operation_names: opNames,
              status: i.status,
              created_at: i.created_at,
            };
          })
      : [];

  const activeBusiness =
    businesses.find((b) => b.id === selectedBiz) ?? businesses[0] ?? null;

  const activeMembership = activeBusiness
    ? memberships.find((m) => m.business_id === activeBusiness.id && m.user_id === userId) ??
      (activeBusiness.owner_user_id === userId
        ? {
            id: `owner_${activeBusiness.id}`,
            business_id: activeBusiness.id,
            user_id: userId ?? "",
            display_name: session?.profile?.display_name ?? "Owner",
            email: session?.user?.email ?? "",
            role: "owner" as Role,
            operation_ids: operations.filter((o) => o.business_id === activeBusiness.id).map((o) => o.id),
            status: "Active" as const,
            created_at: activeBusiness.created_at,
          }
        : null)
    : null;

  const activeRole: Role = activeMembership?.role ?? "employee";
  const canManageBusiness = activeRole === "owner" || activeRole === "manager";

  const visibleOperations = activeBusiness
    ? operations.filter((op) => {
        if (op.business_id !== activeBusiness.id) return false;
        if (activeRole === "owner" || activeRole === "manager" || activeRole === "developer") return true;
        return Boolean(
          activeMembership &&
            activeMembership.status === "Active" &&
            activeMembership.operation_ids.includes(op.id),
        );
      })
    : [];

  // Everything this person may open across all their businesses, for the switcher and overview.
  const accessibleOperations = operationsVisibleTo(userId, businesses, memberships, operations);
  const canManage = (businessId: string) => {
    const biz = businesses.find((b) => b.id === businessId);
    const role = biz ? roleInBusiness(userId, biz, memberships) : null;
    return role === "owner" || role === "manager";
  };

  const refresh = async () => {
    // Local store updates synchronously via useSyncExternalStore
  };

  return {
    isLoading: !hydrated,
    businesses,
    locations,
    operations,
    zones,
    organizations,
    memberships,
    invitations,
    myPendingInvitations,
    myAccessRequests,
    activeDraft,
    activeBusiness,
    activeMembership,
    activeRole,
    canManageBusiness,
    visibleOperations,
    accessibleOperations,
    canManage,
    setActiveBusinessId: setActiveAccountBusinessId,
    refresh,
  };
}

export async function acceptPendingInvitation(invitationId: string) {
  const prev = getOnboardingState();
  if (!prev.activeSessionUserId) throw new Error("Sign in to accept an invitation.");
  const out = acceptInvitationInState(prev, prev.activeSessionUserId, invitationId);
  updateOnboardingState(() => out.state);
  setActiveAccountBusinessId(out.businessId);
  return { business_id: out.businessId, first_operation_id: out.firstOperationId };
}

export async function createAccountInvitation(input: {
  businessId: string;
  invitedByUserId: string;
  inviteeName: string;
  inviteeEmail: string;
  role: "manager" | "employee" | "developer";
  operationIds: string[];
  workflowRoles?: Record<string, string>;
  note?: string;
  draft?: boolean;
}) {
  updateOnboardingState((prev) => createInvitationInState(prev, input));
}

export async function saveAccountOperationSetup(
  operationId: string,
  nextSetup: Record<string, string>,
) {
  updateOnboardingState((prev) => {
    if (!prev.activeSessionUserId) throw new Error("Sign in to update operation setup.");
    return saveOperationSetupInState(prev, prev.activeSessionUserId, operationId, nextSetup);
  });
}

export async function assignAccountOperationLocation(operationId: string, locationId: string) {
  updateOnboardingState((prev) => {
    if (!prev.activeSessionUserId) throw new Error("Sign in to assign a location.");
    return assignOperationLocationInState(prev, prev.activeSessionUserId, operationId, locationId);
  });
}

export async function addAccountLocation(businessId: string, name: string, address: string) {
  updateOnboardingState((prev) => {
    if (!prev.activeSessionUserId) throw new Error("Sign in to add a location.");
    return addLocationInState(prev, prev.activeSessionUserId, businessId, name, address);
  });
}

export async function addAccountOperation(
  businessId: string,
  locationId: string,
  name: string,
  category: Category,
) {
  updateOnboardingState((prev) => {
    if (!prev.activeSessionUserId) throw new Error("Sign in to add an operation.");
    return addOperationInState(prev, prev.activeSessionUserId, businessId, locationId, name, category);
  });
}

export async function toggleAccountMembershipStatus(
  membershipId: string,
  nextStatus: "Active" | "Suspended",
) {
  updateOnboardingState((prev) => ({
    ...prev,
    memberships: prev.memberships.map((m) =>
      m.id === membershipId ? { ...m, status: nextStatus } : m,
    ),
  }));
}

export async function revokeAccountInvitation(invitationId: string) {
  updateOnboardingState((prev) => ({
    ...prev,
    invitations: prev.invitations.map((i) =>
      i.id === invitationId ? { ...i, status: "Revoked" } : i,
    ),
  }));
}

export async function updateAccountBusinessCapabilities(
  business: AccountBusiness,
  operationCategories: Category[],
  nextCapabilities: string[],
) {
  const plan = dynamicRegistrationPlan({
    category: business.category,
    legalForm: business.legal_form,
    country: business.country,
    intendedCategories: operationCategories,
    requestedCapabilities: nextCapabilities,
  });
  updateOnboardingState((prev) => ({
    ...prev,
    businesses: prev.businesses.map((b) =>
      b.id === business.id
        ? {
            ...b,
            requested_capabilities: nextCapabilities,
            verification_requirements: plan.verificationChecklist,
          }
        : b,
    ),
  }));
}

export async function submitAccountAccessRequest(businessReference: string, note: string) {
  updateOnboardingState((prev) => {
    if (!prev.activeSessionUserId) throw new Error("Sign in to request access.");
    return submitAccessRequestInState(prev, prev.activeSessionUserId, businessReference, note);
  });
}
export async function setAccountInvitationStatus(invitationId: string, status: "Invited" | "Declined" | "Expired" | "Revoked") {
  updateOnboardingState(prev => {
    const inv = prev.invitations.find(i => i.id === invitationId);
    if (!inv || inv.status === 'Accepted') throw new Error('Invitation is no longer editable.');
    const userId = prev.activeSessionUserId;
    const own = prev.memberships.some(m => m.business_id === inv.business_id && m.user_id === userId && m.status === 'Active' && ['owner','manager'].includes(m.role));
    const recipient = prev.accounts.some(a => a.id === userId && normalizeEmail(a.email) === normalizeEmail(inv.invitee_email));
    if (!own && !(recipient && status === 'Declined')) throw new Error('Invitation access required.');
    return {...prev,invitations:prev.invitations.map(i => i.id === invitationId ? {...i,status} : i)};
  });
}
