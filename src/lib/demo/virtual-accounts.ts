/**
 * SAMPLE DATA — fictional Nova Retail collection accounts; no bank connection.
 *
 * Base records come from the simulation layer (src/lib/sim). Each account's received
 * payments are ledger rows tagged with the account's id, so a collection shown here is the
 * same row Transactions shows.
 */
import { createSimStore } from "@/lib/sim/store";
import { getDataset, BASE_COMMERCE, VA_BANKS, VA_TYPES, VA_STATUSES } from "@/lib/sim/dataset";

export const ACCOUNT_TYPES = VA_TYPES;
export const BANKS = VA_BANKS;
export const ACCOUNT_STATUSES = VA_STATUSES;
export type AccountType = (typeof VA_TYPES)[number];
export type AccountStatus = (typeof VA_STATUSES)[number];
export const TYPE_HELP: Record<AccountType, string> = {
  Dedicated: "Your business’s own collection account. Cannot be reassigned.",
  "Customer-specific": "Assigned to one customer so their payments are easy to identify.",
  "Reusable collection": "A shared collection reference, such as Lekki shop counter.",
};
export type VirtualAccount = {
  id: string;
  name: string;
  number: string;
  bank: string;
  type: AccountType;
  currency: "NGN";
  assignment: string;
  customerId: string;
  status: AccountStatus;
  created: string;
  history: { label: string; time: string; note: string }[];
  transactions: { reference: string; customer: string; amount: number; date: string }[];
};

/** The original literal accounts; the full simulated collection lives in virtualAccountsStore. */
export const VIRTUAL_ACCOUNTS: VirtualAccount[] = BASE_COMMERCE.virtualAccounts;

export const virtualAccountsStore = createSimStore<VirtualAccount[]>(
  "virtual-accounts",
  (env) => getDataset(env).virtualAccounts,
  { overlay: true },
);
export const useVirtualAccounts = () => virtualAccountsStore.use();
