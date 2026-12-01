import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Logo, LogoMark } from "@/components/griv/Logo";
import { useAccountSession } from "@/lib/account/auth";

export function WelcomeScreen() {
  const { data: session, isLoading } = useAccountSession();
  const steps = ["Start", "Run", "Manage", "Grow", "Scale"];

  if (isLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-blackwood text-sm text-blackwood-foreground/70">
        Loading your Griv account…
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div className="relative flex min-h-screen flex-col overflow-hidden bg-blackwood text-blackwood-foreground">
        <div className="px-8 py-7">
          <Link to="/">
            <Logo variant="light" className="h-8" />
          </Link>
        </div>
        <div className="relative z-10 mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-8 pb-20">
          <p className="label-caps text-primary">EMAIL VERIFICATION REQUIRED</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight">
            Verify your email to enter Griv.
          </h1>
          <p className="mt-4 text-base text-blackwood-foreground/75">
            Create an account or log in and confirm your 6-digit verification code before opening
            your workspace.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className="btn btn-primary">
              Create account
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="btn border border-blackwood-foreground/25 text-blackwood-foreground hover:border-blackwood-foreground/60"
            >
              Log in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const firstName = (
    session.profile?.first_name ||
    session.profile?.display_name.split(" ")[0] ||
    ""
  ).toUpperCase();

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-blackwood text-blackwood-foreground">
      <div className="px-8 py-7">
        <Link to="/workspace">
          <Logo variant="light" className="h-8" />
        </Link>
      </div>
      <div className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-8 pb-20">
        <p className="label-caps text-primary">
          WELCOME{firstName ? `, ${firstName}` : ""}
        </p>
        <h1 className="mt-4 text-5xl font-semibold leading-[1.05] tracking-tight md:text-6xl">
          Welcome to Griv.
          <br />
          <span className="text-blackwood-foreground/55">Your workspace is ready.</span>
        </h1>
        <p className="mt-6 max-w-xl text-lg text-blackwood-foreground/75">
          Your account is set up. You can start configuring a business now or explore your
          workspace first.
        </p>
        <div className="mt-10 flex flex-wrap items-center gap-5">
          <Link to="/onboarding" className="btn btn-primary h-12 px-6">
            Set up my business
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/workspace"
            className="text-sm font-medium text-blackwood-foreground/75 hover:text-blackwood-foreground"
          >
            I&apos;ll do this later
          </Link>
        </div>
        <div className="mt-16 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.14em] text-blackwood-foreground/50">
          {steps.map((s, i) => (
            <span key={s} className="flex items-center gap-3">
              <span className={i === 0 ? "text-primary" : ""}>{s}</span>
              {i < steps.length - 1 && <span className="h-px w-8 bg-blackwood-foreground/25" />}
            </span>
          ))}
        </div>
      </div>
      <LogoMark className="pointer-events-none absolute -right-40 top-1/2 h-[640px] w-[640px] -translate-y-1/2 opacity-[0.12]" />
    </div>
  );
}