import { templates, type Category, type Role } from "@/lib/sim/rebuild/model";
import {
  buildVerificationChecklist,
  createBlankOnboardingDraft,
  getActivityOption,
  normalizeDraftState,
  sanitizeDraftForPayload,
  validateFullOnboarding,
} from "./rules";
import type {
  BusinessOnboardingDraft,
  CreateBusinessResult,
  EmailVerificationRecord,
  LocalAccount,
  LocalBusiness,
  LocalInvitation,
  LocalLocation,
  LocalMembership,
  LocalOperation,
  LocalOrganization,
  LocalZone,
  OnboardingPlatformState,
  OrganizationAssociationStatus,
} from "./types";

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 15 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_SENDS = 5;

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function generateSixDigitCode(): string {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return String((arr[0]! % 900000) + 100000);
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

/** Lightweight deterministic hash for browser-only simulated password checks (never real production crypto). */
export function hashSimulatedPassword(raw: string): string {
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `sim_pw_${(h >>> 0).toString(16)}`;
}

export function createEmptyPlatformState(): OnboardingPlatformState {
  return {
    version: 1,
    accounts: [],
    activeSessionUserId: null,
    verifications: {},
    drafts: [],
    organizations: [],
    businesses: [],
    locations: [],
    operations: [],
    zones: [],
    memberships: [],
    invitations: [],
    accessRequests: [],
    auditLogs: [],
  };
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function getAuthorizedOrganizations(
  state: OnboardingPlatformState,
  userId: string,
): LocalOrganization[] {
  return state.organizations.filter(
    (org) =>
      org.ownerUserId === userId ||
      org.members.some((m) => m.userId === userId && m.status === "Active"),
  );
}

export function registerAccount(
  state: OnboardingPlatformState,
  input: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    password: string;
    jobTitle?: string;
  },
  nowMs = Date.now(),
  codeOverride?: string,
): { state: OnboardingPlatformState; account: LocalAccount; verification: EmailVerificationRecord } {
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const email = normalizeEmail(input.email);
  const phone = (input.phone ?? "").trim();
  const jobTitle = (input.jobTitle ?? "").trim();

  if (!firstName) throw new Error("Enter your first name.");
  if (!lastName) throw new Error("Enter your last name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid work email address.");
  if (input.password.length < 8) throw new Error("Password must be at least 8 characters.");

  if (state.accounts.some((a) => normalizeEmail(a.email) === email)) {
    throw new Error("An account with this email already exists. Log in instead.");
  }

  const nowIso = new Date(nowMs).toISOString();
  const account: LocalAccount = {
    id: makeId("usr"),
    firstName,
    lastName,
    displayName: `${firstName} ${lastName}`,
    email,
    phone,
    jobTitle,
    passwordHash: hashSimulatedPassword(input.password),
    emailVerified: false,
    emailVerifiedAt: null,
    createdAt: nowIso,
  };

  const verification: EmailVerificationRecord = {
    email,
    code: codeOverride ?? generateSixDigitCode(),
    expiresAt: new Date(nowMs + OTP_TTL_MS).toISOString(),
    consumed: false,
    attempts: 0,
    maxAttempts: OTP_MAX_ATTEMPTS,
    lastSentAt: nowIso,
    sendCount: 1,
  };

  const nextState: OnboardingPlatformState = {
    ...state,
    accounts: [...state.accounts, account],
    // Account is NOT signed in until email verification succeeds
    activeSessionUserId: null,
    verifications: { ...state.verifications, [email]: verification },
    auditLogs: [
      ...state.auditLogs,
      {
        id: makeId("aud"),
        actorUserId: account.id,
        businessId: null,
        organizationId: null,
        action: "account.registered",
        details: { email, emailVerified: false },
        createdAt: nowIso,
      },
    ],
  };

  return { state: nextState, account, verification };
}

export function resendVerificationCode(
  state: OnboardingPlatformState,
  rawEmail: string,
  nowMs = Date.now(),
  codeOverride?: string,
): { state: OnboardingPlatformState; verification: EmailVerificationRecord } {
  const email = normalizeEmail(rawEmail);
  const account = state.accounts.find((a) => normalizeEmail(a.email) === email);
  if (!account) throw new Error("No pending account was found for that email address.");
  if (account.emailVerified) throw new Error("This email address is already verified. Log in instead.");

  const prev = state.verifications[email];
  if (prev) {
    const elapsed = nowMs - Date.parse(prev.lastSentAt);
    if (elapsed < OTP_RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000);
      throw new Error(`Wait ${waitSec}s before requesting another verification code.`);
    }
    if (prev.sendCount >= OTP_MAX_SENDS) {
      throw new Error("Verification resend limit reached for this session. Wait or use another email.");
    }
  }

  const nowIso = new Date(nowMs).toISOString();
  const verification: EmailVerificationRecord = {
    email,
    code: codeOverride ?? generateSixDigitCode(),
    expiresAt: new Date(nowMs + OTP_TTL_MS).toISOString(),
    consumed: false,
    attempts: 0,
    maxAttempts: OTP_MAX_ATTEMPTS,
    lastSentAt: nowIso,
    sendCount: (prev?.sendCount ?? 0) + 1,
  };

  return {
    state: {
      ...state,
      verifications: { ...state.verifications, [email]: verification },
    },
    verification,
  };
}

export function verifyEmailCode(
  state: OnboardingPlatformState,
  rawEmail: string,
  rawCode: string,
  nowMs = Date.now(),
): { state: OnboardingPlatformState; account: LocalAccount } {
  const email = normalizeEmail(rawEmail);
  const code = rawCode.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(code)) {
    throw new Error("Enter the 6-digit verification code sent to your email.");
  }

  const account = state.accounts.find((a) => normalizeEmail(a.email) === email);
  if (!account) throw new Error("No account found for this email address.");

  const record = state.verifications[email];
  if (!record) throw new Error("No active verification code exists. Request a new code.");
  if (record.consumed) throw new Error("This verification code has already been used. Request a new code.");
  if (record.attempts >= record.maxAttempts) {
    throw new Error("Too many incorrect attempts. Request a new verification code.");
  }
  if (nowMs > Date.parse(record.expiresAt)) {
    throw new Error("This verification code has expired. Request a new code.");
  }
  if (record.code !== code) {
    const updatedRecord: EmailVerificationRecord = {
      ...record,
      attempts: record.attempts + 1,
    };
    const remaining = record.maxAttempts - updatedRecord.attempts;
    const err = new Error(
      remaining > 0
        ? `Incorrect verification code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
        : "Too many incorrect attempts. Request a new verification code.",
    ) as Error & { nextState?: OnboardingPlatformState };
    err.nextState = {
      ...state,
      verifications: { ...state.verifications, [email]: updatedRecord },
    };
    throw err;
  }

  const nowIso = new Date(nowMs).toISOString();
  const verifiedAccount: LocalAccount = {
    ...account,
    emailVerified: true,
    emailVerifiedAt: nowIso,
  };

  const nextState: OnboardingPlatformState = {
    ...state,
    accounts: state.accounts.map((a) => (a.id === account.id ? verifiedAccount : a)),
    activeSessionUserId: verifiedAccount.id,
    verifications: {
      ...state.verifications,
      [email]: { ...record, consumed: true, attempts: record.attempts + 1 },
    },
    auditLogs: [
      ...state.auditLogs,
      {
        id: makeId("aud"),
        actorUserId: verifiedAccount.id,
        businessId: null,
        organizationId: null,
        action: "account.email_verified",
        details: { email },
        createdAt: nowIso,
      },
    ],
  };

  return { state: nextState, account: verifiedAccount };
}

export function loginAccount(
  state: OnboardingPlatformState,
  rawEmail: string,
  password: string,
): { state: OnboardingPlatformState; account: LocalAccount; requiresVerification: boolean } {
  const email = normalizeEmail(rawEmail);
  const account = state.accounts.find((a) => normalizeEmail(a.email) === email);
  if (!account || account.passwordHash !== hashSimulatedPassword(password)) {
    throw new Error("Invalid email or password.");
  }
  if (!account.emailVerified) {
    return { state: { ...state, activeSessionUserId: null }, account, requiresVerification: true };
  }
  return {
    state: { ...state, activeSessionUserId: account.id },
    account,
    requiresVerification: false,
  };
}

export function logoutAccount(state: OnboardingPlatformState): OnboardingPlatformState {
  return { ...state, activeSessionUserId: null };
}

export function requireVerifiedUser(state: OnboardingPlatformState, userId: string): LocalAccount {
  const account = state.accounts.find((a) => a.id === userId);
  if (!account) throw new Error("Sign in with your Griv account to continue.");
  if (!account.emailVerified) {
    throw new Error("Verify your email address before accessing your workspace or creating a business.");
  }
  return account;
}

export function getOrCreateActiveDraft(
  state: OnboardingPlatformState,
  userId: string,
  nowIso = new Date().toISOString(),
): { state: OnboardingPlatformState; draft: BusinessOnboardingDraft } {
  requireVerifiedUser(state, userId);
  const existing = state.drafts.find(
    (d) => d.ownerUserId === userId && d.status === "in_progress",
  );
  if (existing) {
    return { state, draft: existing };
  }
  const draft = createBlankOnboardingDraft(userId, nowIso);
  return {
    state: { ...state, drafts: [...state.drafts, draft] },
    draft,
  };
}

export function saveOnboardingDraft(
  state: OnboardingPlatformState,
  userId: string,
  draftId: string,
  patch: Partial<Omit<BusinessOnboardingDraft, "id" | "ownerUserId" | "idempotencyKey" | "createdAt">>,
  nowIso = new Date().toISOString(),
): { state: OnboardingPlatformState; draft: BusinessOnboardingDraft } {
  requireVerifiedUser(state, userId);
  const current = state.drafts.find((d) => d.id === draftId && d.ownerUserId === userId);
  if (!current) throw new Error("Onboarding draft not found.");
  if (current.status === "completed") {
    return { state, draft: current };
  }
  const merged = normalizeDraftState({
    ...current,
    ...patch,
    updatedAt: nowIso,
  });
  return {
    state: {
      ...state,
      drafts: state.drafts.map((d) => (d.id === draftId ? merged : d)),
    },
    draft: merged,
  };
}

export function createBusinessFromOnboarding(
  state: OnboardingPlatformState,
  userId: string,
  draftId: string,
  idempotencyKey: string,
  nowIso = new Date().toISOString(),
): { state: OnboardingPlatformState; result: CreateBusinessResult } {
  const account = requireVerifiedUser(state, userId);
  const draft = state.drafts.find(
    (d) => (d.id === draftId || d.idempotencyKey === idempotencyKey) && d.ownerUserId === userId,
  );
  if (!draft) throw new Error("Onboarding draft not found for this account.");

  // Idempotency check: prevent duplicate Businesses/Locations/Operations/Zones
  if (draft.status === "completed" && draft.createdBusinessId) {
    const existingBiz = state.businesses.find((b) => b.id === draft.createdBusinessId);
    if (existingBiz) {
      const existingLocs = state.locations.filter((l) => l.business_id === existingBiz.id);
      const existingOps = state.operations.filter((o) => o.business_id === existingBiz.id);
      const existingZones = state.zones.filter((z) => z.businessId === existingBiz.id);
      return {
        state,
        result: {
          businessId: existingBiz.id,
          locationId: existingLocs[0]?.id ?? "",
          firstOperationId: existingBiz.first_operation_id ?? existingOps[0]?.id ?? "",
          organizationId: existingBiz.organization_id,
          organizationAssociationStatus: existingBiz.organization_association_status,
          operationIds: existingOps.map((o) => o.id),
          zoneIds: existingZones.map((z) => z.id),
          duplicatePrevented: true,
        },
      };
    }
  }

  const authorizedOrgs = getAuthorizedOrganizations(state, userId);
  const authorizedOrgIds = authorizedOrgs.map((o) => o.id);

  // Enforce explicit authorization when attempting to join an existing Organization
  if (draft.organizationChoice === "existing") {
    if (!draft.existingOrganizationId || !authorizedOrgIds.includes(draft.existingOrganizationId)) {
      throw new Error("You are not authorized to associate this business with the selected Organization.");
    }
  }

  const validation = validateFullOnboarding(draft, authorizedOrgIds);
  if (!validation.valid) {
    const firstErr = Object.values(validation.errors)[0] ?? "Complete all required onboarding fields.";
    throw new Error(firstErr);
  }

  const payload = sanitizeDraftForPayload(draft);
  const verificationRequirements = buildVerificationChecklist(payload);

  let nextOrganizations = [...state.organizations];
  let organizationId: string | null = null;
  let organizationName: string | null = null;
  let organizationAssociationStatus: OrganizationAssociationStatus = "none";

  if (payload.organizationChoice === "new" && payload.newOrganizationName) {
    const newOrg: LocalOrganization = {
      id: makeId("org"),
      ownerUserId: userId,
      name: payload.newOrganizationName,
      members: [{ userId, role: "owner", status: "Active" }],
      createdAt: nowIso,
    };
    nextOrganizations = [...nextOrganizations, newOrg];
    organizationId = newOrg.id;
    organizationName = newOrg.name;
    organizationAssociationStatus = "approved";
  } else if (payload.organizationChoice === "existing" && payload.existingOrganizationId) {
    const org = authorizedOrgs.find((o) => o.id === payload.existingOrganizationId);
    if (!org) {
      throw new Error("Selected Organization is not authorized for your account.");
    }
    organizationId = org.id;
    organizationName = org.name;
    const member = org.members.find((m) => m.userId === userId && m.status === "Active");
    const isOrgAdmin =
      org.ownerUserId === userId || member?.role === "owner" || member?.role === "admin";
    organizationAssociationStatus = isOrgAdmin ? "approved" : "pending_approval";
  }

  const businessId = makeId("biz");

  // One Location per place the owner named; older drafts have a single city instead.
  const placeLocationIds = new Map<string, string>();
  const newLocations: LocalLocation[] = payload.places.map((place, index) => {
    const id = makeId("loc");
    placeLocationIds.set(place.id, id);
    const address = index === 0 ? payload.address : "";
    return {
      id,
      business_id: businessId,
      name: place.name,
      country: payload.country,
      state_region: payload.stateRegion,
      city: place.name,
      address,
      address_pending: !address,
      created_at: nowIso,
    };
  });
  if (newLocations.length === 0) {
    newLocations.push({
      id: makeId("loc"),
      business_id: businessId,
      name: payload.city,
      country: payload.country,
      state_region: payload.stateRegion,
      city: payload.city,
      address: payload.address,
      address_pending: !payload.address,
      created_at: nowIso,
    });
  }
  const locationId = newLocations[0]?.id ?? "";
  const placeFlow = payload.places.length > 0;

  const newOperations: LocalOperation[] = [];
  const newZones: LocalZone[] = [];
  let firstOperationId = "";

  for (const cat of payload.activities) {
    const opt = getActivityOption(cat);
    // Where this activity runs: each chosen place, or the single older-style location.
    const sites: { locationId: string | null; placeName: string; vip: boolean }[] = placeFlow
      ? payload.placements
          .filter((p) => p.activity === cat)
          .map((p) => ({
            locationId: placeLocationIds.get(p.placeId) ?? null,
            placeName: payload.places.find((pl) => pl.id === p.placeId)?.name ?? "",
            vip: p.vip,
          }))
      : payload.activitiesCoLocated
        ? [{ locationId, placeName: payload.city, vip: cat === "bar" && payload.hasVipSection }]
        : [];
    if (sites.length === 0) {
      sites.push({ locationId: null, placeName: "", vip: cat === "bar" && payload.hasVipSection });
    }
    for (const site of sites) {
      const opId = makeId("op");
      newOperations.push({
        id: opId,
        business_id: businessId,
        location_id: site.locationId,
        location_assignment_status: site.locationId ? "assigned" : "assignment_required",
        name: sites.length > 1 && site.placeName ? `${opt.label} (${site.placeName})` : opt.label,
        category: cat,
        product_key: opt.product,
        setup: {},
        setup_status: "not_started",
        created_at: nowIso,
      });
      if (cat === payload.firstOperationCategory && !firstOperationId) {
        firstOperationId = opId;
      }
      if (cat === "bar" && site.vip) {
        newZones.push({
          id: makeId("zn"),
          businessId,
          operationId: opId,
          parentZoneId: null,
          name: "VIP Section",
          zoneType: "vip",
          createdAt: nowIso,
        });
      }
    }
  }

  if (!firstOperationId && newOperations[0]) {
    firstOperationId = newOperations[0].id;
  }

  const business: LocalBusiness = {
    id: businessId,
    owner_user_id: userId,
    name: payload.businessName,
    category: payload.firstOperationCategory,
    organization_id: organizationId,
    organization_name: organizationName,
    organization_association_status: organizationAssociationStatus,
    country: payload.country,
    state_region: payload.stateRegion,
    city: payload.city,
    legal_structure_type: payload.legalStructure,
    legal_form: payload.legalStructureLabel,
    other_legal_structure: payload.otherLegalStructure,
    is_registered: payload.registered,
    registered_name: payload.registeredName,
    registration_number: "",
    description: payload.description,
    website: payload.website,
    location_count_intent: payload.locationCount,
    activities_co_located: payload.activitiesCoLocated,
    receiving_payment_preferences: payload.receivingPayments,
    outgoing_payment_preferences: payload.outgoingPayments,
    outgoing_payment_other: payload.outgoingPaymentOther,
    recommended_products: payload.recommendedProducts,
    category_details: {},
    requested_capabilities: [...payload.additionalCapabilities],
    verification_requirements: verificationRequirements,
    verification_status: "Information required",
    first_operation_id: firstOperationId || null,
    created_at: nowIso,
  };

  const ownerMembership: LocalMembership = {
    id: makeId("mem"),
    business_id: businessId,
    user_id: userId,
    display_name: account.displayName,
    email: account.email,
    role: "owner",
    operation_ids: newOperations.map((o) => o.id),
    status: "Active",
    created_at: nowIso,
  };

  const completedDraft: BusinessOnboardingDraft = {
    ...draft,
    status: "completed",
    currentStep: 6,
    createdBusinessId: businessId,
    updatedAt: nowIso,
  };

  const nextState: OnboardingPlatformState = {
    ...state,
    organizations: nextOrganizations,
    businesses: [...state.businesses, business],
    locations: [...state.locations, ...newLocations],
    operations: [...state.operations, ...newOperations],
    zones: [...state.zones, ...newZones],
    memberships: [...state.memberships, ownerMembership],
    drafts: state.drafts.map((d) => (d.id === draft.id ? completedDraft : d)),
    auditLogs: [
      ...state.auditLogs,
      {
        id: makeId("aud"),
        actorUserId: userId,
        businessId,
        organizationId,
        action: "business.created_from_onboarding",
        details: {
          businessName: business.name,
          legalStructure: payload.legalStructure,
          registered: payload.registered,
          registeredNamePresent: Boolean(payload.registeredName),
          operationCount: newOperations.length,
          recommendedProducts: payload.recommendedProducts,
          zoneCount: newZones.length,
          organizationAssociationStatus,
          activitiesCoLocated: payload.activitiesCoLocated,
        },
        createdAt: nowIso,
      },
    ],
  };

  return {
    state: nextState,
    result: {
      businessId,
      locationId,
      firstOperationId,
      organizationId,
      organizationAssociationStatus,
      operationIds: newOperations.map((o) => o.id),
      zoneIds: newZones.map((z) => z.id),
      duplicatePrevented: false,
    },
  };
}

export function saveOperationSetupInState(
  state: OnboardingPlatformState,
  userId: string,
  operationId: string,
  nextSetup: Record<string, string>,
): OnboardingPlatformState {
  requireVerifiedUser(state, userId);
  const op = state.operations.find((o) => o.id === operationId);
  if (!op) throw new Error("Operation not found.");
  const tasks = templates[op.category].tasks;
  const filledCount = tasks.filter((t) => Boolean(nextSetup[t]?.trim())).length;
  const hasLocation = op.location_id !== null && op.location_assignment_status === "assigned";
  const setupStatus =
    filledCount === 0
      ? "not_started"
      : filledCount === tasks.length && hasLocation
        ? "ready"
        : "in_progress";
  return {
    ...state,
    operations: state.operations.map((o) =>
      o.id === operationId ? { ...o, setup: nextSetup, setup_status: setupStatus } : o,
    ),
  };
}

export function assignOperationLocationInState(
  state: OnboardingPlatformState,
  userId: string,
  operationId: string,
  locationId: string,
): OnboardingPlatformState {
  requireVerifiedUser(state, userId);
  const op = state.operations.find((o) => o.id === operationId);
  const loc = state.locations.find((l) => l.id === locationId);
  if (!op || !loc || op.business_id !== loc.business_id) {
    throw new Error("Choose a valid location belonging to this business.");
  }
  return {
    ...state,
    operations: state.operations.map((o) =>
      o.id === operationId
        ? { ...o, location_id: locationId, location_assignment_status: "assigned" }
        : o,
    ),
  };
}

export function addLocationInState(
  state: OnboardingPlatformState,
  userId: string,
  businessId: string,
  name: string,
  address: string,
  nowIso = new Date().toISOString(),
): OnboardingPlatformState {
  requireVerifiedUser(state, userId);
  const biz = state.businesses.find((b) => b.id === businessId);
  if (!biz) throw new Error("Business not found.");
  const loc: LocalLocation = {
    id: makeId("loc"),
    business_id: businessId,
    name: name.trim(),
    country: biz.country,
    state_region: biz.state_region,
    city: name.trim(),
    address: address.trim(),
    address_pending: !address.trim(),
    created_at: nowIso,
  };
  return { ...state, locations: [...state.locations, loc] };
}

export function addOperationInState(
  state: OnboardingPlatformState,
  userId: string,
  businessId: string,
  locationId: string,
  name: string,
  category: Category,
  nowIso = new Date().toISOString(),
): OnboardingPlatformState {
  requireVerifiedUser(state, userId);
  const opt = getActivityOption(category);
  const op: LocalOperation = {
    id: makeId("op"),
    business_id: businessId,
    location_id: locationId || null,
    location_assignment_status: locationId ? "assigned" : "assignment_required",
    name: name.trim(),
    category,
    product_key: opt.product,
    setup: {},
    setup_status: "not_started",
    created_at: nowIso,
  };
  return { ...state, operations: [...state.operations, op] };
}

export function createInvitationInState(
  state: OnboardingPlatformState,
  input: {
    businessId: string;
    invitedByUserId: string;
    inviteeName: string;
    inviteeEmail: string;
    role: "manager" | "employee" | "developer";
    operationIds: string[];
    workflowRoles?: Record<string, string>;
    note?: string;
    draft?: boolean;
  },
  nowIso = new Date().toISOString(),
): OnboardingPlatformState {
  requireVerifiedUser(state, input.invitedByUserId);
  const owner = state.businesses.find(b => b.id === input.businessId);
  const manager = state.memberships.find(m => m.business_id === input.businessId && m.user_id === input.invitedByUserId && m.status === "Active" && ["owner","manager"].includes(m.role));
  if (!owner || (owner.owner_user_id !== input.invitedByUserId && !manager)) throw new Error("Business management assignment required.");
  if (!input.operationIds.length || input.operationIds.some(id => !state.operations.some(o => o.id === id && o.business_id === input.businessId))) throw new Error("Choose operations within this business.");
  if (!/\S+@\S+\.\S+/.test(input.inviteeEmail)) throw new Error("Enter a valid email.");
  const inv: LocalInvitation = {
    id: makeId("inv"),
    business_id: input.businessId,
    invited_by_user_id: input.invitedByUserId,
    invitee_name: input.inviteeName.trim(),
    invitee_email: normalizeEmail(input.inviteeEmail),
    role: input.role,
    operation_ids: [...input.operationIds],
    status: input.draft ? "Draft" : "Invited",
    workflow_roles: input.workflowRoles ?? {},
    note: input.note ?? "",
    expires_at: new Date(new Date(nowIso).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    accepted_by_user_id: null,
    accepted_at: null,
    created_at: nowIso,
  };
  return { ...state, invitations: [inv, ...state.invitations] };
}

export function acceptInvitationInState(
  state: OnboardingPlatformState,
  userId: string,
  invitationId: string,
  nowIso = new Date().toISOString(),
): { state: OnboardingPlatformState; businessId: string; firstOperationId: string | null } {
  const account = requireVerifiedUser(state, userId);
  const inv = state.invitations.find(
    (i) =>
      i.id === invitationId &&
      i.status === "Invited" &&
      (!i.expires_at || i.expires_at > nowIso) &&
      normalizeEmail(i.invitee_email) === normalizeEmail(account.email),
  );
  if (!inv) throw new Error("No pending invitation was found for this account.");

  const existingMem = state.memberships.find(
    (m) => m.business_id === inv.business_id && m.user_id === userId,
  );
  const membership: LocalMembership = existingMem
    ? {
        ...existingMem,
        workflow_roles: inv.workflow_roles ?? {},
        role: inv.role as Role,
        operation_ids: [...inv.operation_ids],
        status: "Active",
        display_name: account.displayName,
      }
    : {
        id: makeId("mem"),
        business_id: inv.business_id,
        user_id: userId,
        display_name: account.displayName,
        email: account.email,
        workflow_roles: inv.workflow_roles ?? {},
        role: inv.role as Role,
        operation_ids: [...inv.operation_ids],
        status: "Active",
        created_at: nowIso,
      };

  const nextMemberships = existingMem
    ? state.memberships.map((m) => (m.id === existingMem.id ? membership : m))
    : [...state.memberships, membership];

  const nextInvitations = state.invitations.map((i) =>
    i.id === inv.id
      ? { ...i, status: "Accepted" as const, accepted_by_user_id: userId, accepted_at: nowIso }
      : i,
  );

  return {
    state: {
      ...state,
      memberships: nextMemberships,
      invitations: nextInvitations,
    },
    businessId: inv.business_id,
    firstOperationId: inv.operation_ids[0] ?? null,
  };
}

export function submitAccessRequestInState(
  state: OnboardingPlatformState,
  userId: string,
  businessReference: string,
  note: string,
  nowIso = new Date().toISOString(),
): OnboardingPlatformState {
  const account = requireVerifiedUser(state, userId);
  if (!businessReference.trim()) throw new Error("Enter the business name or reference.");
  // Strictly records a pending request only — NEVER grants access to any Business!
  return {
    ...state,
    accessRequests: [
      {
        id: makeId("req"),
        requesterUserId: userId,
        requesterEmail: account.email,
        businessReference: businessReference.trim(),
        note: note.trim(),
        status: "Pending review",
        createdAt: nowIso,
      },
      ...state.accessRequests,
    ],
  };
}

export function createEniStoresFixtureDraft(ownerUserId: string): BusinessOnboardingDraft {
  const base = createBlankOnboardingDraft(ownerUserId);
  return normalizeDraftState({
    ...base,
    businessName: "Eni Stores",
    legalStructure: "limited_company",
    registeredName: "Eni Stores Limited",
    description: "Multi-activity retail and hospitality venue in Uyo.",
    website: "",
    country: "Nigeria",
    stateRegion: "Akwa Ibom",
    city: "Uyo",
    address: "",
    locationCount: "single",
    activities: ["supermarket", "restaurant", "bar", "nightclub"],
    activitiesCoLocated: true,
    hasVipSection: true,
    receivingPayments: ["Cash", "Bank transfer", "Card terminal"],
    outgoingPayments: ["Bank transfer", "Cash"],
    additionalCapabilities: ["Shared inventory", "Workforce management", "Business reporting"],
    organizationChoice: "independent",
    firstOperationCategory: "supermarket",
  });
}