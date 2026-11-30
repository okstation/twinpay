ALTER TABLE public.merchants ADD COLUMN registration_region text CHECK (registration_region IN ('SG','MY','CN'));
CREATE INDEX IF NOT EXISTS merchants_application_owner_idx ON public.merchants(application_owner_id);
CREATE OR REPLACE FUNCTION public.submit_merchant_portal_intake(p_name text,p_region text,p_phone text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE code text; owner uuid := auth.uid(); email text := lower(auth.jwt()->>'email');
BEGIN
IF owner IS NULL OR coalesce(email,'')='' OR coalesce((auth.jwt()->>'is_anonymous')::boolean,false) THEN RAISE EXCEPTION 'verified email required'; END IF;
IF NOT EXISTS(SELECT 1 FROM auth.users WHERE id=owner AND email_confirmed_at IS NOT NULL AND lower(auth.users.email)=email) THEN RAISE EXCEPTION 'verified email required'; END IF;
IF length(trim(coalesce(p_name,''))) NOT BETWEEN 2 AND 200 OR p_region IS NULL OR p_region NOT IN ('SG','MY','CN') OR coalesce(p_phone,'') !~ '^\+(65[0-9]{8}|60[0-9]{8,10}|86[0-9]{11}|852[0-9]{8})$' THEN RAISE EXCEPTION 'invalid application'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(owner::text,0));
SELECT merchant_code INTO code FROM public.merchants WHERE application_owner_id=owner ORDER BY created_at DESC LIMIT 1;
IF code IS NOT NULL THEN RETURN code; END IF;
code := p_region || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
INSERT INTO public.merchants(merchant_code,merchant_name,contact_phone,business_type,kyc_status,application_owner_id,contact_email,registration_region) VALUES(code,trim(p_name),p_phone,'HYBRID','PENDING',owner,email,p_region);
RETURN code;
END; $$;
REVOKE ALL ON FUNCTION public.submit_merchant_portal_intake(text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_merchant_portal_intake(text,text,text) TO authenticated,service_role;