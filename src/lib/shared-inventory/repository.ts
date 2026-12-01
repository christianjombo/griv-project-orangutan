import type { SharedInventoryState } from "./types";

export interface SharedInventoryRepository {
  load(locationId: string): SharedInventoryState | null;
  save(locationId: string, state: SharedInventoryState): void;
  reset(locationId: string): void;
}

const PREFIX = "griv:inventory:";

export function inventoryStorageKey(locationId: string): string {
  return `${PREFIX}${locationId}`;
}

export const browserSharedInventoryRepository: SharedInventoryRepository = {
  load(locationId: string): SharedInventoryState | null {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(inventoryStorageKey(locationId));
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SharedInventoryState;
      if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.items)) return null;
      return parsed;
    } catch {
      return null;
    }
  },
  save(locationId: string, state: SharedInventoryState): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(inventoryStorageKey(locationId), JSON.stringify(state));
    } catch {
      /* ignore quota errors */
    }
  },
  reset(locationId: string): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(inventoryStorageKey(locationId));
    } catch {
      /* ignore */
    }
  },
};