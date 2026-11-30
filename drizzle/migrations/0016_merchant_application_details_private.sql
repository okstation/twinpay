CREATE TYPE public.app_role AS ENUM ('admin','user');
CREATE TABLE public.user_roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, role public.app_role NOT NULL, UNIQUE(user_id,role));
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY user_roles_self_read ON public.user_roles FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()));
CREATE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role) $$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO authenticated,service_role;
ALTER TABLE public.merchants ADD COLUMN application_owner_id uuid, ADD COLUMN contact_name text, ADD COLUMN contact_email text, ADD COLUMN registered_address text, ADD COLUMN business_website text, ADD COLUMN application_documents jsonb NOT NULL DEFAULT '[]'::jsonb;
CREATE INDEX merchants_application_owner_idx ON public.merchants(application_owner_id,created_at DESC);
GRANT SELECT ON public.merchants TO authenticated;
CREATE POLICY merchant_application_private_read ON public.merchants FOR SELECT TO authenticated USING(application_owner_id=(SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()),'admin')));
GRANT SELECT ON public.merchant_fee_configs TO authenticated;
CREATE POLICY merchant_application_fees_read ON public.merchant_fee_configs FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.merchants m WHERE m.id=merchant_id AND (m.application_owner_id=(SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()),'admin')))));
GRANT SELECT ON public.fee_config_change_logs TO authenticated;
CREATE POLICY merchant_application_history_read ON public.fee_config_change_logs FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.merchants m WHERE m.id=merchant_id AND (m.application_owner_id=(SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()),'admin')))));
CREATE POLICY merchant_kyc_upload ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='merchant-kyc' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text);
CREATE POLICY merchant_kyc_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='merchant-kyc' AND ((storage.foldername(name))[1]=(SELECT auth.uid())::text OR (SELECT public.has_role((SELECT auth.uid()),'admin'))));
CREATE POLICY merchant_kyc_remove_unsubmitted ON storage.objects FOR DELETE TO authenticated USING(bucket_id='merchant-kyc' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text AND NOT EXISTS(SELECT 1 FROM public.merchants m,jsonb_array_elements(m.application_documents) d WHERE d->>'path'=name));
CREATE FUNCTION public.submit_merchant_application_details(p_name text,p_uen text,p_phone text,p_business_type text,p_bank jsonb,p_contact_name text,p_contact_email text,p_registered_address text,p_business_website text,p_documents jsonb) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE code text; d jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'sign in required'; END IF;
 IF length(trim(coalesce(p_contact_name,'')))<2 OR length(p_contact_name)>120 OR coalesce(p_contact_email,'') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR length(p_contact_email)>254 OR length(trim(coalesce(p_registered_address,'')))<5 OR length(p_registered_address)>500 OR length(coalesce(p_business_website,''))>300 OR (coalesce(p_business_website,'')<>'' AND p_business_website !~ '^https?://') THEN RAISE EXCEPTION 'invalid contact details'; END IF;
 IF jsonb_typeof(p_documents)<>'array' OR jsonb_array_length(p_documents)>3 THEN RAISE EXCEPTION 'invalid documents'; END IF;
 FOR d IN SELECT * FROM jsonb_array_elements(p_documents) LOOP
  IF d->>'kind' NOT IN ('acra','identity','bank') OR length(coalesce(d->>'name','')) NOT BETWEEN 1 AND 200 OR coalesce(d->>'mime','') NOT IN ('application/pdf','image/jpeg','image/png') OR (d->>'size')::numeric NOT BETWEEN 1 AND 5242880 OR split_part(d->>'path','/',1)<>auth.uid()::text OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='merchant-kyc' AND name=d->>'path') THEN RAISE EXCEPTION 'invalid document'; END IF;
 END LOOP;
 IF (SELECT count(DISTINCT d->>'kind') FROM jsonb_array_elements(p_documents) d)<>jsonb_array_length(p_documents) THEN RAISE EXCEPTION 'duplicate document type'; END IF;
 code:=public.submit_merchant_application(p_name,p_uen,p_phone,p_business_type,p_bank);
 UPDATE public.merchants SET application_owner_id=auth.uid(),contact_name=trim(p_contact_name),contact_email=lower(trim(p_contact_email)),registered_address=trim(p_registered_address),business_website=nullif(trim(p_business_website),''),application_documents=p_documents WHERE merchant_code=code;
 RETURN code;
END $$;
REVOKE EXECUTE ON FUNCTION public.submit_merchant_application_details(text,text,text,text,jsonb,text,text,text,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_merchant_application_details(text,text,text,text,jsonb,text,text,text,text,jsonb) TO authenticated,service_role;
CREATE FUNCTION public.guard_private_application_updates() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE owner uuid;
BEGIN
 IF TG_TABLE_NAME='merchants' THEN owner:=OLD.application_owner_id; ELSE SELECT application_owner_id INTO owner FROM public.merchants WHERE id=NEW.merchant_id; END IF;
 IF owner IS NOT NULL AND coalesce(auth.role(),'')<>'service_role' AND NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'authorized reviewer required'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER private_application_updates BEFORE UPDATE ON public.merchants FOR EACH ROW EXECUTE FUNCTION public.guard_private_application_updates();
CREATE TRIGGER private_application_fee_updates BEFORE INSERT OR UPDATE ON public.merchant_fee_configs FOR EACH ROW EXECUTE FUNCTION public.guard_private_application_updates();