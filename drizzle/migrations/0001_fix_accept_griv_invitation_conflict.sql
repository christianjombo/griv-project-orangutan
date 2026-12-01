CREATE OR REPLACE FUNCTION public.accept_griv_invitation(_invitation_id UUID)
RETURNS TABLE (business_id UUID, first_operation_id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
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
  ON CONFLICT ON CONSTRAINT griv_memberships_business_id_user_id_key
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