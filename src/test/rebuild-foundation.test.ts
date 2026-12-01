import { describe, expect, it } from "vitest";
import { generatePlatformDataset } from "@/lib/sim/rebuild/dataset";
import {
  blankDraft,
  createBusiness,
  registrationFields,
  requestScope,
  reviewSandboxScope,
  setupReady,
  templates,
  visibleOperations,
  canManage,
  type Draft,
} from "@/lib/sim/rebuild/model";
function completeDraft(): Draft {
  return {
    ...blankDraft(),
    name: "Ada",
    email: "ada@example.test",
    businessName: "Ada Restaurant",
    city: "Uyo",
    locationName: "Uyo branch",
    address: "Fictional address",
    operationName: "Restaurant",
    details: { "Service style": "Counter service" },
  };
}
describe("Unified operations foundation", () => {
  it("keeps the new dataset deterministic", () =>
    expect(generatePlatformDataset()).toEqual(generatePlatformDataset()));
  it("allows a standalone business without an organization", () => {
    const s = createBusiness(generatePlatformDataset(), completeDraft(), "ada");
    expect(s.businesses.find((b) => b.id === "ada")?.organizationId).toBeNull();
  });
  it("creates a connected business, location and operation", () => {
    const s = createBusiness(generatePlatformDataset(), completeDraft(), "ada");
    expect(s.locations.find((l) => l.id === "ada_location")?.businessId).toBe("ada");
    expect(s.operations.find((o) => o.id === "ada_operation")).toMatchObject({
      businessId: "ada",
      locationId: "ada_location",
      category: "restaurant",
    });
  });
  it("creates a scoped owner assignment, not a second identity", () => {
    const s = createBusiness(generatePlatformDataset(), completeDraft(), "ada");
    expect(s.assignments.find((a) => a.id === "ada_owner")).toMatchObject({
      businessId: "ada",
      operationIds: ["ada_operation"],
      email: "ada@example.test",
      role: "owner",
    });
  });
  it("does not treat registration completion as verification", () => {
    const s = createBusiness(generatePlatformDataset(), completeDraft(), "ada");
    expect(s.businesses.find((b) => b.id === "ada")?.verification).toBe("Information required");
  });
  it("keeps restaurant questions separate from fintech requirements", () => {
    expect(registrationFields("restaurant", "Sole proprietor", "Nigeria")).toEqual([
      "Service style",
    ]);
    expect(registrationFields("processing", "Sole proprietor", "Nigeria")).toContain(
      "Regulatory authorization status",
    );
  });
  it("asks hotels about rooms and shortlets about units", () => {
    expect(registrationFields("hotel", "Sole proprietor", "Nigeria")).toContain("Number of rooms");
    expect(registrationFields("shortlet", "Sole proprietor", "Nigeria")).toContain(
      "Number of units",
    );
    expect(registrationFields("shortlet", "Sole proprietor", "Nigeria")).not.toContain(
      "Number of rooms",
    );
  });
  it("changes company requirements by legal form and jurisdiction", () => {
    expect(registrationFields("restaurant", "Registered company", "Nigeria")).toContain(
      "CAC registration number",
    );
    expect(registrationFields("restaurant", "Registered company", "Ghana")).toContain(
      "Company registration number",
    );
    expect(registrationFields("restaurant", "Sole proprietor", "Nigeria")).not.toContain(
      "CAC registration number",
    );
  });
  it("rejects missing conditional company information", () =>
    expect(() =>
      createBusiness(
        generatePlatformDataset(),
        { ...completeDraft(), legalForm: "Registered company" },
        "ada",
      ),
    ).toThrow("registration number"));
  it("retains category and registration details after creation", () => {
    const s = createBusiness(
      generatePlatformDataset(),
      { ...completeDraft(), legalForm: "Registered company", registrationNumber: "fictional-only" },
      "ada",
    );
    expect(s.businesses.find((b) => b.id === "ada")?.registration).toEqual({
      number: "fictional-only",
      categoryDetails: { "Service style": "Counter service" },
    });
  });
  it("rejects incomplete category-specific details", () =>
    expect(() =>
      createBusiness(generatePlatformDataset(), { ...completeDraft(), details: {} }, "ada"),
    ).toThrow("category-specific"));
  it("keeps Eni as one business with four operations, not five", () => {
    const s = generatePlatformDataset();
    expect(s.operations.filter((o) => o.businessId === "eni").map((o) => o.category)).toEqual([
      "supermarket",
      "restaurant",
      "bar",
      "nightclub",
    ]);
    expect(s.resources.find((r) => r.name === "VIP Section")).toMatchObject({
      kind: "zone",
      operationId: "op_2",
    });
  });
  it("keeps stations distinct from zones", () => {
    const s = generatePlatformDataset();
    expect(s.resources.find((r) => r.name === "Kitchen Station")).toMatchObject({
      kind: "station",
      operationId: "op_1",
      parentZoneId: null,
    });
  });
  it("uses Stay and Serve together in Ibom Grand Hotel", () => {
    const s = generatePlatformDataset();
    expect(
      s.operations.filter((o) => o.businessId === "ibom").map((o) => templates[o.category].product),
    ).toEqual(["stay", "serve", "serve"]);
  });
  it("checks every essential task before operation readiness", () => {
    const op = generatePlatformDataset().operations[0];
    if (!op) throw new Error("missing operation");
    expect(setupReady(op)).toBe(false);
    expect(
      setupReady({
        ...op,
        setup: Object.fromEntries(templates[op.category].tasks.map((t) => [t, "Configured"])),
      }),
    ).toBe(true);
  });
  it("limits employee access to active explicit assignments", () => {
    const s = { ...generatePlatformDataset(), role: "employee" as const, assignmentId: "cashier" };
    expect(visibleOperations(s).map((o) => o.id)).toEqual(["op_0", "op_2"]);
    expect(canManage(s)).toBe(false);
  });
  it("suspension removes employee operation access", () => {
    const s = generatePlatformDataset();
    expect(
      visibleOperations({
        ...s,
        role: "employee",
        assignmentId: "cashier",
        assignments: s.assignments.map((a) =>
          a.id === "cashier" ? { ...a, status: "Suspended" } : a,
        ),
      }),
    ).toEqual([]);
  });
  it("sharing an organization does not expose another business to an employee", () => {
    const s = {
      ...generatePlatformDataset(),
      role: "employee" as const,
      assignmentId: "cashier",
      activeBusinessId: "uranium",
    };
    expect(visibleOperations(s)).toEqual([]);
  });
  it("requires justification for every API capability", () =>
    expect(() => requestScope("serve.orders.read", "   ")).toThrow("Explain why"));
  it("keeps Serve scope approval separate from Pharmacy review", () => {
    expect(reviewSandboxScope(requestScope("serve.orders.read", "Read venue orders")).status).toBe(
      "Simulated sandbox grant",
    );
    expect(
      reviewSandboxScope(requestScope("pharmacy.inventory.read", "External pharmacy stock")).status,
    ).toBe("Restricted");
  });
  it("never grants financial execution through a browser review", () =>
    expect(
      reviewSandboxScope(requestScope("payments.payouts.create", "Payroll batches")).status,
    ).toBe("Restricted"));
  it("does not revive revoked grants", () =>
    expect(
      reviewSandboxScope({ scope: "serve.orders.read", purpose: "Orders", status: "Revoked" })
        .status,
    ).toBe("Revoked"));
  it("begins without credentials, financial rows or feature approvals", () => {
    const s = generatePlatformDataset();
    expect(s.applications).toEqual([]);
    expect(s.features).toEqual([]);
    expect(s.environment).toBe("training");
    expect(Object.keys(s)).not.toContain("ledger");
  });
  it("initializes only nine product domains", () =>
    expect(new Set(Object.values(templates).map((t) => t.product)).size).toBe(9));
});
