import type { ServeState } from "./types";

export interface ServeRepository {
  load(operationId: string): ServeState | null;
  save(operationId: string, state: ServeState): void;
  reset(operationId: string): void;
}

const PREFIX = "griv:serve:";

export function storageKeyForOperation(operationId: string): string {
  return `${PREFIX}${operationId}`;
}

export const browserServeRepository: ServeRepository = {
  load(operationId: string): ServeState | null {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(storageKeyForOperation(operationId));
      if (!raw) return null;
      const parsed = JSON.parse(raw) as ServeState;
      if (!parsed || parsed.version !== 1 || !parsed.meta) return null;
      return parsed;
    } catch {
      return null;
    }
  },
  save(operationId: string, state: ServeState): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(storageKeyForOperation(operationId), JSON.stringify(state));
    } catch {
      /* ignore quota errors */
    }
  },
  reset(operationId: string): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(storageKeyForOperation(operationId));
    } catch {
      /* ignore */
    }
  },
};