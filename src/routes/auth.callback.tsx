import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  AUTH_SESSION_QUERY_KEY,
  consumePostAuthRedirect,
  setPreferredMode,
} from "@/lib/account/auth";
import { platformHead } from "@/lib/sim/rebuild/head";

export const Route = createFileRoute("/auth/callback")({
  head: () =>
    platformHead(
      "Completing sign-in",
      "Confirming your Griv account session before continuing.",
    ),
  component: AuthCallback,
});

function AuthCallback() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<"checking" | "error">("checking");

  useEffect(() => {
    let settled = false;

    const finish = async () => {
      if (settled) return;
      settled = true;
      setPreferredMode("account");
      await queryClient.invalidateQueries({ queryKey: AUTH_SESSION_QUERY_KEY });
      const target = consumePostAuthRedirect("/account/welcome");
      await navigate({ to: target as never, replace: true });
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && session?.user) {
        void finish();
      }
    });

    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        void finish();
      } else {
        setTimeout(() => {
          if (!settled) setStatus("error");
        }, 4000);
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate, queryClient]);

  return (
    <div className="grid min-h-screen place-items-center bg-card px-6 text-center text-foreground">
      {status === "checking" ? (
        <div>
          <h1 className="text-xl font-semibold">Confirming your Griv account…</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            One moment while we finish signing you in.
          </p>
        </div>
      ) : (
        <div className="max-w-md">
          <h1 className="text-xl font-semibold">We could not confirm that sign-in link</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            The confirmation link may have expired or already been used. Try signing in directly.
          </p>
          <Button className="mt-5" asChild>
            <Link to="/auth" search={{ mode: "signin" }}>
              Back to sign in
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}