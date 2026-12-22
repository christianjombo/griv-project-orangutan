import { describe, expect, it } from "vitest";
import {
  addPlace,
  createBusinessFromOnboarding,
  createEmptyPlatformState,
  getOrCreateActiveDraft,
  registerAccount,
  removePlace,
  saveOnboardingDraft,
  setPlacementVip,
  setupStepBlocker,
  togglePlacement,
  verifyEmailCode,
} from "@/lib/onboarding";

function verifiedUser() {
  const email = "eni@enistores.ng";
  const reg = registerAccount(
    createEmptyPlatformState(),
    { firstName: "Eni", lastName: "Okon", email, password: "StrongPassword!1" },
    1_700_000_000_000,
    "482913",
  );
  const verified = verifyEmailCode(reg.state, email, "482913", 1_700_000_010_000);
  return { state: verified.state, user: verified.account };
}

describe("Places-based business setup", () => {
  it("tells the owner what is still missing on each step", () => {
    const { state, user } = verifiedUser();
    let { state: s, draft } = getOrCreateActiveDraft(state, user.id);
    const save = (patch: Parameters<typeof saveOnboardingDraft>[3]) => {
      ({ state: s, draft } = saveOnboardingDraft(s, user.id, draft.id, patch));
    };

    expect(setupStepBlocker(0, draft)).toBe("Enter your business name");
    save({ businessName: "Eni Stores" });
    expect(setupStepBlocker(0, draft)).toBeNull();

    expect(setupStepBlocker(1, draft)).toBe("Pick at least one thing you run");
    save({ activities: ["supermarket"] });
    expect(setupStepBlocker(1, draft)).toBe("Add your first place");
    save(addPlace(draft, "uyo", "Uyo")!);
    expect(setupStepBlocker(1, draft)).toBe("Choose where Supermarket runs");
    save(addPlace(draft, "lekki", "Lekki")!);
    save(togglePlacement(draft, "supermarket", "uyo"));
    expect(setupStepBlocker(1, draft)).toBe(
      "Nothing runs in Lekki yet. Choose something or remove it",
    );
    save(removePlace(draft, "lekki"));
    expect(setupStepBlocker(1, draft)).toBeNull();

    expect(setupStepBlocker(2, draft)).toBe("Choose one");
    save({ organizationChoiceMade: true, organizationChoice: "new" });
    expect(setupStepBlocker(2, draft)).toBe("Enter the group name");
    save({ newOrganizationName: "Eni Holdings" });
    expect(setupStepBlocker(2, draft)).toBeNull();
  });

  it("rejects an empty or repeated place name", () => {
    const base = { places: [{ id: "uyo", name: "Uyo" }], placements: [] };
    expect(addPlace(base, "x", "  ")).toBeNull();
    expect(addPlace(base, "x", " uyo ")).toBeNull();
  });

  it("drops what ran at a place when the place or activity is removed", () => {
    const { state, user } = verifiedUser();
    const { state: s1, draft } = getOrCreateActiveDraft(state, user.id);
    const placed = setPlacementVip(
      togglePlacement(addPlace(draft, "lekki", "Lekki")!, "bar", "lekki"),
      "lekki",
      true,
    );
    const { state: s2, draft: d2 } = saveOnboardingDraft(s1, user.id, draft.id, {
      activities: ["bar"],
      ...placed,
    });
    expect(d2.placements).toEqual([{ activity: "bar", placeId: "lekki", vip: true }]);
    const { draft: d3 } = saveOnboardingDraft(s2, user.id, draft.id, { activities: [] });
    expect(d3.placements).toEqual([]);
  });

  it("creates one location per place and one operation for each thing run there", () => {
    const { state, user } = verifiedUser();
    const { state: s1, draft } = getOrCreateActiveDraft(state, user.id);
    let places = addPlace(addPlace(draft, "uyo", "Uyo")!, "lekki", "Lekki")!;
    places = togglePlacement(places, "supermarket", "uyo");
    places = togglePlacement(places, "hotel", "lekki");
    places = togglePlacement(places, "bar", "lekki");
    places = setPlacementVip(places, "lekki", true);
    const { state: s2, draft: saved } = saveOnboardingDraft(s1, user.id, draft.id, {
      businessName: "Eni Stores",
      legalStructure: "registered_business",
      activities: ["supermarket", "hotel", "bar"],
      ...places,
      organizationChoiceMade: true,
      organizationChoice: "new",
      newOrganizationName: "Eni Holdings",
    });

    const { state: done, result } = createBusinessFromOnboarding(
      s2,
      user.id,
      saved.id,
      saved.idempotencyKey,
    );
    const locations = done.locations.filter((l) => l.business_id === result.businessId);
    const operations = done.operations.filter((o) => o.business_id === result.businessId);
    const at = (category: string) =>
      locations.find((l) => l.id === operations.find((o) => o.category === category)?.location_id)
        ?.name;

    expect(locations.map((l) => l.name)).toEqual(["Uyo", "Lekki"]);
    expect(operations).toHaveLength(3);
    expect(at("supermarket")).toBe("Uyo");
    expect(at("hotel")).toBe("Lekki");
    expect(at("bar")).toBe("Lekki");
    expect(operations.every((o) => o.location_assignment_status === "assigned")).toBe(true);

    const bar = operations.find((o) => o.category === "bar")!;
    expect(done.zones.map((z) => z.operationId)).toEqual([bar.id]);

    const biz = done.businesses.find((b) => b.id === result.businessId)!;
    expect(biz.is_registered).toBe(true);
    expect(biz.organization_name).toBe("Eni Holdings");
    expect(biz.first_operation_id).toBe(operations.find((o) => o.category === "supermarket")!.id);
  });

  it("creates the same thing in two places as two operations, and nothing without a place", () => {
    const { state, user } = verifiedUser();
    const { state: s1, draft } = getOrCreateActiveDraft(state, user.id);
    let places = addPlace(addPlace(draft, "uyo", "Uyo")!, "lekki", "Lekki")!;
    places = togglePlacement(places, "supermarket", "uyo");
    places = togglePlacement(places, "supermarket", "lekki");
    const { state: s2, draft: saved } = saveOnboardingDraft(s1, user.id, draft.id, {
      businessName: "Eni Stores",
      activities: ["supermarket", "restaurant"],
      ...places,
      organizationChoiceMade: true,
      organizationChoice: "independent",
    });
    expect(() =>
      createBusinessFromOnboarding(s2, user.id, saved.id, saved.idempotencyKey),
    ).toThrow("Choose where Restaurant runs.");

    const { state: s3, draft: fixed } = saveOnboardingDraft(s2, user.id, saved.id, {
      activities: ["supermarket"],
    });
    const { state: done, result } = createBusinessFromOnboarding(
      s3,
      user.id,
      fixed.id,
      fixed.idempotencyKey,
    );
    expect(done.operations.filter((o) => o.business_id === result.businessId).map((o) => o.name)).toEqual([
      "Supermarket (Uyo)",
      "Supermarket (Lekki)",
    ]);
  });
});
