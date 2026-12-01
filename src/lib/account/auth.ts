import { useEffect, useSyncExternalStore } from "react";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export interface AccountProfile {
  id: string;
  display_name: string;
  phone: string;
  job_title: string;
  avatar_url: string | null;
}

export interface AccountSessionData {
  user: User | null;
  profile: AccountProfile | null;
}

export const AUTH_SESSION_QUERY_KEY = ["griv-auth-session"] as const;
export const POST_AUTH_REDIRECT_KEY = "griv:post-auth-redirect";
const MODE_KEY = "griv:workspace-mode";

export function sanitizeRedirect(raw: string | undefined | null, fallback = "/account/welcome"): string {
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

export function consumePostAuthRedirect(fallback = "/account/welcome"): string {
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
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return { user: null, profile: null };
  }
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, display_name, phone, job_title, avatar_url")
    .eq("id", data.user.id)
    .maybeSingle();

  return {
    user: data.user,
    profile: profile ?? {
      id: data.user.id,
      display_name:
        (typeof data.user.user_metadata?.["display_name"] === "string" &&
          data.user.user_metadata["display_name"]) ||
        (typeof data.user.user_metadata?.["full_name"] === "string" &&
          data.user.user_metadata["full_name"]) ||
        data.user.email?.split("@")[0] ||
        "Griv Account",
      phone: typeof data.user.user_metadata?.["phone"] === "string" ? data.user.user_metadata["phone"] : "",
      job_title:
        typeof data.user.user_metadata?.["job_title"] === "string" ? data.user.user_metadata["job_title"] : "",
      avatar_url: null,
    },
  };
}

export function useAccountSession() {
  return useQuery({
    queryKey: AUTH_SESSION_QUERY_KEY,
    queryFn: fetchAccountSession,
    staleTime: 30_000,
    retry: false,
  });
}

export async function updateAccountProfile(input: {
  userId: string;
  display_name: string;
  phone: string;
  job_title: string;
}) {
  const { error } = await supabase.from("profiles").upsert({
    id: input.userId,
    display_name: input.display_name.trim() || "Griv User",
    phone: input.phone.trim(),
    job_title: input.job_title.trim(),
  });
  if (error) throw error;
}

export async function signOutAccount(
  queryClient: QueryClient,
  navigate: (opts: { to: "/register"; replace: boolean }) => void | Promise<void>,
) {
  await queryClient.cancelQueries();
  queryClient.clear();
  setPreferredMode("demo");
  await supabase.auth.signOut();
  await navigate({ to: "/register", replace: true });
}

type PreferredMode = "account" | "demo";
let preferredMode: PreferredMode = "account";
let modeHydrated = false;
const modeListeners = new Set<() => void>();

export function setPreferredMode(next: PreferredMode) {
  preferredMode = next;
  try {
    sessionStorage.setItem(MODE_KEY, next);
  } catch {
    /* ignore */
  }
  modeListeners.forEach((l) => l());
}

function hydrateMode() {
  if (modeHydrated) return;
  modeHydrated = true;
  try {
    const saved = sessionStorage.getItem(MODE_KEY);
    if (saved === "demo" || saved === "account") {
      preferredMode = saved;
      modeListeners.forEach((l) => l());
    }
  } catch {
    /* ignore */
  }
}

export function useWorkspaceMode(): {
  mode: PreferredMode;
  isAuthenticated: boolean;
  setMode: (next: PreferredMode) => void;
} {
  const { data } = useAccountSession();
  const stored = useSyncExternalStore(
    (cb) => {
      modeListeners.add(cb);
      return () => modeListeners.delete(cb);
    },
    () => preferredMode,
    () => "demo" as PreferredMode,
  );
  useEffect(hydrateMode, []);

  const isAuthenticated = Boolean(data?.user);
  return {
    mode: isAuthenticated ? stored : "demo",
    isAuthenticated,
    setMode: setPreferredMode,
  };
}