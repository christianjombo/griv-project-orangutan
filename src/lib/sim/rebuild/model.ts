import type { GrivProduct } from "@/lib/hierarchy/model";
export type Category =
  | "restaurant"
  | "supermarket"
  | "bar"
  | "nightclub"
  | "hotel"
  | "shortlet"
  | "store"
  | "distribution"
  | "services"
  | "processing"
  | "pharmacy"
  | "property";
export type Environment = "training" | "sandbox" | "live";
export type Role = "owner" | "manager" | "employee" | "developer";
export interface Template {
  label: string;
  product: GrivProduct;
  tasks: string[];
  fields: string[];
}
export const templates: Record<Category, Template> = {
  restaurant: {
    label: "Restaurant",
    product: "serve",
    tasks: ["Menu & prices", "Ordering workflow", "Kitchen station"],
    fields: ["Service style"],
  },
  supermarket: {
    label: "Supermarket / Retail",
    product: "retail",
    tasks: ["Product catalog & prices", "Starting stock", "Checkout register"],
    fields: ["Retail format"],
  },
  bar: {
    label: "Bar & Lounge",
    product: "serve",
    tasks: ["Drinks & prices", "Bar station", "Tables & service mode"],
    fields: ["Service mode"],
  },
  nightclub: {
    label: "Nightclub",
    product: "serve",
    tasks: ["Bottle catalog & prices", "Service & billing", "Staff access"],
    fields: ["Venue capacity"],
  },
  hotel: {
    label: "Hotel",
    product: "stay",
    tasks: ["Room types & rooms", "Rates & availability", "Booking rules"],
    fields: ["Number of rooms", "Property type"],
  },
  shortlet: {
    label: "Shortlet / Serviced Apartment",
    product: "stay",
    tasks: ["Accommodation units", "Rates & availability", "Guest check-in"],
    fields: ["Number of units", "Check-in arrangement"],
  },
  store: {
    label: "E-commerce",
    product: "store",
    tasks: ["Online catalog", "Delivery areas", "Storefront details"],
    fields: ["Storefront name"],
  },
  distribution: {
    label: "Wholesale / Distribution",
    product: "distribution",
    tasks: ["Wholesale catalog", "Trade pricing", "Warehouse"],
    fields: ["Distribution model"],
  },
  services: {
    label: "Salon / Spa",
    product: "services",
    tasks: ["Service catalog", "Staff availability", "Booking rules"],
    fields: ["Service specialism"],
  },
  processing: {
    label: "Fintech / Processing",
    product: "processing",
    tasks: ["Requested processing capabilities", "Risk review request", "Integration setup"],
    fields: ["Intended financial activity", "Regulatory authorization status"],
  },
  pharmacy: {
    label: "Pharmacy",
    product: "pharmacy",
    tasks: ["Pharmacy catalog", "Batch & expiry policy", "Professional review request"],
    fields: ["Responsible professional", "Premises authorization status"],
  },
  property: {
    label: "Property Management",
    product: "property",
    tasks: ["Properties & units", "Lease configuration", "Maintenance contacts"],
    fields: ["Property portfolio type"],
  },
};
export interface Organization {
  id: string;
  name: string;
}
export interface Business {
  id: string;
  name: string;
  category: Category;
  organizationId: string | null;
  country: string;
  city: string;
  legalForm: string;
  registration?: { number: string; categoryDetails: Record<string, string> };
  verification: "Information required" | "Under review";
}
export interface Location {
  id: string;
  businessId: string;
  name: string;
  address: string;
}
export interface Operation {
  id: string;
  businessId: string;
  locationId: string;
  name: string;
  category: Category;
  setup: Record<string, string>;
}
export interface Resource {
  id: string;
  operationId: string;
  name: string;
  kind: "zone" | "station";
  parentZoneId: string | null;
}
export interface Assignment {
  id: string;
  name: string;
  email: string;
  businessId: string;
  operationIds: string[];
  role: Role;
  status: "Invited" | "Active" | "Suspended";
}
export interface FeatureRequest {
  businessId: string;
  feature: string;
  status: "Requirements pending" | "Under review" | "Simulated ready";
  managerId: string;
  approverId: string;
}
export interface ScopeRequest {
  scope: string;
  purpose: string;
  status: "Under review" | "Simulated sandbox grant" | "Restricted" | "Revoked";
}
export interface ApiApplication {
  id: string;
  businessId: string;
  name: string;
  purpose: string;
  contact: string;
  requests: ScopeRequest[];
  liveRequested: boolean;
  webhooks: { id: string; url: string; event: string; active: boolean }[];
}
export interface Draft {
  step: number;
  name: string;
  email: string;
  category: Category;
  businessName: string;
  country: string;
  city: string;
  legalForm: string;
  registrationNumber: string;
  locationName: string;
  address: string;
  operationName: string;
  details: Record<string, string>;
}
export interface PlatformState {
  version: 1;
  organizations: Organization[];
  businesses: Business[];
  locations: Location[];
  operations: Operation[];
  resources: Resource[];
  assignments: Assignment[];
  features: FeatureRequest[];
  applications: ApiApplication[];
  activeBusinessId: string;
  activeLocationId: string;
  activeOperationId: string;
  role: Role;
  assignmentId: string;
  environment: Environment;
  profile: { name: string; email: string };
  draft: Draft;
  notices: string[];
}
export function blankDraft(): Draft {
  return {
    step: 0,
    name: "",
    email: "",
    category: "restaurant",
    businessName: "",
    country: "Nigeria",
    city: "",
    legalForm: "Sole proprietor",
    registrationNumber: "",
    locationName: "",
    address: "",
    operationName: "",
    details: {},
  };
}
export function registrationFields(
  category: Category,
  legalForm: string,
  country: string,
): string[] {
  return [
    ...templates[category].fields,
    ...(legalForm === "Registered company"
      ? [country === "Nigeria" ? "CAC registration number" : "Company registration number"]
      : []),
  ];
}
export function setupReady(operation: Operation): boolean {
  return templates[operation.category].tasks.every((task) =>
    Boolean(operation.setup[task]?.trim()),
  );
}
export function visibleOperations(state: PlatformState): Operation[] {
  return state.operations.filter(
    (op) =>
      op.businessId === state.activeBusinessId &&
      (state.role === "owner" ||
        state.role === "manager" ||
        state.role === "developer" ||
        state.assignments.some(
          (a) =>
            a.id === state.assignmentId &&
            a.status === "Active" &&
            a.businessId === op.businessId &&
            a.operationIds.includes(op.id),
        )),
  );
}
export function canManage(state: PlatformState): boolean {
  return state.role === "owner" || state.role === "manager";
}
export function requestScope(scope: string, purpose: string): ScopeRequest {
  if (!purpose.trim()) throw new Error("Explain why this capability is needed.");
  return {
    scope,
    purpose: purpose.trim(),
    status: scope.startsWith("pharmacy.") ? "Restricted" : "Under review",
  };
}
export function reviewSandboxScope(request: ScopeRequest): ScopeRequest {
  return {
    ...request,
    status:
      request.scope.startsWith("pharmacy.") || request.scope.startsWith("payments.")
        ? "Restricted"
        : request.status === "Revoked"
          ? "Revoked"
          : "Simulated sandbox grant",
  };
}
export function createBusiness(state: PlatformState, draft: Draft, id: string): PlatformState {
  if (
    !draft.businessName.trim() ||
    !draft.city.trim() ||
    !draft.locationName.trim() ||
    !draft.operationName.trim() ||
    !draft.address.trim()
  )
    throw new Error("Complete the business, location and operation details.");
  if (draft.legalForm === "Registered company" && !draft.registrationNumber.trim())
    throw new Error("Enter your company registration number.");
  if (templates[draft.category].fields.some((field) => !draft.details[field]?.trim()))
    throw new Error("Complete the category-specific information.");
  const business: Business = {
    id,
    name: draft.businessName.trim(),
    category: draft.category,
    organizationId: null,
    country: draft.country,
    city: draft.city.trim(),
    legalForm: draft.legalForm,
    registration: { number: draft.registrationNumber, categoryDetails: { ...draft.details } },
    verification: "Information required",
  };
  const location: Location = {
    id: `${id}_location`,
    businessId: id,
    name: draft.locationName.trim(),
    address: draft.address.trim(),
  };
  const operation: Operation = {
    id: `${id}_operation`,
    businessId: id,
    locationId: location.id,
    name: draft.operationName.trim(),
    category: draft.category,
    setup: {},
  };
  return {
    ...state,
    businesses: [...state.businesses, business],
    locations: [...state.locations, location],
    operations: [...state.operations, operation],
    assignments: [
      ...state.assignments,
      {
        id: `${id}_owner`,
        name: draft.name || "Business owner",
        email: draft.email,
        businessId: id,
        operationIds: [operation.id],
        role: "owner",
        status: "Active",
      },
    ],
    activeBusinessId: id,
    activeLocationId: "",
    activeOperationId: "",
    role: "owner",
    assignmentId: "",
    profile: { name: draft.name, email: draft.email },
    draft: blankDraft(),
    notices: [
      `${business.name} created in Training. Verification is separate from registration.`,
      ...state.notices,
    ],
  };
}
