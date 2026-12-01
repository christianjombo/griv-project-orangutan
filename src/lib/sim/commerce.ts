/**
 * Commerce half of the shared simulation layer: payment links, invoices, orders,
 * virtual collection accounts and POS receipts, generated from the same customers and
 * catalogue as the rest of the world.
 *
 * Every payment a commerce record shows is written into the shared ledger by the
 * `money()` callback, carrying the record's id (`linkId` / `invoiceId` / `orderId`), so
 * the money on a link's page, an invoice's page and an order's page is literally the
 * same row Transactions shows. POS receipts are the exception on purpose: Insights
 * treats them as canonical sales that are never added to financial volume, so they get
 * no ledger row and would otherwise be counted twice.
 */
import { int, pick, chance, weighted, type Rng } from "./rng";
import { daysAgo } from "@/lib/dates";
import type { Currency } from "@/lib/money";
import { INITIAL_PRODUCTS, type Product } from "@/lib/demo/catalog";
import type { Customer } from "@/lib/demo/customers";
import {
  PAYMENT_INSTRUCTIONS,
  invoiceTotals,
  type Invoice,
  type InvoiceItem,
} from "@/lib/demo/invoice-model";
import { fulfilments, payments, totals, orderTaxRate, type Order } from "@/lib/demo/order-model";
import type { LinkModel, PaymentLink } from "@/lib/demo/payment-links";
import type { AccountStatus, AccountType, VirtualAccount } from "@/lib/demo/virtual-accounts";
import type { Sale, SaleLine } from "@/lib/demo/pos";

export type CommerceScale = {
  links: number;
  /** Average payments per generated link. */
  linkPayments: number;
  invoices: number;
  orders: number;
  virtualAccounts: number;
  posSales: number;
};

export const LIVE_COMMERCE: CommerceScale = { links: 14, linkPayments: 9, invoices: 60, orders: 140, virtualAccounts: 12, posSales: 40 };
export const TEST_COMMERCE: CommerceScale = { links: 4, linkPayments: 4, invoices: 12, orders: 26, virtualAccounts: 4, posSales: 10 };

/** One money movement a commerce record collected; written straight into the shared ledger. */
export type CommercePayment = {
  customer: Customer;
  currency: Currency;
  amount: number;
  date: string;
  channel: string;
  sourceChannel: "Dashboard" | "Checkout" | "API";
  status: "Successful" | "Pending";
  accountId: string;
  linkId?: string;
  invoiceId?: string;
  orderId?: string;
};

export type CommerceRecords = {
  paymentLinks: PaymentLink[];
  invoices: Invoice[];
  orders: Order[];
  virtualAccounts: VirtualAccount[];
  posSales: Sale[];
};

type Deps = {
  rng: Rng;
  customers: Customer[];
  scale: CommerceScale;
  /** Append a movement to the shared ledger and return its reference. */
  money: (p: CommercePayment) => string;
  /** The shared ledger, so collections already recorded can be owned by an account. */
  ledger: LedgerRowLike[];
};

/** The slice of a ledger row this module needs; keeps the import type-only. */
export type LedgerRowLike = {
  id: string;
  date: string;
  customer: string;
  amount: number;
  channel: string;
  virtualAccountId?: string;
};

const round2 = (n: number) => Math.round(n * 100) / 100;
const accountFor = (c: Currency) => (c === "NGN" ? "acc_ngn_main" : `acc_${c.toLowerCase()}`);
const iso = (d: number, h = 10, m = 0) => daysAgo(d, h, m);

/* ----------------------------- base fixtures ----------------------------- */
/* The original literal records stay first and unchanged, so existing screens,
   links and tests keep their identities; generated records are appended after them. */

const LINK_NAMES = [
  "Weekend essentials", "Lagos delivery top-up", "Corporate gift boxes", "Accra pop-up",
  "October pre-orders", "Community collection", "Summer clearance",
];

const BASE_LINKS: PaymentLink[] = LINK_NAMES.map((name, i) => ({
  id: `link_${i}`,
  name,
  slug: name.toLowerCase().replaceAll(" ", "-"),
  model: (i % 2 ? "Customer enters amount" : "Fixed amount") as LinkModel,
  amount: i === 3 ? 150 : 12500 + i * 5000,
  min: 100,
  max: 100000,
  currency: (i === 3 ? "GHS" : "NGN") as Currency,
  description: `Nova Retail — ${name}`,
  phone: true,
  address: i % 2 === 0,
  expiry: i === 6 ? daysAgo(8).slice(0, 10) : "",
  redirect: "",
  status: (i === 6 ? "Expired" : i === 4 ? "Inactive" : "Active") as PaymentLink["status"],
  created: daysAgo(35 - i * 3),
  payments: Array.from({ length: i === 4 ? 0 : 3 + i }, (_, j) => ({
    reference: `PL-${i + 1}0${j + 1}`,
    customer: ["Chioma Eze", "Tunde Bakare", "Amaka Stores"][j % 3]!,
    amount: i === 3 ? 150 : i % 2 ? 5000 + j * 1000 : 12500 + i * 5000,
    date: daysAgo(12 - j),
    method: j % 2 ? "Bank transfer" : "Card",
  })),
}));

const BASE_SUBSCRIPTIONS: PaymentLink[] = [
  {
    id: "link_sub_1",
    name: "Nova Pro monthly",
    slug: "nova-pro-monthly",
    model: "Monthly subscription",
    amount: 2500,
    min: 0,
    max: 0,
    currency: "NGN",
    description: "Nova Retail — Nova Pro monthly plan",
    phone: true,
    address: false,
    expiry: "",
    redirect: "",
    status: "Active",
    created: daysAgo(9),
    payments: Array.from({ length: 4 }, (_, j) => ({
      reference: `PL-S10${j + 1}`,
      customer: ["Chioma Eze", "Tunde Bakare", "Amaka Stores", "Femi Coker"][j]!,
      amount: 2500,
      date: daysAgo(6 - j),
      method: j % 2 ? "Bank transfer" : "Card",
    })),
  },
  {
    id: "link_sub_2",
    name: "Pro 14-day trial",
    slug: "pro-14-day-trial",
    model: "14 day trial then Monthly subscription",
    amount: 2500,
    trialDays: 14,
    min: 0,
    max: 0,
    currency: "NGN",
    description: "Nova Retail — Nova Pro with a 14-day free trial",
    phone: true,
    address: false,
    expiry: "",
    redirect: "",
    status: "Active",
    created: daysAgo(3),
    payments: [],
  },
];

/** The original 24 directory entries, used by the literal base records below. */
const BASE_CUSTOMER_NAMES: Array<{ id: string; name: string }> = [
  { id: "cus_01", name: "Chioma Eze" }, { id: "cus_02", name: "Bluefin Hotels Ltd." },
  { id: "cus_03", name: "Tunde Bakare" }, { id: "cus_04", name: "Amaka Stores" },
  { id: "cus_05", name: "Ngozi Adeyemi" }, { id: "cus_06", name: "Ibrahim Musa" },
  { id: "cus_07", name: "Kemi Ajayi" }, { id: "cus_08", name: "Emeka Obi" },
  { id: "cus_09", name: "Greenfield Schools" }, { id: "cus_10", name: "Zenith Events Co." },
  { id: "cus_11", name: "Funmi Bello" }, { id: "cus_12", name: "Halima Yusuf" },
  { id: "cus_13", name: "Segun Adeleke" }, { id: "cus_14", name: "Pearl Clinic" },
  { id: "cus_15", name: "Tola Martins" }, { id: "cus_16", name: "Adaeze Nnamdi" },
  { id: "cus_17", name: "Kwame Mensah" }, { id: "cus_18", name: "Akosua Boateng" },
  { id: "cus_19", name: "Wanjiru Kamau" }, { id: "cus_20", name: "Otieno Ochieng" },
  { id: "cus_21", name: "Kola Law Firm" }, { id: "cus_22", name: "Grace Okon" },
  { id: "cus_23", name: "Yusuf Bello" }, { id: "cus_24", name: "Femi Coker" },
];

const BASE_INVOICES: Invoice[] = Array.from({ length: 9 }, (_, i) => {
  const r: Invoice = {
    id: `GRV-INV-${String(1041 + i).padStart(4, "0")}`,
    customer: BASE_CUSTOMER_NAMES[i % BASE_CUSTOMER_NAMES.length]!.name,
    customerId: BASE_CUSTOMER_NAMES[i % BASE_CUSTOMER_NAMES.length]!.id,
    currency: i === 7 ? "USD" : "NGN",
    issue: daysAgo(24 - i * 2).slice(0, 10),
    due: daysAgo(i < 3 ? 8 - i : -7 - i).slice(0, 10),
    items: [{ name: "Retail essentials bundle", qty: i + 1, price: i === 7 ? 120 : 25000 }],
    discount: 0,
    taxRateIds: ["txr_vat"],
    notes: "Thank you for choosing Nova Retail.",
    instructions: PAYMENT_INSTRUCTIONS,
    status: (["Sent", "Partially paid", "Paid", "Draft", "Sent", "Paid", "Cancelled", "Sent", "Draft"] as const)[i]!,
    ...((i === 0 || i === 7) ? { frequency: "Monthly" as const } : i === 4 ? { frequency: "Weekly" as const } : {}),
    payments: [],
    reminders: [],
    billingMethod: "Send invoice",
    ...(i === 0 ? { memo: "October bulk order for the Lagos store." } : {}),
    created: daysAgo(24 - i * 2, 9, i * 3),
  };
  if (r.status === "Paid" || r.status === "Partially paid")
    r.payments = [
      {
        reference: `PAY-INV-${1041 + i}`,
        amount: r.status === "Paid" ? invoiceTotals(r).total : 20000,
        date: daysAgo(3 + i),
      },
    ];
  return r;
});

const BASE_ORDERS: Order[] = Array.from({ length: 40 }, (_, i) => {
  const p = INITIAL_PRODUCTS[i % 10]!;
  const v = p.variants[i % p.variants.length]!;
  const fulfilment = fulfilments[i % 6]!;
  const payment =
    fulfilment === "Returned"
      ? i % 2 ? "Refunded" : "Partially refunded"
      : fulfilment === "Cancelled" ? "Refunded"
      : i % 9 === 0 ? "Failed"
      : i % 7 === 0 ? "Awaiting payment"
      : "Paid";
  const date = daysAgo(i % 35);
  return {
    id: `ORD-${1040 - i}`,
    customerId: BASE_CUSTOMER_NAMES[i % BASE_CUSTOMER_NAMES.length]!.id,
    date,
    channel: i % 3 === 0 ? "POS" : "Online Store",
    payment,
    fulfilment,
    items: [{ name: p.name, sku: v.sku, variant: v.label, price: v.price, quantity: (i % 3) + 1 }],
    discount: i % 4 === 0 ? 1000 : 0,
    delivery: i % 3 === 0 ? 0 : 2500,
    carrier: fulfilment === "Shipped" || fulfilment === "Delivered" ? "GIG Logistics" : "",
    tracking: fulfilment === "Shipped" || fulfilment === "Delivered" ? `GIG${800100 + i}` : "",
    notes: [],
    events: [
      { label: "Order placed", time: date },
      ...(fulfilment !== "Unfulfilled" ? [{ label: fulfilment, time: daysAgo(Math.max(0, (i % 35) - 1)) }] : []),
    ],
    refundPending: false,
  };
});

export const VA_BANKS = ["Wema Bank", "Providus Bank", "Sterling Bank"] as const;
const VA_LOCATIONS = [
  "Lekki shop counter", "Ikeja showroom", "Victoria Island pop-up", "Online orders",
  "Surulere counter", "Wholesale desk", "Yaba pickup", "Marina outlet",
];
export const VA_TYPES = ["Dedicated", "Customer-specific", "Reusable collection"] as const;
export const VA_STATUSES = ["Active", "Suspended", "Deactivated", "Provisioning"] as const;

const BASE_VIRTUAL_ACCOUNTS: VirtualAccount[] = Array.from({ length: 25 }, (_, i) => {
  const type = VA_TYPES[i % 3]!;
  const customer = BASE_CUSTOMER_NAMES[i % 16]!;
  const name =
    type === "Dedicated"
      ? i === 0 ? "Main collections" : `Business collections ${Math.floor(i / 3) + 1}`
      : type === "Customer-specific" ? customer.name
      : VA_LOCATIONS[Math.floor(i / 3) % VA_LOCATIONS.length]!;
  const status: AccountStatus = i > 22 ? "Provisioning" : i === 20 ? "Deactivated" : i % 8 === 7 ? "Suspended" : "Active";
  const assignment =
    type === "Dedicated" ? "Nova Retail Ltd."
    : type === "Customer-specific" ? customer.name
    : i === 11 ? "" : name;
  const created = daysAgo(100 - i * 3);
  return {
    id: `va_${i + 1}`,
    name,
    number: status === "Provisioning" ? "" : String(1204567800 + i),
    bank: VA_BANKS[i % VA_BANKS.length]!,
    type,
    currency: "NGN",
    assignment,
    customerId: type === "Customer-specific" ? customer.id : "",
    status,
    created,
    history: [
      { label: "Account created", time: created, note: "Historical sample record." },
      {
        label: status === "Provisioning" ? "Awaiting bank confirmation" : "Initial assignment",
        time: created,
        note: status === "Provisioning" ? "Demo — nothing was requested." : assignment || "Unassigned collection reference",
      },
      ...(status === "Suspended" || status === "Deactivated"
        ? [{ label: `Account ${status.toLowerCase()}`, time: daysAgo(3), note: "Historical sample status change." }]
        : []),
    ],
    transactions: [],
  };
});

const BASE_POS_SALES: Sale[] = [
  {
    id: "POS-LK-1024",
    time: daysAgo(0),
    lines: [{ sku: "ZOBO-1L", name: "Zobo Hibiscus Drink 1L", label: "Default", price: 2000, qty: 2 }],
    subtotal: 4000,
    discount: 0,
    vat: 300,
    total: 4300,
    customer: "Guest",
    method: "Cash",
    status: "Completed",
    tendered: 5000,
  },
];

/** Literal records every commerce collection starts with. */
export const BASE_COMMERCE = {
  links: [...BASE_LINKS, ...BASE_SUBSCRIPTIONS],
  invoices: BASE_INVOICES,
  orders: BASE_ORDERS,
  virtualAccounts: BASE_VIRTUAL_ACCOUNTS,
  posSales: BASE_POS_SALES,
};

/* ------------------------------- generation ------------------------------- */

const LINK_ADJ = ["Autumn", "Harvest", "Weekend", "Lagos", "Accra", "Nairobi", "Bulk", "Clearance", "Member", "Pop-up"];
const LINK_NOUN = ["essentials", "bundle", "collection", "restock", "drop", "top-up", "pre-order", "sale"];
const INVOICE_LINES = [
  "Retail essentials bundle", "Wholesale restock", "Event supply pack", "Store display set",
  "Monthly supply order", "Bulk beverage crate", "Packaging materials", "Seasonal stock lot",
];
const SERVES = ["Standard delivery", "Express delivery", "Pickup", "Insured courier"];

/** Published catalogue products only — the storefront never sells drafts or archived items. */
function sellableProducts(): Product[] {
  return INITIAL_PRODUCTS.filter((p) => p.status === "Published" && p.variants.length > 0);
}

function makeLinks(rng: Rng, customers: Customer[], scale: CommerceScale, money: Deps["money"]): PaymentLink[] {
  // The literal sample payments become ledger rows too, so a link's page and Transactions
  // show the same money rather than two separate lists.
  const out: PaymentLink[] = BASE_COMMERCE.links.map((l) => {
    const link = { ...l, payments: l.payments.map((p) => ({ ...p })) };
    link.payments = link.payments.map((p) => {
      const customer = customers.find((c) => c.name === p.customer) ?? customers[0]!;
      const reference = money({
        customer,
        currency: link.currency,
        amount: p.amount,
        date: p.date,
        channel: "Payment link",
        sourceChannel: "Checkout",
        status: "Successful",
        accountId: accountFor(link.currency),
        linkId: link.id,
      });
      return { ...p, reference };
    });
    return link;
  });
  for (let i = 0; i < scale.links; i++) {
    const name = `${pick(rng, LINK_ADJ)} ${pick(rng, LINK_NOUN)}`;
    const model: LinkModel = chance(rng, 0.55) ? "Fixed amount" : "Customer enters amount";
    const currency = weighted(rng, [["NGN", 86], ["GHS", 8], ["USD", 6]] as const) as Currency;
    const amount = currency === "NGN" ? int(rng, 2500, 95000) : currency === "GHS" ? int(rng, 20, 900) : int(rng, 5, 400);
    const status = weighted(rng, [["Active", 78], ["Inactive", 12], ["Expired", 10]] as const) as PaymentLink["status"];
    const createdDay = int(rng, 2, 300);
    const link: PaymentLink = {
      id: `link_${100 + i}`,
      name,
      slug: `${name.toLowerCase().replaceAll(" ", "-")}-${100 + i}`,
      model,
      amount,
      min: 100,
      max: currency === "NGN" ? 200000 : 5000,
      currency,
      description: `Nova Retail — ${name}`,
      phone: true,
      address: chance(rng, 0.5),
      expiry: status === "Expired" ? iso(Math.max(0, createdDay - int(rng, 1, 20))) : "",
      redirect: "",
      status,
      created: iso(createdDay),
      payments: [],
    };
    if (status !== "Expired") {
      const count = Math.max(0, Math.round(scale.linkPayments * (0.4 + rng() * 1.6)));
      for (let j = 0; j < count; j++) {
        const customer = pick(rng, customers);
        const paid = round2(model === "Fixed amount" ? amount : Math.min(link.max, Math.max(link.min, amount * (0.6 + rng() * 1.8))));
        const date = iso(int(rng, 0, createdDay), int(rng, 8, 20), int(rng, 0, 59));
        const reference = money({
          customer, currency, amount: paid, date,
          channel: "Payment link",
          sourceChannel: pick(rng, ["Checkout", "API", "Dashboard"] as const),
          status: chance(rng, 0.08) ? "Pending" : "Successful",
          accountId: accountFor(currency),
          linkId: link.id,
        });
        link.payments.push({
          reference,
          customer: customer.name,
          amount: paid,
          date,
          method: pick(rng, ["Card", "Bank transfer", "USSD", "Mobile money"] as const),
        });
      }
    }
    out.push(link);
  }
  return out;
}

function makeInvoices(rng: Rng, customers: Customer[], scale: CommerceScale, money: Deps["money"]): Invoice[] {
  const products = sellableProducts();
  const out: Invoice[] = BASE_COMMERCE.invoices.map((r) => {
    const inv = { ...r, payments: r.payments.map((p) => ({ ...p })) };
    inv.payments = inv.payments.map((p) => {
      const customer = customers.find((c) => c.id === inv.customerId) ?? customers[0]!;
      const reference = money({
        customer,
        currency: inv.currency,
        amount: p.amount,
        date: p.date,
        channel: "Bank transfer",
        sourceChannel: "Dashboard",
        status: "Successful",
        accountId: accountFor(inv.currency),
        invoiceId: inv.id,
      });
      return { ...p, reference };
    });
    return inv;
  });
  let number = 1050;
  for (let i = 0; i < scale.invoices; i++) {
    const customer = pick(rng, customers);
    const currency = weighted(rng, [["NGN", 88], ["USD", 8], ["GHS", 2], ["KES", 2]] as const) as Currency;
    const issueDay = int(rng, 0, 320);
    // Catalogue lines only for NGN invoices: the catalogue is priced in NGN.
    const items: InvoiceItem[] = Array.from({ length: int(rng, 1, 3) }, () => {
      if (currency === "NGN" && chance(rng, 0.7)) {
        const p = pick(rng, products);
        const v = pick(rng, p.variants);
        return { name: p.name, qty: int(rng, 1, 8), price: v.price, sku: v.sku, productId: p.id, description: p.description };
      }
      return { name: pick(rng, INVOICE_LINES), qty: int(rng, 1, 12), price: currency === "NGN" ? int(rng, 3000, 60000) : int(rng, 10, 600) };
    });
    const discount = chance(rng, 0.25) ? (chance(rng, 0.5) ? int(rng, 500, 8000) : int(rng, 5, 15)) : 0;
    const draft = chance(rng, 0.12);
    const scheduled = !draft && chance(rng, 0.06);
    const cancelled = !draft && !scheduled && chance(rng, 0.06);
    const status: Invoice["status"] = draft
      ? "Draft"
      : scheduled ? "Scheduled"
      : cancelled ? "Cancelled"
      : weighted(rng, [["Sent", 40], ["Partially paid", 16], ["Paid", 32], ["Finalized", 12]] as const) as Invoice["status"];
    const dueDay = chance(rng, 0.45) ? issueDay - int(rng, 1, 30) : issueDay + int(rng, 3, 45);
    const r: Invoice = {
      id: `GRV-INV-${String(number++).padStart(4, "0")}`,
      customer: customer.name,
      customerId: customer.id,
      currency,
      issue: iso(issueDay).slice(0, 10),
      due: iso(Math.max(0, dueDay)).slice(0, 10),
      items,
      discount,
      discountType: discount > 0 && discount < 100 ? "percent" : "fixed",
      taxRateIds: ["txr_vat"],
      notes: "Thank you for choosing Nova Retail.",
      instructions: PAYMENT_INSTRUCTIONS,
      status,
      payments: [],
      reminders: [],
      billingMethod: chance(rng, 0.85) ? "Send invoice" : "Charge automatically",
      created: iso(issueDay, 9, int(rng, 0, 59)),
      delivery: status === "Draft" || status === "Scheduled" ? "Not sent" : chance(rng, 0.8) ? "Sent" : "Not sent",
    };
    // Collected money is written to the ledger at the invoice's own total, so the two
    // can never disagree: a paid invoice's payment row *is* the amount it shows.
    const total = invoiceTotals(r).total;
    if (!draft && !scheduled && !cancelled && total > 0) {
      const paid = status === "Paid" ? total : status === "Partially paid" ? round2(total * (0.3 + rng() * 0.4)) : 0;
      if (paid > 0) {
        const date = iso(int(rng, 0, issueDay), int(rng, 9, 18), int(rng, 0, 59));
        const reference = money({
          customer, currency, amount: paid, date,
          channel: pick(rng, ["Bank transfer", "Virtual account", "Card"] as const),
          sourceChannel: "Dashboard",
          status: "Successful",
          accountId: accountFor(currency),
          invoiceId: r.id,
        });
        r.payments.push({ reference, amount: paid, date: date.slice(0, 10) });
      }
    }
    out.push(r);
  }
  return out;
}

function makeOrders(rng: Rng, customers: Customer[], scale: CommerceScale, money: Deps["money"]): Order[] {
  const products = sellableProducts();
  const out: Order[] = BASE_COMMERCE.orders.map((o) => {
    // A paid sample order collected real money too: record it once, tagged to the order.
    if (o.payment !== "Paid") return o;
    const customer = customers.find((c) => c.id === o.customerId) ?? customers[0]!;
    money({
      customer,
      currency: "NGN",
      amount: totals(o).total,
      date: o.date,
      channel: o.channel === "POS" ? "POS" : "Card",
      sourceChannel: o.channel === "POS" ? "Dashboard" : "Checkout",
      status: "Successful",
      accountId: "acc_ngn_main",
      orderId: o.id,
    });
    return o;
  });
  for (let i = 0; i < scale.orders; i++) {
    const customer = pick(rng, customers);
    const channel = chance(rng, 0.62) ? "Online Store" : "POS";
    const fulfilment = weighted(rng, [["Delivered", 34], ["Shipped", 16], ["Processing", 12], ["Unfulfilled", 16], ["Cancelled", 12], ["Returned", 10]] as const) as Order["fulfilment"];
    const payment: Order["payment"] =
      fulfilment === "Returned" ? (chance(rng, 0.5) ? "Refunded" : "Partially refunded")
      : fulfilment === "Cancelled" ? "Refunded"
      : chance(rng, 0.06) ? "Failed"
      : chance(rng, 0.08) ? "Awaiting payment"
      : "Paid";
    const items = Array.from({ length: int(rng, 1, 3) }, () => {
      const p = pick(rng, products);
      const v = pick(rng, p.variants);
      return { name: p.name, sku: v.sku, variant: v.label, price: v.price, quantity: int(rng, 1, 4) };
    });
    const date = iso(int(rng, 0, 330), int(rng, 8, 20), int(rng, 0, 59));
    const o: Order = {
      id: `ORD-${900 - i}`,
      customerId: customer.id,
      date,
      channel,
      payment,
      fulfilment,
      items,
      discount: chance(rng, 0.22) ? int(rng, 500, 5000) : 0,
      delivery: channel === "POS" ? 0 : chance(rng, 0.3) ? 0 : pick(rng, [2500, 4500]),
      carrier: fulfilment === "Shipped" || fulfilment === "Delivered" ? "GIG Logistics" : "",
      tracking: fulfilment === "Shipped" || fulfilment === "Delivered" ? `GIG${900000 + i}` : "",
      notes: [],
      events: [
        { label: "Order placed", time: date },
        ...(fulfilment !== "Unfulfilled" ? [{ label: fulfilment, time: daysAgo(Math.max(0, int(rng, 0, 3))) }] : []),
      ],
      refundPending: false,
    };
    // Merchandise value is not payment volume, but a paid order really did collect money:
    // record exactly what the order total says, tagged back to the order.
    if (payment === "Paid") {
      const amount = totals(o).total;
      money({
        customer, currency: "NGN", amount, date,
        channel: channel === "POS" ? "POS" : pick(rng, ["Card", "Bank transfer", "USSD"] as const),
        sourceChannel: channel === "POS" ? "Dashboard" : "Checkout",
        status: "Successful",
        accountId: "acc_ngn_main",
        orderId: o.id,
      });
    }
    out.push(o);
  }
  return out;
}

function makeVirtualAccounts(rng: Rng, customers: Customer[], scale: CommerceScale, ledger: LedgerRowLike[]): VirtualAccount[] {
  const out: VirtualAccount[] = [...BASE_COMMERCE.virtualAccounts];
  for (let i = 0; i < scale.virtualAccounts; i++) {
    const type = weighted(rng, [["Dedicated", 30], ["Customer-specific", 34], ["Reusable collection", 36]] as const) as AccountType;
    const customer = pick(rng, customers);
    const status = weighted(rng, [["Active", 82], ["Suspended", 8], ["Provisioning", 6], ["Deactivated", 4]] as const) as AccountStatus;
    const name =
      type === "Dedicated" ? `Business collections ${100 + i}`
      : type === "Customer-specific" ? customer.name
      : pick(rng, VA_LOCATIONS);
    const created = iso(int(rng, 5, 320));
    out.push({
      id: `va_${100 + i}`,
      name,
      number: status === "Provisioning" ? "" : String(1204567800 + 100 + i),
      bank: pick(rng, VA_BANKS),
      type,
      currency: "NGN",
      assignment: type === "Dedicated" ? "Nova Retail Ltd." : type === "Customer-specific" ? customer.name : name,
      customerId: type === "Customer-specific" ? customer.id : "",
      status,
      created,
      history: [
        { label: "Account created", time: created, note: "Historical sample record." },
        { label: status === "Provisioning" ? "Awaiting bank confirmation" : "Initial assignment", time: created, note: name },
      ],
      transactions: [],
    });
  }
  // Collections through a virtual account belong to one of the open accounts: tag the
  // ledger row, then let each account show the rows it actually owns.
  const open = out.filter((a) => a.status === "Active");
  const rows = ledger.filter((r) => r.channel === "Virtual account");
  for (const row of rows) {
    const account = pick(rng, open);
    row.virtualAccountId = account.id;
    account.transactions.push({
      reference: row.id,
      customer: row.customer,
      amount: row.amount,
      date: row.date.slice(0, 10),
    });
  }
  return out;
}

function makePosSales(rng: Rng, customers: Customer[], scale: CommerceScale): Sale[] {
  const products = sellableProducts().filter((p) => p.channels.includes("POS"));
  const out: Sale[] = [...BASE_COMMERCE.posSales];
  for (let i = 0; i < scale.posSales; i++) {
    const lines: SaleLine[] = Array.from({ length: int(rng, 1, 3) }, () => {
      const p = pick(rng, products);
      const v = pick(rng, p.variants);
      return { sku: v.sku, name: p.name, label: v.label, price: v.price, qty: int(rng, 1, 3) };
    });
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const discount = chance(rng, 0.18) ? int(rng, 200, 2000) : 0;
    const vat = Math.round((subtotal - discount) * orderTaxRate() * 100) / 100;
    const total = subtotal - discount + vat;
    const status = weighted(rng, [["Completed", 84], ["Awaiting confirmation", 8], ["Failed", 5], ["Cancelled", 3]] as const) as Sale["status"];
    out.push({
      id: `POS-LK-${2000 + i}`,
      time: iso(int(rng, 0, 60), int(rng, 8, 20), int(rng, 0, 59)),
      lines,
      subtotal,
      discount,
      vat,
      total,
      customer: chance(rng, 0.55) ? "Guest" : pick(rng, customers).name,
      method: chance(rng, 0.6) ? "Cash" : "Bank transfer",
      status,
      tendered: status === "Completed" ? Math.ceil(total / 500) * 500 : 0,
      till: pick(rng, ["Till 1", "Till 2"]),
    });
  }
  return out;
}

/** Build every commerce record and write the money they collected into the shared ledger. */
export function makeCommerce({ rng, customers, scale, money, ledger }: Deps): CommerceRecords {
  return {
    paymentLinks: makeLinks(rng, customers, scale, money),
    invoices: makeInvoices(rng, customers, scale, money),
    orders: makeOrders(rng, customers, scale, money),
    virtualAccounts: makeVirtualAccounts(rng, customers, scale, ledger),
    posSales: makePosSales(rng, customers, scale),
  };
}
