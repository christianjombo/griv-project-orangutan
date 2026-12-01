ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS job_title TEXT NOT NULL DEFAULT '';

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
CREATE POLICY profiles_insert_own
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.handle_new_griv_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name TEXT;
  v_phone TEXT;
  v_title TEXT;
BEGIN
  v_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'display_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'Griv User'
  );
  v_phone := COALESCE(trim(NEW.raw_user_meta_data ->> 'phone'), '');
  v_title := COALESCE(trim(NEW.raw_user_meta_data ->> 'job_title'), '');

  INSERT INTO public.profiles (id, display_name, phone, job_title)
  VALUES (NEW.id, v_name, v_phone, v_title)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_profile ON auth.users;
CREATE TRIGGER on_auth_user_created_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_griv_profile();

-- 1. Account-registered businesses (strictly isolated from Demo/Training data)
CREATE TABLE public.griv_businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  organization_name TEXT,
  country TEXT NOT NULL,
  city TEXT NOT NULL,
  legal_form TEXT NOT NULL,
  registration_number TEXT NOT NULL DEFAULT '',
  category_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  requested_capabilities TEXT[] NOT NULL DEFAULT '{}',
  verification_requirements TEXT[] NOT NULL DEFAULT '{}',
  verification_status TEXT NOT NULL DEFAULT 'Information required'
    CHECK (verification_status IN ('Information required', 'Under review')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX griv_businesses_owner_idx ON public.griv_businesses (owner_user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.griv_businesses TO authenticated;
GRANT ALL ON public.griv_businesses TO service_role;
ALTER TABLE public.griv_businesses ENABLE ROW LEVEL SECURITY;

-- 2. Locations belonging to a registered business
CREATE TABLE public.griv_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.griv_businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX griv_locations_business_idx ON public.griv_locations (business_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.griv_locations TO authenticated;
GRANT ALL ON public.griv_locations TO service_role;
ALTER TABLE public.griv_locations ENABLE ROW LEVEL SECURITY;

-- 3. Operations belonging to a business & location
CREATE TABLE public.griv_operations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.griv_businesses(id) ON DELETE CASCADE,
  location_id UUID NOT NULL REFERENCES public.griv_locations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  setup JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX griv_operations_business_idx ON public.griv_operations (business_id);
CREATE INDEX griv_operations_location_idx ON public.griv_operations (location_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.griv_operations TO authenticated;
GRANT ALL ON public.griv_operations TO service_role;
ALTER TABLE public.griv_operations ENABLE ROW LEVEL SECURITY;

-- 4. Scoped business memberships (separate from user account identity)
CREATE TABLE public.griv_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.griv_businesses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  display_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'employee', 'developer')),
  operation_ids UUID[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (business_id, user_id)
);

CREATE INDEX griv_memberships_user_idx ON public.griv_memberships (user_id);
CREATE INDEX griv_memberships_business_idx ON public.griv_memberships (business_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.griv_memberships TO authenticated;
GRANT ALL ON public.griv_memberships TO service_role;
ALTER TABLE public.griv_memberships ENABLE ROW LEVEL SECURITY;

-- 5. Pending staff invitations (invited employees accept without registering a business)
CREATE TABLE public.griv_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.griv_businesses(id) ON DELETE CASCADE,
  invited_by_user_id UUID NOT NULL,
  invitee_name TEXT NOT NULL,
  invitee_email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('manager', 'employee', 'developer')),
  operation_ids UUID[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'Invited' CHECK (status IN ('Invited', 'Accepted', 'Revoked')),
  accepted_by_user_id UUID,
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX griv_invitations_business_idx ON public.griv_invitations (business_id);
CREATE INDEX griv_invitations_email_idx ON public.griv_invitations (lower(invitee_email));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.griv_invitations TO authenticated;
GRANT ALL ON public.griv_invitations TO service_role;
ALTER TABLE public.griv_invitations ENABLE ROW LEVEL SECURITY;

-- Security-definer access helpers (prevent recursive RLS)
CREATE OR REPLACE FUNCTION public.griv_can_manage_business(_business_id UUID, _user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.griv_businesses b
    WHERE b.id = _business_id AND b.owner_user_id = _user_id
  ) OR EXISTS (
    SELECT 1 FROM public.griv_memberships m
    WHERE m.business_id = _business_id
      AND m.user_id = _user_id
      AND m.status = 'Active'
      AND m.role IN ('owner', 'manager')
  );
$$;

CREATE OR REPLACE FUNCTION public.griv_can_view_business(_business_id UUID, _user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.griv_businesses b
    WHERE b.id = _business_id AND b.owner_user_id = _user_id
  ) OR EXISTS (
    SELECT 1 FROM public.griv_memberships m
    WHERE m.business_id = _business_id
      AND m.user_id = _user_id
      AND m.status = 'Active'
  );
$$;

CREATE OR REPLACE FUNCTION public.griv_can_view_operation(_operation_id UUID, _business_id UUID, _user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.griv_businesses b
    WHERE b.id = _business_id AND b.owner_user_id = _user_id
  ) OR EXISTS (
    SELECT 1 FROM public.griv_memberships m
    WHERE m.business_id = _business_id
      AND m.user_id = _user_id
      AND m.status = 'Active'
      AND (
        m.role IN ('owner', 'manager', 'developer')
        OR _operation_id = ANY(m.operation_ids)
      )
  );
$$;

REVOKE EXECUTE ON FUNCTION public.griv_can_manage_business(UUID, UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.griv_can_manage_business(UUID, UUID) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.griv_can_view_business(UUID, UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.griv_can_view_business(UUID, UUID) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.griv_can_view_operation(UUID, UUID, UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.griv_can_view_operation(UUID, UUID, UUID) TO authenticated, service_role;

-- RLS policies for griv_businesses
CREATE POLICY griv_businesses_select
  ON public.griv_businesses FOR SELECT TO authenticated
  USING (public.griv_can_view_business(id, (SELECT auth.uid())));

CREATE POLICY griv_businesses_insert
  ON public.griv_businesses FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = (SELECT auth.uid()) AND verification_status = 'Information required');

CREATE POLICY griv_businesses_update
  ON public.griv_businesses FOR UPDATE TO authenticated
  USING (public.griv_can_manage_business(id, (SELECT auth.uid())))
  WITH CHECK (public.griv_can_manage_business(id, (SELECT auth.uid())));

CREATE POLICY griv_businesses_delete
  ON public.griv_businesses FOR DELETE TO authenticated
  USING (owner_user_id = (SELECT auth.uid()));

-- RLS policies for griv_locations
CREATE POLICY griv_locations_select
  ON public.griv_locations FOR SELECT TO authenticated
  USING (public.griv_can_view_business(business_id, (SELECT auth.uid())));

CREATE POLICY griv_locations_insert
  ON public.griv_locations FOR INSERT TO authenticated
  WITH CHECK (public.griv_can_manage_business(business_id, (SELECT auth.uid())));

CREATE POLICY griv_locations_update
  ON public.griv_locations FOR UPDATE TO authenticated
  USING (public.griv_can_manage_business(business_id, (SELECT auth.uid())))
  WITH CHECK (public.griv_can_manage_business(business_id, (SELECT auth.uid())));

CREATE POLICY griv_locations_delete
  ON public.griv_locations FOR DELETE TO authenticated
  USING (public.griv_can_manage_business(business_id, (SELECT auth.uid())));

-- RLS policies for griv_operations
CREATE POLICY griv_operations_select
  ON public.griv_operations FOR SELECT TO authenticated
  USING (public.griv_can_view_operation(id, business_id, (SELECT auth.uid())));

CREATE POLICY griv_operations_insert
  ON public.griv_operations FOR INSERT TO authenticated
  WITH CHECK (public.griv_can_manage_business(business_id, (SELECT auth.uid())));

CREATE POLICY griv_operations_update
  ON public.griv_operations FOR UPDATE TO authenticated
  USING (public.griv_can_manage_business(business_id, (SELECT auth.uid())))
  WITH CHECK (public.griv_can_manage_business(business_id, (SELECT auth.uid())));

CREATE POLICY griv_operations_delete
  ON public.griv_operations FOR DELETE TO authenticated
  USING (public.griv_can_manage_business(business_id, (SELECT auth.uid())));

-- RLS policies for griv_memberships
CREATE POLICY griv_memberships_select
  ON public.griv_memberships FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR public.griv_can_manage_business(business_id, (SELECT auth.uid()))
  );

CREATE POLICY griv_memberships_update
  ON public.griv_memberships FOR UPDATE TO authenticated
  USING (public.griv_can_manage_business(business_id, (SELECT auth.uid())) AND role <> 'owner')
  WITH CHECK (public.griv_can_manage_business(business_id, (SELECT auth.uid())) AND role <> 'owner');

-- RLS policies for griv_invitations
CREATE POLICY griv_invitations_select
  ON public.griv_invitations FOR SELECT TO authenticated
  USING (public.griv_can_manage_business(business_id, (SELECT auth.uid())));

CREATE POLICY griv_invitations_insert
  ON public.griv_invitations FOR INSERT TO authenticated
  WITH CHECK (
    invited_by_user_id = (SELECT auth.uid())
    AND public.griv_can_manage_business(business_id, (SELECT auth.uid()))
    AND status = 'Invited'
  );

CREATE POLICY griv_invitations_update
  ON public.griv_invitations FOR UPDATE TO authenticated
  USING (public.griv_can_manage_business(business_id, (SELECT auth.uid())))
  WITH CHECK (public.griv_can_manage_business(business_id, (SELECT auth.uid())));

CREATE POLICY griv_invitations_delete
  ON public.griv_invitations FOR DELETE TO authenticated
  USING (public.griv_can_manage_business(business_id, (SELECT auth.uid())));

-- Atomic business registration RPC (for an already-authenticated Griv account)
CREATE OR REPLACE FUNCTION public.register_griv_business(
  _name TEXT,
  _category TEXT,
  _country TEXT,
  _city TEXT,
  _legal_form TEXT,
  _registration_number TEXT,
  _category_details JSONB,
  _requested_capabilities TEXT[],
  _verification_requirements TEXT[],
  _organization_name TEXT,
  _location_name TEXT,
  _location_address TEXT,
  _operations JSONB
)
RETURNS TABLE (business_id UUID, location_id UUID, first_operation_id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_email TEXT := COALESCE(auth.jwt() ->> 'email', '');
  v_display_name TEXT;
  v_business_id UUID;
  v_location_id UUID;
  v_first_op_id UUID;
  v_op_ids UUID[] := '{}';
  v_op JSONB;
  v_op_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to register a business.';
  END IF;

  IF trim(COALESCE(_name, '')) = '' OR trim(COALESCE(_city, '')) = ''
     OR trim(COALESCE(_location_name, '')) = '' OR trim(COALESCE(_location_address, '')) = '' THEN
    RAISE EXCEPTION 'Complete the required business and location details.';
  END IF;

  IF jsonb_typeof(_operations) <> 'array' OR jsonb_array_length(_operations) < 1 THEN
    RAISE EXCEPTION 'Add at least one intended operation.';
  END IF;

  SELECT COALESCE(NULLIF(trim(p.display_name), ''), split_part(v_email, '@', 1), 'Business owner')
  INTO v_display_name
  FROM public.profiles p
  WHERE p.id = v_user_id;

  v_display_name := COALESCE(v_display_name, NULLIF(split_part(v_email, '@', 1), ''), 'Business owner');

  INSERT INTO public.griv_businesses (
    owner_user_id, name, category, organization_name, country, city,
    legal_form, registration_number, category_details,
    requested_capabilities, verification_requirements, verification_status
  )
  VALUES (
    v_user_id,
    trim(_name),
    _category,
    NULLIF(trim(COALESCE(_organization_name, '')), ''),
    trim(_country),
    trim(_city),
    trim(_legal_form),
    trim(COALESCE(_registration_number, '')),
    COALESCE(_category_details, '{}'::jsonb),
    COALESCE(_requested_capabilities, '{}'),
    COALESCE(_verification_requirements, '{}'),
    'Information required'
  )
  RETURNING id INTO v_business_id;

  INSERT INTO public.griv_locations (business_id, name, address)
  VALUES (v_business_id, trim(_location_name), trim(_location_address))
  RETURNING id INTO v_location_id;

  FOR v_op IN SELECT * FROM jsonb_array_elements(_operations)
  LOOP
    INSERT INTO public.griv_operations (business_id, location_id, name, category, setup)
    VALUES (
      v_business_id,
      v_location_id,
      COALESCE(NULLIF(trim(v_op ->> 'name'), ''), 'Primary operation'),
      COALESCE(NULLIF(trim(v_op ->> 'category'), ''), _category),
      '{}'::jsonb
    )
    RETURNING id INTO v_op_id;

    v_op_ids := array_append(v_op_ids, v_op_id);
    IF v_first_op_id IS NULL THEN
      v_first_op_id := v_op_id;
    END IF;
  END LOOP;

  INSERT INTO public.griv_memberships (
    business_id, user_id, display_name, email, role, operation_ids, status
  )
  VALUES (
    v_business_id, v_user_id, v_display_name, v_email, 'owner', v_op_ids, 'Active'
  );

  RETURN QUERY SELECT v_business_id, v_location_id, v_first_op_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.register_griv_business(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT[], TEXT[], TEXT, TEXT, TEXT, JSONB) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.register_griv_business(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT[], TEXT[], TEXT, TEXT, TEXT, JSONB) TO authenticated, service_role;

-- View pending invitations addressed to the currently signed-in user's email
CREATE OR REPLACE FUNCTION public.get_my_griv_invitations()
RETURNS TABLE (
  id UUID,
  business_id UUID,
  business_name TEXT,
  business_city TEXT,
  business_country TEXT,
  invitee_name TEXT,
  invitee_email TEXT,
  role TEXT,
  operation_ids UUID[],
  operation_names TEXT[],
  status TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(trim(COALESCE(auth.jwt() ->> 'email', '')));
BEGIN
  IF auth.uid() IS NULL OR v_email = '' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    i.id,
    i.business_id,
    b.name AS business_name,
    b.city AS business_city,
    b.country AS business_country,
    i.invitee_name,
    i.invitee_email,
    i.role,
    i.operation_ids,
    COALESCE(
      (SELECT array_agg(o.name ORDER BY o.created_at)
       FROM public.griv_operations o
       WHERE o.id = ANY(i.operation_ids)),
      '{}'::TEXT[]
    ) AS operation_names,
    i.status,
    i.created_at
  FROM public.griv_invitations i
  JOIN public.griv_businesses b ON b.id = i.business_id
  WHERE lower(trim(i.invitee_email)) = v_email
    AND i.status = 'Invited'
  ORDER BY i.created_at DESC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_my_griv_invitations() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_my_griv_invitations() TO authenticated, service_role;

-- Accept an invitation addressed to the currently signed-in user's email
CREATE OR REPLACE FUNCTION public.accept_griv_invitation(_invitation_id UUID)
RETURNS TABLE (business_id UUID, first_operation_id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_email TEXT := lower(trim(COALESCE(auth.jwt() ->> 'email', '')));
  v_inv public.griv_invitations%ROWTYPE;
  v_display_name TEXT;
BEGIN
  IF v_user_id IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'Sign in with your Griv account to accept an invitation.';
  END IF;

  SELECT * INTO v_inv
  FROM public.griv_invitations
  WHERE id = _invitation_id
    AND status = 'Invited'
    AND lower(trim(invitee_email)) = v_email
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No pending invitation was found for this account.';
  END IF;

  SELECT COALESCE(NULLIF(trim(p.display_name), ''), v_inv.invitee_name, split_part(v_email, '@', 1))
  INTO v_display_name
  FROM public.profiles p
  WHERE p.id = v_user_id;

  v_display_name := COALESCE(v_display_name, v_inv.invitee_name);

  INSERT INTO public.griv_memberships (
    business_id, user_id, display_name, email, role, operation_ids, status
  )
  VALUES (
    v_inv.business_id, v_user_id, v_display_name, v_email, v_inv.role, v_inv.operation_ids, 'Active'
  )
  ON CONFLICT (business_id, user_id)
  DO UPDATE SET
    role = EXCLUDED.role,
    operation_ids = EXCLUDED.operation_ids,
    status = 'Active',
    display_name = EXCLUDED.display_name;

  UPDATE public.griv_invitations
  SET status = 'Accepted',
      accepted_by_user_id = v_user_id,
      accepted_at = now()
  WHERE id = v_inv.id;

  RETURN QUERY SELECT v_inv.business_id, v_inv.operation_ids[1];
END;
$$;

REVOKE EXECUTE ON FUNCTION public.accept_griv_invitation(UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.accept_griv_invitation(UUID) TO authenticated, service_role;