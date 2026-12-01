import { useEffect, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Category, Role } from "@/lib/sim/rebuild/model";
import {
  buildIntendedOperations,
  dynamicRegistrationPlan,
  type BusinessRegistrationDraft,
} from "@/lib/sim/rebuild/registration";
import { useAccountSession } from "./auth";

export interface AccountBusiness {
  id: string;
  owner_user_id: string;
  name: string;
  category: Category;
  organization_name: string | null;
  country: string;
  city: string;
  legal_form: string;
  registration_number: string;
  category_details: Record<string, string>;
  requested_capabilities: string[];
  verification_requirements: string[];
  verification_status: "Information required" | "Under review";
  created_at: string;
}

export interface AccountLocation {
  id: string;
  business_id: string;
  name: string;
  address: string;
}

export interface AccountOperation {
  id: string;
  business_id: string;
  location_id: string;
  name: string;
  category: Category;
  setup: Record<string, string>;
}

export interface AccountMembership {
  id: string;
  business_id: string;
  user_id: string;
  display_name: string;
  email: string;
  role: Role;
  operation_ids: string[];
  status: "Active" | "Suspended";
}

export interface AccountInvitation {
  id: string;
  business_id: string;
  invitee_name: string;
  invitee_email: string;
  role: "manager" | "employee" | "developer";
  operation_ids: string[];
  status: "Invited" | "Accepted" | "Revoked";
  created_at: string;
}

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
  const userId = session?.user?.id ?? null;
  const queryClient = useQueryClient();

  const selectedBiz = useSyncExternalStore(
    (cb) => {
      bizListeners.add(cb);
      return () => bizListeners.delete(cb);
    },
    () => activeBizId,
    () => "",
  );
  useEffect(hydrateActiveBiz, []);

  const workspaceQuery = useQuery({
    queryKey: [...ACCOUNT_WORKSPACE_KEY, userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const [bizRes, locRes, opRes, memRes, invRes] = await Promise.all([
        supabase.from("griv_businesses").select("*").order("created_at", { ascending: true }).limit(100),
        supabase.from("griv_locations").select("*").order("created_at", { ascending: true }).limit(200),
        supabase.from("griv_operations").select("*").order("created_at", { ascending: true }).limit(300),
        supabase.from("griv_memberships").select("*").order("created_at", { ascending: true }).limit(300),
        supabase.from("griv_invitations").select("*").order("created_at", { ascending: false }).limit(200),
      ]);
      if (bizRes.error) throw bizRes.error;
      if (locRes.error) throw locRes.error;
      if (opRes.error) throw opRes.error;
      if (memRes.error) throw memRes.error;
      return {
        businesses: (bizRes.data ?? []) as unknown as AccountBusiness[],
        locations: (locRes.data ?? []) as unknown as AccountLocation[],
        operations: (opRes.data ?? []) as unknown as AccountOperation[],
        memberships: (memRes.data ?? []) as unknown as AccountMembership[],
        invitations: (invRes.data ?? []) as unknown as AccountInvitation[],
      };
    },
  });

  const pendingInvitesQuery = useQuery({
    queryKey: [...MY_INVITATIONS_KEY, userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_my_griv_invitations");
      if (error) throw error;
      return (data ?? []) as unknown as PendingMyInvitation[];
    },
  });

  const businesses = workspaceQuery.data?.businesses ?? [];
  const locations = workspaceQuery.data?.locations ?? [];
  const operations = workspaceQuery.data?.operations ?? [];
  const memberships = workspaceQuery.data?.memberships ?? [];
  const invitations = workspaceQuery.data?.invitations ?? [];
  const myPendingInvitations = pendingInvitesQuery.data ?? [];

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

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ACCOUNT_WORKSPACE_KEY }),
      queryClient.invalidateQueries({ queryKey: MY_INVITATIONS_KEY }),
    ]);
  };

  return {
    isLoading: workspaceQuery.isLoading,
    businesses,
    locations,
    operations,
    memberships,
    invitations,
    myPendingInvitations,
    activeBusiness,
    activeMembership,
    activeRole,
    canManageBusiness,
    visibleOperations,
    setActiveBusinessId: setActiveAccountBusinessId,
    refresh,
  };
}

export async function submitBusinessRegistration(draft: BusinessRegistrationDraft) {
  const intendedOps = buildIntendedOperations(draft);
  const plan = dynamicRegistrationPlan({
    category: draft.category,
    legalForm: draft.legalForm,
    country: draft.country,
    intendedCategories: intendedOps.map((o) => o.category),
    requestedCapabilities: draft.requestedCapabilities,
  });

  const { data, error } = await supabase.rpc("register_griv_business", {
    _name: draft.businessName.trim(),
    _category: draft.category,
    _country: draft.country,
    _city: draft.city.trim(),
    _legal_form: draft.legalForm,
    _registration_number: draft.registrationNumber.trim(),
    _category_details: draft.details,
    _requested_capabilities: draft.requestedCapabilities,
    _verification_requirements: plan.verificationChecklist,
    _organization_name: draft.organizationName.trim(),
    _location_name: draft.locationName.trim(),
    _location_address: draft.address.trim(),
    _operations: intendedOps as unknown as never,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.business_id) throw new Error("Unable to confirm business registration.");
  setActiveAccountBusinessId(row.business_id);
  return row as { business_id: string; location_id: string; first_operation_id: string };
}

export async function acceptPendingInvitation(invitationId: string) {
  const { data, error } = await supabase.rpc("accept_griv_invitation", {
    _invitation_id: invitationId,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.business_id) throw new Error("Unable to confirm invitation acceptance.");
  setActiveAccountBusinessId(row.business_id);
  return row as { business_id: string; first_operation_id: string | null };
}

export async function createAccountInvitation(input: {
  businessId: string;
  invitedByUserId: string;
  inviteeName: string;
  inviteeEmail: string;
  role: "manager" | "employee" | "developer";
  operationIds: string[];
}) {
  const { error } = await supabase.from("griv_invitations").insert({
    business_id: input.businessId,
    invited_by_user_id: input.invitedByUserId,
    invitee_name: input.inviteeName.trim(),
    invitee_email: input.inviteeEmail.trim().toLowerCase(),
    role: input.role,
    operation_ids: input.operationIds,
    status: "Invited",
  });
  if (error) throw error;
}

export async function saveAccountOperationSetup(
  operationId: string,
  nextSetup: Record<string, string>,
) {
  const { error } = await supabase
    .from("griv_operations")
    .update({ setup: nextSetup })
    .eq("id", operationId);
  if (error) throw error;
}

export async function addAccountLocation(businessId: string, name: string, address: string) {
  const { error } = await supabase
    .from("griv_locations")
    .insert({ business_id: businessId, name: name.trim(), address: address.trim() });
  if (error) throw error;
}

export async function addAccountOperation(
  businessId: string,
  locationId: string,
  name: string,
  category: Category,
) {
  const { error } = await supabase.from("griv_operations").insert({
    business_id: businessId,
    location_id: locationId,
    name: name.trim(),
    category,
    setup: {},
  });
  if (error) throw error;
}

export async function toggleAccountMembershipStatus(
  membershipId: string,
  nextStatus: "Active" | "Suspended",
) {
  const { error } = await supabase
    .from("griv_memberships")
    .update({ status: nextStatus })
    .eq("id", membershipId);
  if (error) throw error;
}

export async function revokeAccountInvitation(invitationId: string) {
  const { error } = await supabase
    .from("griv_invitations")
    .update({ status: "Revoked" })
    .eq("id", invitationId);
  if (error) throw error;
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
  const { error } = await supabase
    .from("griv_businesses")
    .update({
      requested_capabilities: nextCapabilities,
      verification_requirements: plan.verificationChecklist,
    })
    .eq("id", business.id);
  if (error) throw error;
}