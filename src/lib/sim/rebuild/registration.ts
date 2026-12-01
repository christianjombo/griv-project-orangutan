import { templates, type Category } from "./model";

export const JURISDICTIONS = [
  "Nigeria",
  "Ghana",
  "Kenya",
  "South Africa",
  "United Kingdom",
  "Other jurisdiction",
] as const;

export const LEGAL_FORMS = [
  "Sole proprietor",
  "Registered company",
  "Partnership",
  "Cooperative / NGO",
  "Other legal form",
] as const;

export interface CapabilityOption {
  id: string;
  label: string;
  summary: string;
  verificationNote: string;
}

export const CAPABILITY_OPTIONS: CapabilityOption[] = [
  {
    id: "Bulk Payouts",
    label: "Bulk Payouts",
    summary: "Prepare team and supplier payout batches with dual approval.",
    verificationNote: "Bulk Payouts: funding source eligibility and independent approver policy review",
  },
  {
    id: "API Access",
    label: "API Access",
    summary: "Connect external systems through individually reviewed scopes.",
    verificationNote: "API Access: integration purpose, security contact, and per-scope approval",
  },
  {
    id: "Shared Inventory",
    label: "Shared Inventory",
    summary: "Coordinate stock across authorized locations and operations.",
    verificationNote: "Shared Inventory: stock ownership and warehouse/location mapping",
  },
  {
    id: "Workforce Management",
    label: "Workforce Management",
    summary: "Assign staff roles scoped to specific operations.",
    verificationNote: "Workforce Management: operational role boundaries and supervisor assignments",
  },
];

export interface IntendedOperationInput {
  name: string;
  category: Category;
}

export interface BusinessRegistrationDraft {
  step: 0 | 1 | 2;
  category: Category;
  businessName: string;
  organizationName: string;
  country: string;
  city: string;
  legalForm: string;
  registrationNumber: string;
  details: Record<string, string>;
  locationName: string;
  address: string;
  primaryOperationName: string;
  extraOperations: IntendedOperationInput[];
  requestedCapabilities: string[];
}

export function blankBusinessDraft(): BusinessRegistrationDraft {
  return {
    step: 0,
    category: "restaurant",
    businessName: "",
    organizationName: "",
    country: "Nigeria",
    city: "",
    legalForm: "Sole proprietor",
    registrationNumber: "",
    details: {},
    locationName: "",
    address: "",
    primaryOperationName: "",
    extraOperations: [],
    requestedCapabilities: [],
  };
}

export function suggestedExtraOperations(category: Category): Category[] {
  switch (category) {
    case "hotel":
      return ["restaurant", "bar", "services"];
    case "supermarket":
      return ["store", "restaurant", "bar"];
    case "bar":
      return ["restaurant", "nightclub"];
    case "nightclub":
      return ["bar", "restaurant"];
    case "restaurant":
      return ["bar", "store"];
    case "shortlet":
      return ["services", "property"];
    case "pharmacy":
      return ["store", "distribution"];
    default:
      return ["store", "services"];
  }
}

export function registrationIdentifierLabel(legalForm: string, country: string): string | null {
  if (legalForm === "Registered company") {
    if (country === "Nigeria") return "CAC registration number";
    if (country === "Ghana") return "Registrar General number";
    if (country === "Kenya") return "Business Registration Service number";
    if (country === "South Africa") return "CIPC registration number";
    if (country === "United Kingdom") return "Companies House number";
    return "Company registration number";
  }
  if (legalForm === "Partnership") {
    return country === "Nigeria" ? "CAC Business Name / Partnership number" : "Partnership registration reference";
  }
  if (legalForm === "Cooperative / NGO") {
    return "Registration / charter reference";
  }
  return null;
}

export interface DynamicRegistrationPlan {
  identifierLabel: string | null;
  categoryFields: string[];
  verificationChecklist: string[];
}

export function dynamicRegistrationPlan(input: {
  category: Category;
  legalForm: string;
  country: string;
  intendedCategories?: Category[];
  requestedCapabilities?: string[];
}): DynamicRegistrationPlan {
  const { category, legalForm, country } = input;
  const identifierLabel = registrationIdentifierLabel(legalForm, country);
  const categoryFields = [...templates[category].fields];

  if (category === "pharmacy") {
    categoryFields.push(
      country === "Nigeria" ? "PCN premises license reference" : "Pharmacy regulatory license reference",
    );
  } else if (category === "processing") {
    categoryFields.push(
      country === "Nigeria" ? "CBN / licensing posture" : "Financial regulator posture",
    );
  } else if (category === "hotel") {
    categoryFields.push("Guest check-in & front desk hours");
  }

  const allCategories = Array.from(new Set<Category>([category, ...(input.intendedCategories ?? [])]));
  const verificationChecklist: string[] = [
    legalForm === "Sole proprietor"
      ? `Proprietor identity and ${country} business name review`
      : `${legalForm} legal entity and beneficial ownership verification (${country})`,
  ];

  if (identifierLabel) {
    verificationChecklist.push(`Registry check for ${identifierLabel}`);
  }

  for (const cat of allCategories) {
    if (cat === "pharmacy") {
      verificationChecklist.push(
        "Pharmacy authorization: superintendent pharmacist and premises license review (separate from registration)",
      );
    } else if (cat === "processing") {
      verificationChecklist.push(
        "Financial processing risk & regulatory authorization review (no live processing activated)",
      );
    } else if (cat === "restaurant") {
      verificationChecklist.push("Food service operating & local hygiene attestation");
    } else if (cat === "bar" || cat === "nightclub") {
      verificationChecklist.push("Hospitality & venue licensing review for alcohol/nightlife operations");
    } else if (cat === "hotel" || cat === "shortlet") {
      verificationChecklist.push("Accommodation property authorization and guest registration compliance");
    } else if (cat === "property") {
      verificationChecklist.push("Property management mandate & landlord authority review");
    }
  }

  for (const cap of input.requestedCapabilities ?? []) {
    const found = CAPABILITY_OPTIONS.find((c) => c.id === cap);
    if (found) verificationChecklist.push(found.verificationNote);
  }

  return { identifierLabel, categoryFields, verificationChecklist };
}

export function validateBusinessDetailsStep(draft: BusinessRegistrationDraft): string | null {
  if (!draft.businessName.trim()) return "Enter your business name.";
  if (!draft.city.trim()) return "Enter the city where your business operates.";
  const plan = dynamicRegistrationPlan({
    category: draft.category,
    legalForm: draft.legalForm,
    country: draft.country,
  });
  if (plan.identifierLabel && !draft.registrationNumber.trim()) {
    return `Enter your ${plan.identifierLabel}.`;
  }
  for (const field of plan.categoryFields) {
    if (!draft.details[field]?.trim()) {
      return `Complete "${field}" for ${templates[draft.category].label}.`;
    }
  }
  return null;
}

export function validateBusinessLocationStep(draft: BusinessRegistrationDraft): string | null {
  if (!draft.locationName.trim()) return "Enter your first location name.";
  if (!draft.address.trim()) return "Enter your location address.";
  if (!draft.primaryOperationName.trim()) return "Enter your primary operation name.";
  if (draft.extraOperations.some((op) => !op.name.trim())) {
    return "Give every additional intended operation a name, or remove blank ones.";
  }
  return null;
}

export function buildIntendedOperations(draft: BusinessRegistrationDraft): IntendedOperationInput[] {
  return [
    { name: draft.primaryOperationName.trim(), category: draft.category },
    ...draft.extraOperations
      .filter((op) => op.name.trim())
      .map((op) => ({ name: op.name.trim(), category: op.category })),
  ];
}

export const GRIV_ENVIRONMENTS = {
  production: {
    id: "production",
    label: "Griv Production",
    summary: "Authenticated accounts, registered businesses, operations, and team access.",
  },
  demo: {
    id: "demo",
    label: "Griv Demo",
    summary: "Separate temporary 48-hour evaluation environment (hosted separately, not inside Production).",
  },
  developer_sandbox: {
    id: "developer_sandbox",
    label: "Griv Developer Sandbox",
    summary: "Independent API & webhook integration environment with separate capability authorization.",
  },
} as const;

export function workspaceCreateBusinessAction(): {
  to: "/businesses/new";
  label: string;
  description: string;
} {
  return {
    to: "/businesses/new",
    label: "Create a business",
    description: "Register a new business under your Griv account without repeating personal sign-up.",
  };
}