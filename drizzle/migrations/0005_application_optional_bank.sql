CREATE OR REPLACE FUNCTION public.submit_merchant_application(p_name text, p_uen text, p_phone text, p_business_type text, p_bank jsonb)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE code text;
BEGIN
  IF length(trim(coalesce(p_name,''))) < 2 OR length(p_name) > 200 THEN RAISE EXCEPTION 'invalid name'; END IF;
  IF coalesce(p_uen,'') !~ '^([0-9]{8}[A-Z]|[0-9]{9}[A-Z]|[TSR][0-9]{2}[A-Z]{2}[0-9]{4}[A-Z])$' THEN RAISE EXCEPTION 'invalid UEN'; END IF;
  IF coalesce(p_phone,'') !~ '^\+65 ?[0-9]{4} ?[0-9]{4}$' THEN RAISE EXCEPTION 'invalid phone'; END IF;
  IF coalesce(p_business_type,'') NOT IN ('POS','ONLINE','HYBRID') THEN RAISE EXCEPTION 'invalid type'; END IF;
  IF p_bank IS NOT NULL AND jsonb_typeof(p_bank) <> 'null' THEN
    IF coalesce(p_bank->>'bank_name','') NOT IN ('DBS Bank Singapore','OCBC Bank','UOB')
       OR length(trim(coalesce(p_bank->>'account_name',''))) < 2 OR length(p_bank->>'account_name') > 140
       OR coalesce(p_bank->>'account_no','') !~ '^[0-9-]{6,24}$' THEN RAISE EXCEPTION 'invalid bank'; END IF;
    p_bank := jsonb_build_object('bank_name', p_bank->>'bank_name', 'account_name', trim(p_bank->>'account_name'), 'account_no', p_bank->>'account_no', 'payout_method', 'FAST');
  ELSE
    p_bank := NULL;
  END IF;
  code := 'SG' || lpad((floor(random()*90000) + 10000)::text, 5, '0');
  INSERT INTO merchants (merchant_code, merchant_name, uen_number, contact_phone, business_type, kyc_status, settlement_bank)
  VALUES (code, trim(p_name), p_uen, p_phone, p_business_type, 'PENDING', p_bank);
  RETURN code;
END $$;