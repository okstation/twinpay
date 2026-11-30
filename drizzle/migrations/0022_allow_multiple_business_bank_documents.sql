CREATE OR REPLACE FUNCTION public.submit_merchant_application_details(p_name text,p_uen text,p_phone text,p_business_type text,p_bank jsonb,p_contact_name text,p_contact_email text,p_registered_address text,p_business_website text,p_documents jsonb) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE code text; doc jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'sign in required'; END IF;
 IF length(trim(coalesce(p_contact_name,'')))<2 OR length(p_contact_name)>120 OR coalesce(p_contact_email,'') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR length(p_contact_email)>254 OR length(trim(coalesce(p_registered_address,'')))<5 OR length(p_registered_address)>500 OR length(coalesce(p_business_website,''))>300 OR (coalesce(p_business_website,'')<>'' AND p_business_website !~ '^https?://') THEN RAISE EXCEPTION 'invalid contact details'; END IF;
 IF p_documents IS NULL OR jsonb_typeof(p_documents)<>'array' THEN RAISE EXCEPTION 'invalid documents'; END IF;
 IF jsonb_array_length(p_documents)>20 THEN RAISE EXCEPTION 'invalid documents'; END IF;
 FOR doc IN SELECT value FROM jsonb_array_elements(p_documents) LOOP
  IF coalesce(doc->>'kind','') NOT IN ('acra','passport','identity','identity_front','identity_back','address_proof','business_proof','premises_photo','bank') OR length(coalesce(doc->>'name','')) NOT BETWEEN 1 AND 200 OR coalesce(doc->>'mime','') NOT IN ('application/pdf','image/jpeg','image/png') OR coalesce((doc->>'size')::numeric,0) NOT BETWEEN 1 AND 5242880 OR coalesce(split_part(doc->>'path','/',1),'')<>auth.uid()::text OR NOT EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id='merchant-kyc' AND o.name=doc->>'path') THEN RAISE EXCEPTION 'invalid document'; END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_documents) e GROUP BY e.value->>'kind' HAVING count(*) > CASE WHEN e.value->>'kind' IN ('business_proof','premises_photo','bank') THEN 5 ELSE 1 END) THEN RAISE EXCEPTION 'document count limit exceeded'; END IF;
 IF (SELECT count(DISTINCT e.value->>'path') FROM jsonb_array_elements(p_documents) e)<>jsonb_array_length(p_documents) THEN RAISE EXCEPTION 'duplicate document path'; END IF;
 code:=public.submit_merchant_application(p_name,p_uen,p_phone,p_business_type,p_bank);
 UPDATE public.merchants m SET application_owner_id=auth.uid(),contact_name=trim(p_contact_name),contact_email=lower(trim(p_contact_email)),registered_address=trim(p_registered_address),business_website=nullif(trim(p_business_website),''),application_documents=p_documents WHERE m.merchant_code=code;
 RETURN code;
END $$;
REVOKE EXECUTE ON FUNCTION public.submit_merchant_application_details(text,text,text,text,jsonb,text,text,text,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_merchant_application_details(text,text,text,text,jsonb,text,text,text,text,jsonb) TO authenticated,service_role;