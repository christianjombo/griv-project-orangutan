import { useEffect, useSyncExternalStore } from "react";
import {
  createEmptyPlatformState,
} from "./service";
import type { OnboardingPlatformState } from "./types";

export const ONBOARDING_STORAGE_KEY = "griv:production-local:v1";

export interface OnboardingRepository {
  load(): OnboardingPlatformState;
  save(state: OnboardingPlatformState): void;
}

const browserRepository: OnboardingRepository = {
  load() {
    if (typeof window === "undefined") return createEmptyPlatformState();
    try {
      const raw = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
      if (!raw) return createEmptyPlatformState();
      const parsed = JSON.parse(raw) as Partial<OnboardingPlatformState>;
      if (parsed && parsed.version === 1) {
        return {
          ...createEmptyPlatformState(),
          ...parsed,
        };
      }
    } catch {
      /* ignore corrupt storage */
    }
    return createEmptyPlatformState();
  },
  save(state: OnboardingPlatformState) {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* ignore quota failures */
    }
  },
};

let currentState: OnboardingPlatformState = createEmptyPlatformState();
let hydrated = false;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((l) => l());
}

export function hydrateOnboardingStore() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  currentState = browserRepository.load();
  window.addEventListener("storage", (e) => {
    if (e.key === ONBOARDING_STORAGE_KEY) {
      currentState = browserRepository.load();
      notify();
    }
  });
  notify();
}

export function getOnboardingState(): OnboardingPlatformState {
  if (!hydrated && typeof window !== "undefined") {
    hydrateOnboardingStore();
  }
  return currentState;
}

export function commitOnboardingState(next: OnboardingPlatformState): OnboardingPlatformState {
  currentState = next;
  browserRepository.save(next);
  notify();
  return next;
}

export function updateOnboardingState(
  updater: (prev: OnboardingPlatformState) => OnboardingPlatformState,
): OnboardingPlatformState {
  const prev = getOnboardingState();
  const next = updater(prev);
  return commitOnboardingState(next);
}

export function resetOnboardingStoreForTests() {
  currentState = createEmptyPlatformState();
  hydrated = true;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(ONBOARDING_STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }
  notify();
}

const EMPTY_SNAPSHOT: OnboardingPlatformState = createEmptyPlatformState();

export function useOnboardingStore(): { state: OnboardingPlatformState; hydrated: boolean } {
  const state = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => (hydrated ? currentState : EMPTY_SNAPSHOT),
    () => EMPTY_SNAPSHOT,
  );

  useEffect(() => {
    hydrateOnboardingStore();
  }, []);

  return { state, hydrated };
}