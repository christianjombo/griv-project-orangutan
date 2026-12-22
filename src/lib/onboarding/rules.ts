import type { Category } from "@/lib/sim/rebuild/model";
import { PRODUCT_LABELS, type GrivProduct } from "@/lib/hierarchy/model";
import type {
  AdditionalCapabilityId,
  BusinessOnboardingDraft,
  LegalStructureType,
  LocalOrganization,
  OutgoingPaymentMethod,
  ReceivingPaymentMethod,
  SanitizedOnboardingPayload,
} from "./types";

export const ONBOARDING_STEPS = ["Name", "What and where", "Group", "Review"] as const;

export interface LegalStructureOption {
  id: LegalStructureType;
  label: string;
  description: string;
}

export const LEGAL_STRUCTURES: LegalStructureOption[] = [
  { id: "individual", label: "Individual", description: "Sole trader or freelancer (unregistered)" },
  { id: "registered_business", label: "Registered Business", description: "Registered business name" },
  { id: "limited_company", label: "Limited Company", description: "Incorporated company" },
  { id: "partnership", label: "Partnership", description: "Two or more owners" },
  { id: "non_profit", label: "Non-profit / NGO", description: "Non-profit organization" },
  { id: "other", label: "Other", description: "Another legal structure" },
];

export const SUPPORTED_COUNTRIES: string[] = [
  "Nigeria",
  "Ghana",
  "Kenya",
  "South Africa",
  "Rwanda",
  "Uganda",
  "Tanzania",
  "Egypt",
  "Morocco",
  "Senegal",
  "Côte d'Ivoire",
  "Cameroon",
  "Ethiopia",
  "Botswana",
  "Namibia",
  "Zambia",
  "United Kingdom",
  "United States",
  "Canada",
  "United Arab Emirates",
  "Germany",
  "France",
  "Netherlands",
  "Ireland",
  "India",
  "Singapore",
  "Australia",
];

export const NIGERIAN_STATES: string[] = [
  "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno",
  "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "FCT (Abuja)", "Gombe",
  "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara",
  "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau",
  "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara",
];

export interface ActivityOption {
  id: Category;
  label: string;
  description: string;
  product: GrivProduct;
  productLabel: string;
  setupPrompt: string;
  /** Plain-words list of what this activity covers, shown in the setup summary. */
  summary: string;
  /** The first thing the owner does when setting this activity up. */
  firstTask: string;
}

export const BUSINESS_ACTIVITIES: ActivityOption[] = [
  { id: "supermarket", label: "Supermarket", description: "Groceries & physical retail", product: "retail", productLabel: "Griv Retail", setupPrompt: "Set up products, stock and checkout.", summary: "Checkout, shelf stock, suppliers", firstTask: "Add products and prices" },
  { id: "restaurant", label: "Restaurant", description: "Meals, tables & kitchen", product: "serve", productLabel: "Griv Serve", setupPrompt: "Set up menu, kitchen and ordering.", summary: "Tables, kitchen orders, menu", firstTask: "Add your menu and prices" },
  { id: "bar", label: "Bar & Lounge", description: "Drinks, tables & tabs", product: "serve", productLabel: "Griv Serve", setupPrompt: "Set up drinks, tables and tabs.", summary: "Tabs, bar orders, bottle stock", firstTask: "Add drinks and prices" },
  { id: "nightclub", label: "Nightclub", description: "Nightlife & bottle service", product: "serve", productLabel: "Griv Serve", setupPrompt: "Set up bottle service, stations and billing.", summary: "Bottle service, stations, billing", firstTask: "Add bottles and prices" },
  { id: "hotel", label: "Hotel", description: "Rooms & reservations", product: "stay", productLabel: "Griv Stay", setupPrompt: "Set up room types, rates and bookings.", summary: "Rooms, bookings, housekeeping", firstTask: "Add your rooms" },
  { id: "shortlet", label: "Shortlet", description: "Apartments & short stays", product: "stay", productLabel: "Griv Stay", setupPrompt: "Set up units, nightly rates and check-in.", summary: "Units, nightly rates, check-in", firstTask: "Add your units" },
  { id: "store", label: "Online Store", description: "E-commerce selling", product: "store", productLabel: "Griv Store", setupPrompt: "Set up online catalog, delivery and storefront.", summary: "Online catalogue, orders, delivery", firstTask: "Add products to sell online" },
  { id: "distribution", label: "Distribution", description: "Wholesale & bulk sales", product: "distribution", productLabel: "Griv Distribution", setupPrompt: "Set up trade catalog, wholesale pricing and dispatch.", summary: "Trade prices, bulk orders, dispatch", firstTask: "Add trade products and prices" },
  { id: "services", label: "Services", description: "Appointments & services", product: "services", productLabel: "Griv Services", setupPrompt: "Set up service catalog, staff schedules and bookings.", summary: "Bookings, staff schedules, service list", firstTask: "Add your services" },
  { id: "pharmacy", label: "Pharmacy", description: "Regulated medicine retail", product: "pharmacy", productLabel: "Griv Pharmacy", setupPrompt: "Set up regulated catalog, batch policy and licensing.", summary: "Regulated products, batches, licences", firstTask: "Add your licence details" },
  { id: "processing", label: "Financial Services", description: "Payment processing & remittance", product: "processing", productLabel: "Griv Processing", setupPrompt: "Set up processing capabilities and regulatory review.", summary: "Payment processing, subject to review", firstTask: "Start the review" },
  { id: "property", label: "Property", description: "Leasing & tenant management", product: "property", productLabel: "Griv Property", setupPrompt: "Set up properties, leases and tenant billing.", summary: "Properties, leases, tenant billing", firstTask: "Add your properties" },
];

export function getActivityOption(id: Category): ActivityOption {
  const found = BUSINESS_ACTIVITIES.find((a) => a.id === id);
  if (!found) {
    return BUSINESS_ACTIVITIES[0]!;
  }
  return found;
}

export interface PaymentOption<T extends string> {
  id: T;
  description: string;
  note?: string;
}

export const RECEIVING_PAYMENT_OPTIONS: PaymentOption<ReceivingPaymentMethod>[] = [
  { id: "Cash", description: "Record cash payments in person" },
  { id: "Bank transfer", description: "Accept direct transfers from customers" },
  { id: "Card terminal", description: "Take card payments at your counter or table" },
  { id: "Payment link", description: "Send a link for customers to pay remotely" },
  { id: "Online checkout", description: "Collect payments on your website or store" },
  {
    id: "Customer credit",
    description: "Offer deferred payment or an outstanding-balance facility",
    note: "Credit facility intent — not a payment rail; subject to eligibility.",
  },
];

export const OUTGOING_PAYMENT_OPTIONS: PaymentOption<OutgoingPaymentMethod>[] = [
  { id: "Bank transfer", description: "Pay suppliers and partners via bank transfer" },
  { id: "Cash", description: "Record cash expenses and local disbursements" },
  { id: "Bulk payouts", description: "Pay staff and vendors in batches (approval required)" },
  { id: "Scheduled payments", description: "Set recurring or future-dated payments" },
  { id: "Cards", description: "Manage team or expense cards (approval required)" },
  { id: "Other", description: "Describe another outgoing payment preference" },
];

export interface AdditionalCapabilityOption {
  id: AdditionalCapabilityId;
  description: string;
  restricted?: boolean;
  verificationNote: string;
}

export const ADDITIONAL_CAPABILITIES: AdditionalCapabilityOption[] = [
  {
    id: "Shared inventory",
    description: "Coordinate stock across authorized operations.",
    verificationNote: "Shared inventory: stock ownership, location mapping, and transfer rules",
  },
  {
    id: "Workforce management",
    description: "Manage staff and assignments.",
    verificationNote: "Workforce management: role scopes and operation-level permissions",
  },
  {
    id: "Business reporting",
    description: "View business performance.",
    verificationNote: "Business reporting: currency-safe operational reporting configuration",
  },
  {
    id: "Bulk payouts",
    description: "Pay employees and suppliers in batches.",
    restricted: true,
    verificationNote: "Bulk payouts: separate funding eligibility, dual approval, and payout authorization",
  },
  {
    id: "Customer loyalty",
    description: "Reward returning customers.",
    verificationNote: "Customer loyalty: reward rules and customer consent settings",
  },
  {
    id: "API integrations",
    description: "Access approved API capabilities.",
    restricted: true,
    verificationNote: "API integrations: independent scope request, justification, and cross-product approval",
  },
  {
    id: "Advanced procurement",
    description: "Purchasing and supplier management.",
    verificationNote: "Advanced procurement: supplier approval and 3-way invoice matching setup",
  },
  {
    id: "Reservations",
    description: "Hospitality bookings.",
    verificationNote: "Reservations: table, room, or venue booking policies",
  },
];

export function createBlankOnboardingDraft(
  ownerUserId: string,
  nowIso = new Date().toISOString(),
): BusinessOnboardingDraft {
  const uid =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `draft_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const idem =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `idem_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return {
    id: uid,
    ownerUserId,
    currentStep: 0,
    status: "in_progress",
    businessName: "",
    legalStructure: "",
    otherLegalStructure: "",
    otherRegistered: null,
    registeredName: "",
    description: "",
    website: "",
    country: "Nigeria",
    stateRegion: "",
    city: "",
    address: "",
    locationCount: "single",
    activities: [],
    activitiesCoLocated: true,
    hasVipSection: false,
    places: [],
    placements: [],
    receivingPayments: [],
    outgoingPayments: [],
    outgoingPaymentOther: "",
    additionalCapabilities: [],
    organizationChoice: "independent",
    organizationChoiceMade: false,
    existingOrganizationId: "",
    newOrganizationName: "",
    firstOperationCategory: "",
    idempotencyKey: idem,
    createdBusinessId: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function shouldShowRegisteredName(
  draft: Pick<BusinessOnboardingDraft, "legalStructure" | "otherRegistered">,
): boolean {
  if (!draft.legalStructure || draft.legalStructure === "individual") return false;
  if (draft.legalStructure === "other") return draft.otherRegistered === true;
  return true;
}

export function isLegalStructureRegistered(
  draft: Pick<BusinessOnboardingDraft, "legalStructure" | "otherRegistered">,
): boolean {
  if (draft.legalStructure === "individual") return false;
  if (draft.legalStructure === "other") return draft.otherRegistered === true;
  return Boolean(draft.legalStructure);
}

export function legalStructureLabel(
  draft: Pick<BusinessOnboardingDraft, "legalStructure" | "otherLegalStructure" | "otherRegistered">,
): string {
  if (!draft.legalStructure) return "";
  const opt = LEGAL_STRUCTURES.find((l) => l.id === draft.legalStructure);
  if (draft.legalStructure === "other") {
    const desc = draft.otherLegalStructure.trim();
    const reg = draft.otherRegistered === true ? "Registered" : "Unregistered";
    return desc ? `Other — ${desc} (${reg})` : `Other (${reg})`;
  }
  return opt?.label ?? draft.legalStructure;
}

export function validateWebsiteUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(candidate);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") && parsed.hostname.includes(".");
  } catch {
    return false;
  }
}

export interface ProductRecommendation {
  product: GrivProduct;
  productLabel: string;
  activities: ActivityOption[];
}

export function deriveRecommendedProducts(activities: Category[]): ProductRecommendation[] {
  const byProduct = new Map<GrivProduct, ActivityOption[]>();
  for (const actId of activities) {
    const opt = getActivityOption(actId);
    const list = byProduct.get(opt.product) ?? [];
    if (!list.some((item) => item.id === opt.id)) {
      list.push(opt);
    }
    byProduct.set(opt.product, list);
  }
  return Array.from(byProduct.entries()).map(([product, list]) => ({
    product,
    productLabel: PRODUCT_LABELS[product],
    activities: list,
  }));
}

export function normalizeDraftState(draft: BusinessOnboardingDraft): BusinessOnboardingDraft {
  const next: BusinessOnboardingDraft = { ...draft };
  // Deduplicate activities preserving selection order
  next.activities = Array.from(new Set(next.activities));
  // Places and placements: drop anything pointing at a removed place or deselected activity.
  // Drafts saved before places existed have neither field.
  const places = (next.places ?? [])
    .map((p) => ({ id: p.id, name: p.name.trim() }))
    .filter((p) => p.name);
  const placeIds = new Set(places.map((p) => p.id));
  const seenPlacements = new Set<string>();
  next.places = places;
  next.placements = (next.placements ?? [])
    .filter((p) => {
      const key = `${p.activity}:${p.placeId}`;
      if (!next.activities.includes(p.activity) || !placeIds.has(p.placeId)) return false;
      if (seenPlacements.has(key)) return false;
      seenPlacements.add(key);
      return true;
    })
    .map((p) => ({ activity: p.activity, placeId: p.placeId, vip: p.activity === "bar" && p.vip }));
  next.organizationChoiceMade = next.organizationChoiceMade ?? false;
  const firstPlace = places[0];
  if (firstPlace) {
    // Keep the older single-location fields in step with the places the owner named.
    next.city = firstPlace.name;
    next.locationCount = places.length > 1 ? "multiple" : "single";
    next.activitiesCoLocated = true;
    next.hasVipSection = next.placements.some((p) => p.vip);
  }
  // If Bar & Lounge is deselected, VIP zone is cleared
  if (!next.activities.includes("bar")) {
    next.hasVipSection = false;
  }
  // Revalidate firstOperationCategory against current activities
  if (next.firstOperationCategory && !next.activities.includes(next.firstOperationCategory)) {
    next.firstOperationCategory = next.activities[0] ?? "";
  } else if (!next.firstOperationCategory && next.activities.length > 0) {
    next.firstOperationCategory = next.activities[0] ?? "";
  }
  // If single activity and single location, default co-located to true
  if (next.activities.length <= 1 && next.locationCount === "single") {
    next.activitiesCoLocated = true;
  }
  // Strip Other outgoing description when Other is deselected
  if (!next.outgoingPayments.includes("Other")) {
    next.outgoingPaymentOther = "";
  }
  return next;
}

export function sanitizeDraftForPayload(draft: BusinessOnboardingDraft): SanitizedOnboardingPayload {
  const norm = normalizeDraftState(draft);
  const legalStructure = (norm.legalStructure || "individual") as LegalStructureType;
  const isIndividual = legalStructure === "individual";
  const isOther = legalStructure === "other";
  const registered = isIndividual
    ? false
    : isOther
      ? norm.otherRegistered === true
      : true;
  const registeredName =
    registered && norm.registeredName.trim() ? norm.registeredName.trim() : null;
  const otherLegalStructure =
    isOther && norm.otherLegalStructure.trim() ? norm.otherLegalStructure.trim() : null;
  const otherRegistered = isOther ? norm.otherRegistered : null;
  const hasBar = norm.activities.includes("bar");
  const hasVipSection = hasBar && norm.hasVipSection;
  const recommendedProducts = deriveRecommendedProducts(norm.activities).map((p) => p.product);
  const firstOperationCategory = (
    norm.firstOperationCategory && norm.activities.includes(norm.firstOperationCategory)
      ? norm.firstOperationCategory
      : norm.activities[0] ?? "restaurant"
  ) as Category;

  return {
    businessName: norm.businessName.trim(),
    legalStructure,
    legalStructureLabel: legalStructureLabel({
      legalStructure,
      otherLegalStructure: otherLegalStructure ?? "",
      otherRegistered,
    }),
    registered,
    registeredName,
    otherLegalStructure,
    otherRegistered,
    description: norm.description.trim(),
    website: norm.website.trim(),
    country: norm.country.trim(),
    stateRegion: norm.stateRegion.trim(),
    city: norm.city.trim(),
    address: norm.address.trim(),
    locationCount: norm.locationCount,
    activities: [...norm.activities],
    activitiesCoLocated: norm.activitiesCoLocated,
    hasVipSection,
    places: norm.places.map((p) => ({ ...p })),
    placements: norm.placements.map((p) => ({ ...p })),
    receivingPayments: Array.from(new Set(norm.receivingPayments)),
    outgoingPayments: Array.from(new Set(norm.outgoingPayments)),
    outgoingPaymentOther:
      norm.outgoingPayments.includes("Other") && norm.outgoingPaymentOther.trim()
        ? norm.outgoingPaymentOther.trim()
        : null,
    recommendedProducts,
    additionalCapabilities: Array.from(new Set(norm.additionalCapabilities)),
    organizationChoice: norm.organizationChoice,
    existingOrganizationId:
      norm.organizationChoice === "existing" && norm.existingOrganizationId.trim()
        ? norm.existingOrganizationId.trim()
        : null,
    newOrganizationName:
      norm.organizationChoice === "new" && norm.newOrganizationName.trim()
        ? norm.newOrganizationName.trim()
        : null,
    firstOperationCategory,
  };
}

export interface StepValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateOnboardingStep(
  step: number,
  draft: BusinessOnboardingDraft,
  authorizedOrgIds: string[] = [],
): StepValidationResult {
  const errors: Record<string, string> = {};

  if (step === 0) {
    if (!draft.businessName.trim()) {
      errors["businessName"] = "Enter your business name.";
    }
    if (!draft.legalStructure) {
      errors["legalStructure"] = "Select a business legal structure.";
    }
    if (draft.legalStructure === "other") {
      if (!draft.otherLegalStructure.trim()) {
        errors["otherLegalStructure"] = "Describe your business legal structure.";
      }
      if (draft.otherRegistered === null) {
        errors["otherRegistered"] = "Select whether this legal structure is registered.";
      }
    }
    if (draft.website.trim() && !validateWebsiteUrl(draft.website)) {
      errors["website"] = "Enter a valid website URL (e.g. https://example.com).";
    }
  } else if (step === 1) {
    if (!draft.country.trim()) errors["country"] = "Select a country.";
    if (!draft.stateRegion.trim()) errors["stateRegion"] = "Enter or select a state or region.";
    if (!draft.city.trim()) errors["city"] = "Enter the city for your first location.";
  } else if (step === 2) {
    if (draft.activities.length === 0) {
      errors["activities"] = "Select at least one business activity.";
    }
  } else if (step === 3) {
    if (draft.outgoingPayments.includes("Other") && !draft.outgoingPaymentOther.trim()) {
      errors["outgoingPaymentOther"] = "Describe the other outgoing payment method you want.";
    }
  } else if (step === 4) {
    // Step 5 optional capabilities require no mandatory selection
  } else if (step === 5) {
    if (draft.organizationChoice === "new" && !draft.newOrganizationName.trim()) {
      errors["newOrganizationName"] = "Enter an organization name.";
    }
    if (draft.organizationChoice === "existing") {
      if (!draft.existingOrganizationId) {
        errors["existingOrganizationId"] = "Select an authorized organization.";
      } else if (
        authorizedOrgIds.length > 0 &&
        !authorizedOrgIds.includes(draft.existingOrganizationId)
      ) {
        errors["existingOrganizationId"] = "You are not authorized to associate with this organization.";
      }
    }
    if (!draft.firstOperationCategory || !draft.activities.includes(draft.firstOperationCategory)) {
      errors["firstOperationCategory"] = "Choose which operation you would like to set up first.";
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/** True when the draft was filled in through the places-based setup. */
export function usesPlaces(draft: Pick<BusinessOnboardingDraft, "places">): boolean {
  return (draft.places ?? []).length > 0;
}

/**
 * What still stops the owner leaving a setup step, in plain words, or null when
 * the step is complete. Steps: 0 Name, 1 What and where, 2 Group, 3 Review.
 */
export function setupStepBlocker(
  step: number,
  rawDraft: BusinessOnboardingDraft,
  authorizedOrgIds: string[] = [],
): string | null {
  const draft = normalizeDraftState(rawDraft);
  if (step === 0) {
    return draft.businessName.trim() ? null : "Enter your business name";
  }
  if (step === 1) {
    if (draft.activities.length === 0) return "Pick at least one thing you run";
    if (draft.places.length === 0) return "Add your first place";
    for (const activity of draft.activities) {
      if (!draft.placements.some((p) => p.activity === activity)) {
        return `Choose where ${getActivityOption(activity).label} runs`;
      }
    }
    for (const place of draft.places) {
      if (!draft.placements.some((p) => p.placeId === place.id)) {
        return `Nothing runs in ${place.name} yet. Choose something or remove it`;
      }
    }
    return null;
  }
  if (step === 2) {
    if (!draft.organizationChoiceMade) return "Choose one";
    if (draft.organizationChoice === "new" && !draft.newOrganizationName.trim()) {
      return "Enter the group name";
    }
    if (draft.organizationChoice === "existing") {
      if (!draft.existingOrganizationId) return "Choose the group";
      if (!authorizedOrgIds.includes(draft.existingOrganizationId)) {
        return "You can't add a business to that group";
      }
    }
    return null;
  }
  return null;
}

function sameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

type PlacePatch = Pick<BusinessOnboardingDraft, "places" | "placements">;

/** Adds a place; returns null when the name is empty or already used. */
export function addPlace(
  draft: PlacePatch,
  id: string,
  name: string,
): PlacePatch | null {
  const trimmed = name.trim();
  if (!trimmed || draft.places.some((p) => sameName(p.name, trimmed))) return null;
  return { places: [...draft.places, { id, name: trimmed }], placements: draft.placements };
}

/** Renames a place; returns null when the name is empty or used by another place. */
export function renamePlace(draft: PlacePatch, id: string, name: string): PlacePatch | null {
  const trimmed = name.trim();
  if (!trimmed || draft.places.some((p) => p.id !== id && sameName(p.name, trimmed))) return null;
  return {
    places: draft.places.map((p) => (p.id === id ? { id, name: trimmed } : p)),
    placements: draft.placements,
  };
}

export function removePlace(draft: PlacePatch, id: string): PlacePatch {
  return {
    places: draft.places.filter((p) => p.id !== id),
    placements: draft.placements.filter((p) => p.placeId !== id),
  };
}

/** Switches whether an activity runs at a place. */
export function togglePlacement(draft: PlacePatch, activity: Category, placeId: string): PlacePatch {
  const exists = draft.placements.some((p) => p.activity === activity && p.placeId === placeId);
  return {
    places: draft.places,
    placements: exists
      ? draft.placements.filter((p) => !(p.activity === activity && p.placeId === placeId))
      : [...draft.placements, { activity, placeId, vip: false }],
  };
}

export function setPlacementVip(draft: PlacePatch, placeId: string, vip: boolean): PlacePatch {
  return {
    places: draft.places,
    placements: draft.placements.map((p) =>
      p.activity === "bar" && p.placeId === placeId ? { ...p, vip } : p,
    ),
  };
}

export function validateFullOnboarding(
  draft: BusinessOnboardingDraft,
  authorizedOrgIds: string[] = [],
): StepValidationResult {
  const merged: Record<string, string> = {};
  if (usesPlaces(draft)) {
    for (let s = 0; s <= 2; s++) {
      const blocker = setupStepBlocker(s, draft, authorizedOrgIds);
      if (blocker) merged[`step${s}`] = `${blocker}.`;
    }
    return { valid: Object.keys(merged).length === 0, errors: merged };
  }
  for (let s = 0; s <= 5; s++) {
    const res = validateOnboardingStep(s, draft, authorizedOrgIds);
    Object.assign(merged, res.errors);
  }
  return { valid: Object.keys(merged).length === 0, errors: merged };
}

export interface ProposedHierarchyPreview {
  organizationLabel: string | null;
  organizationPendingApproval: boolean;
  businessName: string;
  firstLocationName: string;
  locationAssignmentPending: boolean;
  addressPending: boolean;
  multipleLocationsPlanned: boolean;
  operations: {
    category: Category;
    name: string;
    product: GrivProduct;
    productLabel: string;
    locationStatus: "assigned" | "assignment_required";
    zones: string[];
  }[];
  recommendedProducts: ProductRecommendation[];
  zoneCount: number;
}

export function buildProposedHierarchy(
  draft: BusinessOnboardingDraft,
  authorizedOrgs: LocalOrganization[] = [],
  userId = "",
): ProposedHierarchyPreview {
  const norm = normalizeDraftState(draft);
  const recommendedProducts = deriveRecommendedProducts(norm.activities);
  const locationAssignmentPending = !norm.activitiesCoLocated;

  let organizationLabel: string | null = null;
  let organizationPendingApproval = false;
  if (norm.organizationChoice === "new" && norm.newOrganizationName.trim()) {
    organizationLabel = norm.newOrganizationName.trim();
  } else if (norm.organizationChoice === "existing" && norm.existingOrganizationId) {
    const org = authorizedOrgs.find((o) => o.id === norm.existingOrganizationId);
    if (org) {
      organizationLabel = org.name;
      const membership = org.members.find((m) => m.userId === userId && m.status === "Active");
      const isAdminOrOwner =
        org.ownerUserId === userId ||
        membership?.role === "owner" ||
        membership?.role === "admin";
      organizationPendingApproval = !isAdminOrOwner;
    }
  }

  const operations = norm.activities.map((cat) => {
    const opt = getActivityOption(cat);
    const zones = cat === "bar" && norm.hasVipSection ? ["VIP Section"] : [];
    return {
      category: cat,
      name: opt.label,
      product: opt.product,
      productLabel: opt.productLabel,
      locationStatus: (locationAssignmentPending ? "assignment_required" : "assigned") as
        | "assigned"
        | "assignment_required",
      zones,
    };
  });

  const zoneCount = operations.reduce((acc, op) => acc + op.zones.length, 0);

  return {
    organizationLabel,
    organizationPendingApproval,
    businessName: norm.businessName.trim() || "Your business",
    firstLocationName: norm.city.trim() || "First location",
    locationAssignmentPending,
    addressPending: !norm.address.trim(),
    multipleLocationsPlanned: norm.locationCount === "multiple",
    operations,
    recommendedProducts,
    zoneCount,
  };
}

export function buildVerificationChecklist(payload: SanitizedOnboardingPayload): string[] {
  const list: string[] = [];
  if (!payload.registered) {
    list.push(
      `Identity and operating profile review (${payload.legalStructureLabel} in ${payload.country})`,
    );
  } else {
    list.push(
      `${payload.legalStructureLabel} legal registration and beneficial ownership verification (${payload.country})`,
    );
    if (!payload.registeredName) {
      list.push("Provide legal registered name and supporting registration documents during verification");
    }
  }

  if (payload.activities.includes("pharmacy")) {
    list.push("Pharmacy authorization: superintendent pharmacist and premises license review");
  }
  if (payload.activities.includes("processing")) {
    list.push("Financial processing regulatory and risk review (Griv Processing not active yet)");
  }
  if (payload.activities.includes("restaurant")) {
    list.push("Food service operating and local hygiene attestation");
  }
  if (payload.activities.includes("bar") || payload.activities.includes("nightclub")) {
    list.push("Hospitality and nightlife venue licensing review");
  }
  if (payload.activities.includes("hotel") || payload.activities.includes("shortlet")) {
    list.push("Accommodation property authorization and guest registration compliance");
  }
  if (payload.activities.includes("property")) {
    list.push("Property management mandate and landlord authority review");
  }
  if (payload.receivingPayments.includes("Customer credit")) {
    list.push("Customer credit facility eligibility and terms review (separate from payment rails)");
  }
  if (payload.outgoingPayments.includes("Bulk payouts") || payload.additionalCapabilities.includes("Bulk payouts")) {
    list.push("Bulk payouts: separate funding eligibility, dual approval, and payout authorization");
  }
  if (payload.outgoingPayments.includes("Cards")) {
    list.push("Card issuance eligibility and spend-control approval");
  }
  if (payload.additionalCapabilities.includes("API integrations")) {
    list.push("API integrations: independent per-scope request, justification, and approval");
  }
  if (!payload.activitiesCoLocated) {
    list.push("Assign each operation to its physical Location before marking operations ready");
  }
  if (!payload.address) {
    list.push(`Complete street operating address for ${payload.city}`);
  }

  return Array.from(new Set(list));
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Too short" | "Weak" | "Fair" | "Good" | "Strong";
  checks: {
    length: boolean;
    upper: boolean;
    lower: boolean;
    number: boolean;
    symbol: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const checks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /\d/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };
  if (password.length < 8) {
    return { score: 0, label: "Too short", checks };
  }
  const variety = [checks.upper, checks.lower, checks.number, checks.symbol].filter(Boolean).length;
  if (variety <= 1) return { score: 1, label: "Weak", checks };
  if (variety === 2) return { score: 2, label: "Fair", checks };
  if (variety === 3) return { score: 3, label: "Good", checks };
  return { score: 4, label: "Strong", checks };
}