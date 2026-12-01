import type { RetailState } from "./types";

export interface RetailRepository {
  load(operationId: string): RetailState | null;
  save(operationId: string, state: RetailState): void;
  reset(operationId: string): void;
}

const PREFIX = "griv:retail:";

export function retailStorageKey(operationId: string): string {
  return `${PREFIX}${operationId}`;
}

export const browserRetailRepository: RetailRepository = {
  load(operationId: string): RetailState | null {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(retailStorageKey(operationId));
      if (!raw) return null;
      const parsed = JSON.parse(raw) as RetailState;
      if (!parsed || parsed.version !== 1 || !parsed.meta) return null;
      return parsed;
    } catch {
      return null;
    }
  },
  save(operationId: string, state: RetailState): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(retailStorageKey(operationId), JSON.stringify(state));
    } catch {
      /* ignore quota errors */
    }
  },
  reset(operationId: string): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(retailStorageKey(operationId));
    } catch {
      /* ignore */
    }
  },
};