CREATE TABLE public.account_members (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), merchant_id uuid REFERENCES public.merchants(id), email text NOT NULL CHECK(email=lower(trim(email))), display_name text NOT NULL DEFAULT '', permissions text[] NOT NULL DEFAULT '{}', active boolean NOT NULL DEFAULT true, created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.account_members TO authenticated;
GRANT ALL ON public.account_members TO service_role;
ALTER TABLE public.account_members ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX account_members_scope_email ON public.account_members(coalesce(merchant_id,'00000000-0000-0000-0000-000000000000'::uuid),email);
CREATE INDEX account_members_merchant_id ON public.account_members(merchant_id);
CREATE INDEX account_members_email ON public.account_members(email);
CREATE POLICY account_members_read ON public.account_members FOR SELECT TO authenticated USING(email=lower((SELECT auth.jwt())->>'email') OR (merchant_id IN (SELECT id FROM public.merchants WHERE application_owner_id=(SELECT auth.uid()))) OR (merchant_id IS NULL AND (SELECT public.has_role((SELECT auth.uid()),'admin'))));
CREATE FUNCTION public.save_account_member(p_merchant_id uuid,p_email text,p_display_name text,p_permissions text[],p_active boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE allowed text[]; member_id uuid;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
 IF p_merchant_id IS NULL THEN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Platform administrator required'; END IF;
  allowed:=ARRAY['board','overview','merchants','settlement'];
 ELSE
  IF NOT EXISTS(SELECT 1 FROM public.merchants WHERE id=p_merchant_id AND application_owner_id=auth.uid()) THEN RAISE EXCEPTION 'Merchant owner required'; END IF;
  allowed:=ARRAY['overview','transactions','refunds','payouts','outlets'];
 END IF;
 IF p_email IS NULL OR length(trim(p_email))>254 OR trim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR lower(trim(p_email))=lower(auth.jwt()->>'email') THEN RAISE EXCEPTION 'Invalid member email'; END IF;
 IF p_permissions IS NULL OR NOT p_permissions <@ allowed OR array_position(p_permissions,NULL) IS NOT NULL OR length(coalesce(p_display_name,''))>120 THEN RAISE EXCEPTION 'Invalid permissions'; END IF;
 INSERT INTO public.account_members(merchant_id,email,display_name,permissions,active,created_by) VALUES(p_merchant_id,lower(trim(p_email)),trim(p_display_name),p_permissions,p_active,auth.uid())
 ON CONFLICT(coalesce(merchant_id,'00000000-0000-0000-0000-000000000000'::uuid),email) DO UPDATE SET display_name=EXCLUDED.display_name,permissions=EXCLUDED.permissions,active=EXCLUDED.active,updated_at=now() RETURNING id INTO member_id;
 RETURN member_id;
END $$;
REVOKE ALL ON FUNCTION public.save_account_member(uuid,text,text,text[],boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_account_member(uuid,text,text,text[],boolean) TO authenticated;
DROP POLICY IF EXISTS merchant_kyc_remove_unsubmitted ON storage.objects;
CREATE FUNCTION public.preserve_application_documents() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NOT coalesce(NEW.application_documents,'[]'::jsonb) @> coalesce(OLD.application_documents,'[]'::jsonb) THEN RAISE EXCEPTION 'Uploaded application documents cannot be removed or replaced'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER preserve_application_documents BEFORE UPDATE OF application_documents ON public.merchants FOR EACH ROW EXECUTE FUNCTION public.preserve_application_documents();