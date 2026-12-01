import { describe, expect, it } from "vitest";
import {
  assignOperationLocationInState,
  buildProposedHierarchy,
  commitOnboardingState,
  createBlankOnboardingDraft,
  createBusinessFromOnboarding,
  createEmptyPlatformState,
  createEniStoresFixtureDraft,
  deriveRecommendedProducts,
  getOnboardingState,
  getOrCreateActiveDraft,
  loginAccount,
  ONBOARDING_STORAGE_KEY,
  registerAccount,
  resendVerificationCode,
  resetOnboardingStoreForTests,
  sanitizeDraftForPayload,
  saveOnboardingDraft,
  shouldShowRegisteredName,
  submitAccessRequestInState,
  validateOnboardingStep,
  verifyEmailCode,
} from "@/lib/onboarding";

function setupVerifiedUser(email = "eni@enistores.ng") {
  const start = createEmptyPlatformState();
  const reg = registerAccount(
    start,
    { firstName: "Eni", lastName: "Okon", email, password: "StrongPassword!1" },
    1_700_000_000_000,
    "482913",
  );
  const verified = verifyEmailCode(reg.state, email, "482913", 1_700_000_010_000);
  return { state: verified.state, user: verified.account };
}

describe("Griv Complete Account & Adaptive Business Onboarding (v4)", () => {
  it("Test 1: creates account, enforces strict OTP email verification, and creates no Business automatically", () => {
    const start = createEmptyPlatformState();
    const reg = registerAccount(
      start,
      { firstName: "Ada", lastName: "Eze", email: "ada@example.com", password: "Password123!" },
      1_700_000_000_000,
      "739204",
    );

    expect(reg.account.emailVerified).toBe(false);
    expect(reg.state.activeSessionUserId).toBeNull();
    expect(reg.state.businesses).toHaveLength(0);

    // Duplicate registration rejected
    expect(() =>
      registerAccount(reg.state, {
        firstName: "Ada",
        lastName: "Eze",
        email: "ADA@example.com",
        password: "Password123!",
      }),
    ).toThrow(/already exists/i);

    // Arbitrary 6-digit code rejected
    expect(() =>
      verifyEmailCode(reg.state, "ada@example.com", "123456", 1_700_000_005_000),
    ).toThrow(/Incorrect verification code/i);

    // Expired code rejected
    expect(() =>
      verifyEmailCode(reg.state, "ada@example.com", "739204", 1_700_000_700_000),
    ).toThrow(/expired/i);

    // Unverified login cannot bypass verification
    const unverifiedLogin = loginAccount(reg.state, "ada@example.com", "Password123!");
    expect(unverifiedLogin.requiresVerification).toBe(true);
    expect(unverifiedLogin.state.activeSessionUserId).toBeNull();

    // Unverified user cannot start onboarding draft
    expect(() => getOrCreateActiveDraft(reg.state, reg.account.id)).toThrow(/Verify your email/i);

    // Exact code succeeds and is single-use
    const verified = verifyEmailCode(reg.state, "ada@example.com", "739204", 1_700_000_005_000);
    expect(verified.account.emailVerified).toBe(true);
    expect(verified.state.activeSessionUserId).toBe(verified.account.id);
    expect(verified.state.businesses).toHaveLength(0);

    // Reusing the same code fails
    expect(() =>
      verifyEmailCode(verified.state, "ada@example.com", "739204", 1_700_000_006_000),
    ).toThrow(/already been used/i);

    // Resend cooldown enforced
    expect(() =>
      resendVerificationCode(reg.state, "ada@example.com", 1_700_000_005_000),
    ).toThrow(/Wait/i);
  });

  it("Test 2: verified user skipping setup has genuine empty workspace and cannot self-join by name", () => {
    const { state, user } = setupVerifiedUser("skip@example.com");
    expect(state.businesses).toHaveLength(0);
    expect(state.operations).toHaveLength(0);
    expect(state.memberships).toHaveLength(0);

    const requested = submitAccessRequestInState(state, user.id, "Eni Stores", "Cashier");
    expect(requested.accessRequests).toHaveLength(1);
    expect(requested.accessRequests[0]?.status).toBe("Pending review");
    expect(requested.memberships).toHaveLength(0);
  });

  it("Test 3: Individual (unregistered) hides Registered name and strips stale registered values", () => {
    const { state, user } = setupVerifiedUser();
    const { state: s1, draft } = getOrCreateActiveDraft(state, user.id);
    const { state: s2, draft: d2 } = saveOnboardingDraft(s1, user.id, draft.id, {
      businessName: "Uduak Crafts",
      legalStructure: "limited_company",
      registeredName: "Stale Corp Ltd",
    });
    expect(shouldShowRegisteredName(d2)).toBe(true);

    const { state: s3, draft: d3 } = saveOnboardingDraft(s2, user.id, draft.id, {
      legalStructure: "individual",
      country: "Nigeria",
      stateRegion: "Akwa Ibom",
      city: "Uyo",
      activities: ["store"],
      firstOperationCategory: "store",
    });
    expect(shouldShowRegisteredName(d3)).toBe(false);
    expect(validateOnboardingStep(0, d3).valid).toBe(true);

    const sanitized = sanitizeDraftForPayload(d3);
    expect(sanitized.registered).toBe(false);
    expect(sanitized.registeredName).toBeNull();
    expect(sanitized.otherLegalStructure).toBeNull();
    expect(sanitized.otherRegistered).toBeNull();

    const created = createBusinessFromOnboarding(s3, user.id, d3.id, d3.idempotencyKey);
    const biz = created.state.businesses.find((b) => b.id === created.result.businessId)!;
    expect(biz.is_registered).toBe(false);
    expect(biz.registered_name).toBeNull();
    expect(biz.verification_status).toBe("Information required");
  });

  it("Tests 4, 5 & 6: Other legal structure validation and registered vs unregistered behavior", () => {
    const base = createBlankOnboardingDraft("usr_1");
    // Test 6: Other without description fails
    const missingDesc = { ...base, businessName: "Civic Trust", legalStructure: "other" as const };
    const res6 = validateOnboardingStep(0, missingDesc);
    expect(res6.valid).toBe(false);
    expect(res6.errors["otherLegalStructure"]).toBeTruthy();
    expect(res6.errors["otherRegistered"]).toBeTruthy();

    // Test 4: Other + description + registered Yes reveals Registered name
    const otherYes = {
      ...missingDesc,
      otherLegalStructure: "Cooperative Society",
      otherRegistered: true,
      registeredName: "Civic Cooperative Society Ltd",
    };
    expect(shouldShowRegisteredName(otherYes)).toBe(true);
    expect(validateOnboardingStep(0, otherYes).valid).toBe(true);
    const payloadYes = sanitizeDraftForPayload(otherYes);
    expect(payloadYes.registered).toBe(true);
    expect(payloadYes.registeredName).toBe("Civic Cooperative Society Ltd");
    expect(payloadYes.otherLegalStructure).toBe("Cooperative Society");

    // Test 5: Other + description + registered No hides Registered name & strips stale value
    const otherNo = {
      ...otherYes,
      otherRegistered: false,
    };
    expect(shouldShowRegisteredName(otherNo)).toBe(false);
    expect(validateOnboardingStep(0, otherNo).valid).toBe(true);
    const payloadNo = sanitizeDraftForPayload(otherNo);
    expect(payloadNo.registered).toBe(false);
    expect(payloadNo.registeredName).toBeNull();
  });

  it("Tests 7, 8, 9, 11 & 15: Eni Stores multi-activity mapping, VIP Zone rule, payment preferences, hierarchy & post-creation", () => {
    const { state, user } = setupVerifiedUser();
    const fixture = createEniStoresFixtureDraft(user.id);

    // Test 7: 4 activities -> 2 distinct products (Griv Retail, Griv Serve)
    const recs = deriveRecommendedProducts(fixture.activities);
    expect(fixture.activities).toHaveLength(4);
    expect(recs.map((r) => r.product)).toEqual(["retail", "serve"]);
    expect(recs[0]?.activities.map((a) => a.label)).toEqual(["Supermarket"]);
    expect(recs[1]?.activities.map((a) => a.label)).toEqual([
      "Restaurant",
      "Bar & Lounge",
      "Nightclub",
    ]);

    // Test 8: VIP Zone proposed under Bar & Lounge, removed when Bar & Lounge deselected
    const withVip = buildProposedHierarchy(fixture);
    expect(withVip.zoneCount).toBe(1);
    expect(withVip.operations.find((o) => o.category === "bar")?.zones).toEqual(["VIP Section"]);
    expect(withVip.operations).toHaveLength(4);

    const withoutBar = sanitizeDraftForPayload({
      ...fixture,
      activities: ["supermarket", "restaurant", "nightclub"],
      hasVipSection: true,
    });
    expect(withoutBar.hasVipSection).toBe(false);

    // Test 9: Outgoing Other requires description; Bulk payouts does not auto-activate
    expect(
      validateOnboardingStep(3, {
        ...fixture,
        outgoingPayments: ["Bank transfer", "Other"],
        outgoingPaymentOther: "",
      }).valid,
    ).toBe(false);

    // Create Eni Stores full hierarchy (Tests 11 & 15)
    const { state: s1, draft } = getOrCreateActiveDraft(state, user.id);
    const { state: s2, draft: saved } = saveOnboardingDraft(s1, user.id, draft.id, {
      ...fixture,
      outgoingPayments: ["Bank transfer", "Cash", "Bulk payouts"],
    });
    const created = createBusinessFromOnboarding(s2, user.id, saved.id, saved.idempotencyKey);

    expect(created.result.duplicatePrevented).toBe(false);
    expect(created.state.businesses).toHaveLength(1);
    expect(created.state.locations).toHaveLength(1);
    expect(created.state.operations).toHaveLength(4);
    expect(created.state.zones).toHaveLength(1);

    const biz = created.state.businesses[0]!;
    const loc = created.state.locations[0]!;
    const barOp = created.state.operations.find((o) => o.category === "bar")!;
    const supOp = created.state.operations.find((o) => o.category === "supermarket")!;
    const vipZone = created.state.zones[0]!;

    expect(biz.name).toBe("Eni Stores");
    expect(biz.city).toBe("Uyo");
    expect(biz.state_region).toBe("Akwa Ibom");
    expect(biz.country).toBe("Nigeria");
    expect(biz.recommended_products).toEqual(["retail", "serve"]);
    expect(biz.first_operation_id).toBe(supOp.id);
    expect(biz.verification_status).toBe("Information required");
    expect(loc.name).toBe("Uyo");
    expect(vipZone.name).toBe("VIP Section");
    expect(vipZone.operationId).toBe(barOp.id);
    // Independent setup statuses, not prematurely marked ready
    expect(created.state.operations.every((o) => o.setup_status === "not_started")).toBe(true);
    expect(created.state.auditLogs.some((a) => a.action === "business.created_from_onboarding")).toBe(
      true,
    );

    // Test 13: Duplicate submission returns the exact same Business without creating duplicates
    const dup = createBusinessFromOnboarding(created.state, user.id, saved.id, saved.idempotencyKey);
    expect(dup.result.duplicatePrevented).toBe(true);
    expect(dup.result.businessId).toBe(biz.id);
    expect(dup.state.businesses).toHaveLength(1);
    expect(dup.state.locations).toHaveLength(1);
    expect(dup.state.operations).toHaveLength(4);
    expect(dup.state.zones).toHaveLength(1);
  });

  it("Test 10: multiple locations with different physical sites marks operations as location assignment required", () => {
    const { state, user } = setupVerifiedUser();
    const { state: s1, draft } = getOrCreateActiveDraft(state, user.id);
    const { state: s2, draft: saved } = saveOnboardingDraft(s1, user.id, draft.id, {
      businessName: "Delta Group",
      legalStructure: "limited_company",
      country: "Nigeria",
      stateRegion: "Rivers",
      city: "Port Harcourt",
      locationCount: "multiple",
      activities: ["supermarket", "restaurant"],
      activitiesCoLocated: false,
      firstOperationCategory: "supermarket",
    });

    const created = createBusinessFromOnboarding(s2, user.id, saved.id, saved.idempotencyKey);
    expect(created.state.operations).toHaveLength(2);
    expect(created.state.operations.every((o) => o.location_id === null)).toBe(true);
    expect(
      created.state.operations.every((o) => o.location_assignment_status === "assignment_required"),
    ).toBe(true);

    // Owner can assign a location explicitly afterward
    const op0 = created.state.operations[0]!;
    const loc0 = created.state.locations[0]!;
    const assigned = assignOperationLocationInState(created.state, user.id, op0.id, loc0.id);
    expect(assigned.operations.find((o) => o.id === op0.id)?.location_id).toBe(loc0.id);
    expect(assigned.operations.find((o) => o.id === op0.id)?.location_assignment_status).toBe(
      "assigned",
    );
  });

  it("Test 12: onboarding draft persists in browser storage and resumes with conditional state intact", () => {
    resetOnboardingStoreForTests();
    const { state, user } = setupVerifiedUser("draft@example.com");
    const { state: s1, draft } = getOrCreateActiveDraft(state, user.id);
    const { state: s2 } = saveOnboardingDraft(s1, user.id, draft.id, {
      currentStep: 2,
      businessName: "Resume Cafe",
      legalStructure: "other",
      otherLegalStructure: "Family Trust",
      otherRegistered: true,
      registeredName: "Resume Family Trust",
      country: "Ghana",
      stateRegion: "Greater Accra",
      city: "Accra",
      activities: ["bar"],
      hasVipSection: true,
    });
    commitOnboardingState(s2);

    const raw = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
    expect(raw).toBeTruthy();
    const reloaded = getOnboardingState();
    const resumed = reloaded.drafts.find((d) => d.id === draft.id)!;
    expect(resumed.currentStep).toBe(2);
    expect(resumed.businessName).toBe("Resume Cafe");
    expect(resumed.otherLegalStructure).toBe("Family Trust");
    expect(resumed.hasVipSection).toBe(true);
    resetOnboardingStoreForTests();
  });

  it("Test 14: existing Organization enforces authorization and pending approval while preserving business isolation", () => {
    const { state: s0, user: owner } = setupVerifiedUser("orgowner@example.com");
    const regMember = registerAccount(
      s0,
      { firstName: "Tunde", lastName: "Bello", email: "member@example.com", password: "Password123!" },
      1_700_000_020_000,
      "112233",
    );
    const verifiedMember = verifyEmailCode(regMember.state, "member@example.com", "112233", 1_700_000_025_000);
    const member = verifiedMember.account;

    const withOrgs = {
      ...verifiedMember.state,
      organizations: [
        {
          id: "org_allowed",
          ownerUserId: owner.id,
          name: "Okon Holdings",
          members: [
            { userId: owner.id, role: "owner" as const, status: "Active" as const },
            { userId: member.id, role: "member" as const, status: "Active" as const },
          ],
          createdAt: "2026-12-01T00:00:00.000Z",
        },
        {
          id: "org_secret",
          ownerUserId: owner.id,
          name: "Private Group",
          members: [{ userId: owner.id, role: "owner" as const, status: "Active" as const }],
          createdAt: "2026-12-01T00:00:00.000Z",
        },
      ],
    };

    // Unauthorized org blocked
    const { state: s1, draft: d1 } = getOrCreateActiveDraft(withOrgs, member.id);
    const { state: s2, draft: d2 } = saveOnboardingDraft(s1, member.id, d1.id, {
      businessName: "Attempted Biz",
      legalStructure: "limited_company",
      country: "Nigeria",
      stateRegion: "Lagos",
      city: "Lagos",
      activities: ["restaurant"],
      firstOperationCategory: "restaurant",
      organizationChoice: "existing",
      existingOrganizationId: "org_secret",
    });
    expect(() =>
      createBusinessFromOnboarding(s2, member.id, d2.id, d2.idempotencyKey),
    ).toThrow(/not authorized/i);

    // Authorized member -> business created with pending_approval status
    const { state: s3, draft: d3 } = saveOnboardingDraft(s2, member.id, d2.id, {
      existingOrganizationId: "org_allowed",
    });
    const created = createBusinessFromOnboarding(s3, member.id, d3.id, d3.idempotencyKey);
    expect(created.result.organizationId).toBe("org_allowed");
    expect(created.result.organizationAssociationStatus).toBe("pending_approval");
  });

  it("Test 16: single-location restaurant creates 1 Business, 1 Location, 1 Operation, Griv Serve only, no VIP", () => {
    const { state, user } = setupVerifiedUser("chef@example.com");
    const { state: s1, draft } = getOrCreateActiveDraft(state, user.id);
    const { state: s2, draft: saved } = saveOnboardingDraft(s1, user.id, draft.id, {
      businessName: "Buka House",
      legalStructure: "registered_business",
      country: "Nigeria",
      stateRegion: "Lagos",
      city: "Lagos",
      activities: ["restaurant"],
      firstOperationCategory: "restaurant",
      organizationChoice: "independent",
    });
    const created = createBusinessFromOnboarding(s2, user.id, saved.id, saved.idempotencyKey);
    expect(created.state.businesses).toHaveLength(1);
    expect(created.state.locations).toHaveLength(1);
    expect(created.state.operations).toHaveLength(1);
    expect(created.state.zones).toHaveLength(0);
    expect(created.state.businesses[0]?.recommended_products).toEqual(["serve"]);
    expect(created.state.operations[0]?.category).toBe("restaurant");
  });
});