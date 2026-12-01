import type { QueryClient } from "@tanstack/react-query";
import {
  getOnboardingState,
  logoutAccount,
  updateOnboardingState,
  useOnboardingStore,
} from "@/lib/onboarding";

export interface AccountProfile {
  id: string;
  first_name: string;
  last_name: string;
  display_name: string;
  phone: string;
  job_title: string;
  avatar_url: string | null;
}

export interface AccountUser {
  id: string;
  email: string;
  email_confirmed_at: string | null;
}

export interface AccountSessionData {
  user: AccountUser | null;
  profile: AccountProfile | null;
}

export const AUTH_SESSION_QUERY_KEY = ["griv-auth-session"] as const;
export const POST_AUTH_REDIRECT_KEY = "griv:post-auth-redirect";

export function sanitizeRedirect(raw: string | undefined | null, fallback = "/welcome"): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("://")) {
    return fallback;
  }
  return trimmed;
}

export function rememberPostAuthRedirect(path: string | undefined) {
  try {
    if (path) {
      sessionStorage.setItem(POST_AUTH_REDIRECT_KEY, sanitizeRedirect(path));
    } else {
      sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
    }
  } catch {
    /* ignore storage failures */
  }
}

export function consumePostAuthRedirect(fallback = "/welcome"): string {
  try {
    const raw = sessionStorage.getItem(POST_AUTH_REDIRECT_KEY);
    sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
    return sanitizeRedirect(raw, fallback);
  } catch {
    return fallback;
  }
}

export async function fetchAccountSession(): Promise<AccountSessionData> {
  if (typeof window === "undefined") {
    return { user: null, profile: null };
  }
  const state = getOnboardingState();
  const account = state.accounts.find(
    (a) => a.id === state.activeSessionUserId && a.emailVerified,
  );
  if (!account) {
    return { user: null, profile: null };
  }
  return {
    user: {
      id: account.id,
      email: account.email,
      email_confirmed_at: account.emailVerifiedAt,
    },
    profile: {
      id: account.id,
      first_name: account.firstName,
      last_name: account.lastName,
      display_name: account.displayName,
      phone: account.phone,
      job_title: account.jobTitle,
      avatar_url: null,
    },
  };
}

export function useAccountSession() {
  const { state, hydrated } = useOnboardingStore();
  const account = state.accounts.find(
    (a) => a.id === state.activeSessionUserId && a.emailVerified,
  );
  const data: AccountSessionData = account
    ? {
        user: {
          id: account.id,
          email: account.email,
          email_confirmed_at: account.emailVerifiedAt,
        },
        profile: {
          id: account.id,
          first_name: account.firstName,
          last_name: account.lastName,
          display_name: account.displayName,
          phone: account.phone,
          job_title: account.jobTitle,
          avatar_url: null,
        },
      }
    : { user: null, profile: null };

  return {
    data,
    isLoading: !hydrated,
  };
}

export async function updateAccountProfile(input: {
  userId: string;
  display_name: string;
  phone: string;
  job_title: string;
}) {
  const trimmedName = input.display_name.trim() || "Griv User";
  const [first = trimmedName, ...rest] = trimmedName.split(/\s+/);
  updateOnboardingState((prev) => ({
    ...prev,
    accounts: prev.accounts.map((a) =>
      a.id === input.userId
        ? {
            ...a,
            firstName: first,
            lastName: rest.join(" ") || a.lastName,
            displayName: trimmedName,
            phone: input.phone.trim(),
            jobTitle: input.job_title.trim(),
          }
        : a,
    ),
  }));
}

export async function signOutAccount(
  queryClient: QueryClient,
  navigate: (opts: { to: "/login" | "/register" | "/"; replace: boolean }) => void | Promise<void>,
) {
  await queryClient.cancelQueries();
  queryClient.clear();
  updateOnboardingState((prev) => logoutAccount(prev));
  await navigate({ to: "/login", replace: true });
}