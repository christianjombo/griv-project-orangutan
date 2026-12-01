import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { routeTree } from "@/routeTree.gen";
import {
  blankBusinessDraft,
  buildIntendedOperations,
  dynamicRegistrationPlan,
  GRIV_ENVIRONMENTS,
  registrationIdentifierLabel,
  validateBusinessDetailsStep,
  validateBusinessLocationStep,
  workspaceCreateBusinessAction,
} from "@/lib/sim/rebuild/registration";
import { sanitizeRedirect } from "@/lib/account/auth";

describe("Separated registration & business creation journeys", () => {
  it("routes production business creation strictly to /businesses/new", () => {
    expect(workspaceCreateBusinessAction()).toMatchObject({
      to: "/businesses/new",
      label: "Create a business",
    });
  });

  it("keeps Griv Production, Griv Demo, and Griv Developer Sandbox as separate environments", () => {
    expect(Object.keys(GRIV_ENVIRONMENTS)).toEqual([
      "production",
      "demo",
      "developer_sandbox",
    ]);
  });

  it("never repeats personal identity fields in BusinessRegistrationDraft", () => {
    const keys = Object.keys(blankBusinessDraft());
    expect(keys).not.toContain("name");
    expect(keys).not.toContain("email");
    expect(keys).not.toContain("password");
  });

  it("adapts registration fields and verification requirements across categories", () => {
    const restaurant = dynamicRegistrationPlan({
      category: "restaurant",
      legalForm: "Sole proprietor",
      country: "Nigeria",
    });
    const pharmacy = dynamicRegistrationPlan({
      category: "pharmacy",
      legalForm: "Registered company",
      country: "Nigeria",
    });
    const hotel = dynamicRegistrationPlan({
      category: "hotel",
      legalForm: "Registered company",
      country: "United Kingdom",
      intendedCategories: ["restaurant", "bar"],
      requestedCapabilities: ["Bulk Payouts", "API Access"],
    });

    expect(restaurant.categoryFields).toEqual(["Service style"]);
    expect(restaurant.identifierLabel).toBeNull();
    expect(pharmacy.categoryFields).toContain("PCN premises license reference");
    expect(pharmacy.identifierLabel).toBe("CAC registration number");
    expect(pharmacy.verificationChecklist.some((item) => item.includes("Pharmacy authorization"))).toBe(true);

    expect(hotel.identifierLabel).toBe("Companies House number");
    expect(hotel.categoryFields).toContain("Number of rooms");
    expect(hotel.verificationChecklist.some((item) => item.includes("Bulk Payouts"))).toBe(true);
    expect(hotel.verificationChecklist.some((item) => item.includes("API Access"))).toBe(true);
    expect(hotel.verificationChecklist.some((item) => item.includes("Food service"))).toBe(true);
  });

  it("adapts registration identifiers by legal form and jurisdiction", () => {
    expect(registrationIdentifierLabel("Registered company", "Nigeria")).toBe("CAC registration number");
    expect(registrationIdentifierLabel("Registered company", "Ghana")).toBe("Registrar General number");
    expect(registrationIdentifierLabel("Registered company", "Kenya")).toBe(
      "Business Registration Service number",
    );
    expect(registrationIdentifierLabel("Partnership", "Nigeria")).toContain("Partnership");
    expect(registrationIdentifierLabel("Sole proprietor", "Nigeria")).toBeNull();
  });

  it("validates business details and multiple intended operations cleanly", () => {
    const draft = blankBusinessDraft();
    expect(validateBusinessDetailsStep(draft)).toBe("Enter your business name.");

    const registeredCompanyDraft = {
      ...draft,
      category: "hotel" as const,
      businessName: "Marina Grand",
      city: "Lagos",
      country: "Nigeria",
      legalForm: "Registered company",
      details: {
        "Number of rooms": "48",
        "Property type": "Boutique hotel",
        "Guest check-in & front desk hours": "24/7",
      },
    };
    expect(validateBusinessDetailsStep(registeredCompanyDraft)).toContain("CAC registration number");

    const completeDetails = { ...registeredCompanyDraft, registrationNumber: "RC-000123" };
    expect(validateBusinessDetailsStep(completeDetails)).toBeNull();

    const withLocation = {
      ...completeDetails,
      locationName: "Victoria Island",
      address: "10 Marina Road",
      primaryOperationName: "Hotel Rooms",
      extraOperations: [{ name: "Lobby Restaurant", category: "restaurant" as const }],
    };
    expect(validateBusinessLocationStep(withLocation)).toBeNull();
    expect(buildIntendedOperations(withLocation)).toEqual([
      { name: "Hotel Rooms", category: "hotel" },
      { name: "Lobby Restaurant", category: "restaurant" },
    ]);
  });

  it("sanitizes post-auth redirect paths to same-origin routes only", () => {
    expect(sanitizeRedirect("/businesses/new")).toBe("/businesses/new");
    expect(sanitizeRedirect("/invitations")).toBe("/invitations");
    expect(sanitizeRedirect("https://evil.example/phish")).toBe("/account/welcome");
    expect(sanitizeRedirect("//evil.example")).toBe("/account/welcome");
  });

  it("registers all separated journey routes in the TanStack route tree", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    for (const path of [
      "/register",
      "/auth",
      "/auth/callback",
      "/reset-password",
      "/account/welcome",
      "/businesses/new",
      "/invitations",
      "/explore",
    ]) {
      expect(router.matchRoutes(path).at(-1)?.routeId).toBe(path);
    }
  });
});