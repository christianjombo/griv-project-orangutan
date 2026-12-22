import type { Category, Role } from "@/lib/sim/rebuild/model";
import type { GrivProduct } from "@/lib/hierarchy/model";

export type LegalStructureType =
  | "individual"
  | "registered_business"
  | "limited_company"
  | "partnership"
  | "non_profit"
  | "other";

export type LocationCountIntent = "single" | "multiple";
export type OrganizationChoice = "independent" | "existing" | "new";
export type OrganizationAssociationStatus = "none" | "approved" | "pending_approval";
export type LocationAssignmentStatus = "assigned" | "assignment_required";
export type OperationSetupStatus = "not_started" | "in_progress" | "ready";

export type ReceivingPaymentMethod =
  | "Cash"
  | "Bank transfer"
  | "Card terminal"
  | "Payment link"
  | "Online checkout"
  | "Customer credit";

export type OutgoingPaymentMethod =
  | "Bank transfer"
  | "Cash"
  | "Bulk payouts"
  | "Scheduled payments"
  | "Cards"
  | "Other";

export type AdditionalCapabilityId =
  | "Shared inventory"
  | "Workforce management"
  | "Business reporting"
  | "Bulk payouts"
  | "Customer loyalty"
  | "API integrations"
  | "Advanced procurement"
  | "Reservations";

/** A place (town or branch) the business runs from, named by the owner during setup. */
export interface OnboardingPlace {
  id: string;
  name: string;
}

/** One activity running at one place; `vip` only applies to Bar & Lounge. */
export interface OnboardingPlacement {
  activity: Category;
  placeId: string;
  vip: boolean;
}

export interface BusinessOnboardingDraft {
  id: string;
  ownerUserId: string;
  currentStep: number;
  status: "in_progress" | "completed";
  // Step 1 — Business
  businessName: string;
  legalStructure: LegalStructureType | "";
  otherLegalStructure: string;
  otherRegistered: boolean | null;
  registeredName: string;
  description: string;
  website: string;
  // Step 2 — Location
  country: string;
  stateRegion: string;
  city: string;
  address: string;
  locationCount: LocationCountIntent;
  // Step 3 — What you do
  activities: Category[];
  activitiesCoLocated: boolean;
  hasVipSection: boolean;
  // What and where — places and which activity runs at each
  places: OnboardingPlace[];
  placements: OnboardingPlacement[];
  // Step 4 — How money moves
  receivingPayments: ReceivingPaymentMethod[];
  outgoingPayments: OutgoingPaymentMethod[];
  outgoingPaymentOther: string;
  // Step 5 — Your needs
  additionalCapabilities: AdditionalCapabilityId[];
  // Step 6 — Your workspace
  organizationChoice: OrganizationChoice;
  organizationChoiceMade: boolean;
  existingOrganizationId: string;
  newOrganizationName: string;
  firstOperationCategory: Category | "";
  // Lifecycle & idempotency
  idempotencyKey: string;
  createdBusinessId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SanitizedOnboardingPayload {
  businessName: string;
  legalStructure: LegalStructureType;
  legalStructureLabel: string;
  registered: boolean;
  registeredName: string | null;
  otherLegalStructure: string | null;
  otherRegistered: boolean | null;
  description: string;
  website: string;
  country: string;
  stateRegion: string;
  city: string;
  address: string;
  locationCount: LocationCountIntent;
  activities: Category[];
  activitiesCoLocated: boolean;
  hasVipSection: boolean;
  places: OnboardingPlace[];
  placements: OnboardingPlacement[];
  receivingPayments: ReceivingPaymentMethod[];
  outgoingPayments: OutgoingPaymentMethod[];
  outgoingPaymentOther: string | null;
  recommendedProducts: GrivProduct[];
  additionalCapabilities: AdditionalCapabilityId[];
  organizationChoice: OrganizationChoice;
  existingOrganizationId: string | null;
  newOrganizationName: string | null;
  firstOperationCategory: Category;
}

export interface LocalAccount {
  id: string;
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  phone: string;
  jobTitle: string;
  passwordHash: string;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  createdAt: string;
}

export interface EmailVerificationRecord {
  email: string;
  code: string;
  expiresAt: string;
  consumed: boolean;
  attempts: number;
  maxAttempts: number;
  lastSentAt: string;
  sendCount: number;
}

export interface LocalOrganizationMember {
  userId: string;
  role: "owner" | "admin" | "member";
  status: "Active" | "Suspended";
}

export interface LocalOrganization {
  id: string;
  ownerUserId: string;
  name: string;
  members: LocalOrganizationMember[];
  createdAt: string;
}

export interface LocalZone {
  id: string;
  businessId: string;
  operationId: string;
  parentZoneId: string | null;
  name: string;
  zoneType: "vip" | "section";
  createdAt: string;
}

export interface LocalBusiness {
  verification_note?: string;
  api_requests?: { id: string; scopes: string[]; purpose: string; status: "Request pending" }[];
  id: string;
  owner_user_id: string;
  name: string;
  category: Category;
  organization_id: string | null;
  organization_name: string | null;
  organization_association_status: OrganizationAssociationStatus;
  country: string;
  state_region: string;
  city: string;
  legal_structure_type: LegalStructureType;
  legal_form: string;
  other_legal_structure: string | null;
  is_registered: boolean;
  registered_name: string | null;
  registration_number: string;
  description: string;
  website: string;
  location_count_intent: LocationCountIntent;
  activities_co_located: boolean;
  receiving_payment_preferences: ReceivingPaymentMethod[];
  outgoing_payment_preferences: OutgoingPaymentMethod[];
  outgoing_payment_other: string | null;
  recommended_products: GrivProduct[];
  category_details: Record<string, string>;
  requested_capabilities: string[];
  verification_requirements: string[];
  verification_status: "Information required" | "Under review";
  first_operation_id: string | null;
  created_at: string;
}

export interface LocalLocation {
  id: string;
  business_id: string;
  name: string;
  country: string;
  state_region: string;
  city: string;
  address: string;
  address_pending: boolean;
  created_at: string;
}

export interface LocalOperation {
  id: string;
  business_id: string;
  location_id: string | null;
  location_assignment_status: LocationAssignmentStatus;
  name: string;
  category: Category;
  product_key: GrivProduct;
  setup: Record<string, string>;
  setup_status: OperationSetupStatus;
  created_at: string;
}

export interface LocalMembership {
  workflow_roles?: Record<string, string>;
  id: string;
  business_id: string;
  user_id: string;
  display_name: string;
  email: string;
  role: Role;
  operation_ids: string[];
  status: "Active" | "Suspended";
  created_at: string;
}

export interface LocalInvitation {
  workflow_roles?: Record<string, string>;
  note?: string;
  expires_at?: string;
  id: string;
  business_id: string;
  invited_by_user_id: string;
  invitee_name: string;
  invitee_email: string;
  role: "manager" | "employee" | "developer";
  operation_ids: string[];
  status: "Draft" | "Invited" | "Accepted" | "Declined" | "Expired" | "Revoked";
  accepted_by_user_id: string | null;
  accepted_at: string | null;
  created_at: string;
}

export interface LocalAccessRequest {
  id: string;
  requesterUserId: string;
  requesterEmail: string;
  businessReference: string;
  note: string;
  status: "Pending review";
  createdAt: string;
}

export interface LocalAuditLog {
  id: string;
  actorUserId: string;
  businessId: string | null;
  organizationId: string | null;
  action: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface OnboardingPlatformState {
  version: 1;
  accounts: LocalAccount[];
  activeSessionUserId: string | null;
  verifications: Record<string, EmailVerificationRecord>;
  drafts: BusinessOnboardingDraft[];
  organizations: LocalOrganization[];
  businesses: LocalBusiness[];
  locations: LocalLocation[];
  operations: LocalOperation[];
  zones: LocalZone[];
  memberships: LocalMembership[];
  invitations: LocalInvitation[];
  accessRequests: LocalAccessRequest[];
  auditLogs: LocalAuditLog[];
}

export interface CreateBusinessResult {
  businessId: string;
  locationId: string;
  firstOperationId: string;
  organizationId: string | null;
  organizationAssociationStatus: OrganizationAssociationStatus;
  operationIds: string[];
  zoneIds: string[];
  duplicatePrevented: boolean;
}