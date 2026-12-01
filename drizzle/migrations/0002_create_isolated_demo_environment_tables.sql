CREATE TABLE public.demo_tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id TEXT NOT NULL,
  requester_name TEXT NOT NULL,
  requester_email TEXT NOT NULL,
  company_name TEXT NOT NULL DEFAULT '',
  provisioning_status TEXT NOT NULL DEFAULT 'active'
    CHECK (provisioning_status IN ('provisioning', 'active', 'expired', 'revoked')),
  cleanup_status TEXT NOT NULL DEFAULT 'not_due'
    CHECK (cleanup_status IN ('not_due', 'pending', 'cleaned', 'retry_scheduled')),
  duration_hours INTEGER NOT NULL DEFAULT 48
    CHECK (duration_hours >= 1 AND duration_hours <= 168),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  cleaned_at TIMESTAMPTZ,
  cleanup_attempts INTEGER NOT NULL DEFAULT 0,
  feature_availability JSONB NOT NULL DEFAULT '{}'::jsonb,
  state JSONB NOT NULL DEFAULT '{}'::jsonb,
  request_fingerprint TEXT NOT NULL DEFAULT ''
);

CREATE TABLE public.demo_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.demo_tenants(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX demo_tenants_expires_at_idx ON public.demo_tenants (expires_at);
CREATE INDEX demo_tenants_fingerprint_created_idx ON public.demo_tenants (request_fingerprint, created_at DESC);
CREATE INDEX demo_sessions_tenant_id_idx ON public.demo_sessions (tenant_id);

GRANT ALL ON public.demo_tenants TO service_role;
GRANT ALL ON public.demo_sessions TO service_role;

ALTER TABLE public.demo_tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demo_sessions ENABLE ROW LEVEL SECURITY;