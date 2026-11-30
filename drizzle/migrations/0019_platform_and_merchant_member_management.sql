CREATE OR REPLACE FUNCTION public.save_account_member(p_merchant_id uuid,p_email text,p_display_name text,p_permissions text[],p_active boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE allowed text[]; member_id uuid;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
 IF p_merchant_id IS NULL THEN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Platform administrator required'; END IF;
  allowed:=ARRAY['board','overview','merchants','settlement'];
 ELSE
  IF NOT public.has_role(auth.uid(),'admin') AND NOT EXISTS(SELECT 1 FROM public.merchants WHERE id=p_merchant_id AND application_owner_id=auth.uid()) THEN RAISE EXCEPTION 'Merchant owner required'; END IF;
  allowed:=ARRAY['overview','transactions','refunds','payouts','outlets'];
 END IF;
 IF p_email IS NULL OR length(trim(p_email))>254 OR trim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR lower(trim(p_email))=lower(auth.jwt()->>'email') THEN RAISE EXCEPTION 'Invalid member email'; END IF;
 IF p_permissions IS NULL OR NOT p_permissions <@ allowed OR array_position(p_permissions,NULL) IS NOT NULL OR length(trim(coalesce(p_display_name,''))) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'Invalid permissions'; END IF;
 INSERT INTO public.account_members(merchant_id,email,display_name,permissions,active,created_by) VALUES(p_merchant_id,lower(trim(p_email)),trim(p_display_name),p_permissions,p_active,auth.uid())
 ON CONFLICT(coalesce(merchant_id,'00000000-0000-0000-0000-000000000000'::uuid),email) DO UPDATE SET display_name=EXCLUDED.display_name,permissions=EXCLUDED.permissions,active=EXCLUDED.active,updated_at=now() RETURNING id INTO member_id;
 RETURN member_id;
END $$;
CREATE FUNCTION public.save_platform_member(p_email text,p_display_name text,p_permissions text[],p_active boolean) RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT public.save_account_member(NULL,p_email,p_display_name,p_permissions,p_active) $$;
REVOKE ALL ON FUNCTION public.save_platform_member(text,text,text[],boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_platform_member(text,text,text[],boolean) TO authenticated;
ALTER POLICY account_members_read ON public.account_members USING(email=lower((SELECT auth.jwt())->>'email') OR merchant_id IN (SELECT id FROM public.merchants WHERE application_owner_id=(SELECT auth.uid())) OR (SELECT public.has_role((SELECT auth.uid()),'admin')));