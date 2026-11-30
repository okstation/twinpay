CREATE OR REPLACE FUNCTION public.update_merchant_phone(p_merchant_code text, p_phone text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_phone !~ '^\+65 ?[0-9]{4} ?[0-9]{4}$' THEN RAISE EXCEPTION 'invalid phone'; END IF;
  UPDATE merchants SET contact_phone = p_phone WHERE merchant_code = p_merchant_code;
  IF NOT FOUND THEN RAISE EXCEPTION 'merchant not found'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.update_settlement_bank(p_merchant_code text, p_bank_name text, p_account_name text, p_account_no text, p_swift text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF length(trim(coalesce(p_bank_name,''))) < 2 OR length(trim(coalesce(p_account_name,''))) < 2
     OR p_account_no !~ '^[0-9-]{6,24}$' OR coalesce(p_swift,'') !~ '^([A-Z0-9]{8}|[A-Z0-9]{11})?$' THEN RAISE EXCEPTION 'invalid bank details'; END IF;
  UPDATE merchants SET settlement_bank = jsonb_build_object('bank_name', trim(p_bank_name), 'account_name', trim(p_account_name),
    'account_no', p_account_no, 'swift', NULLIF(p_swift,''), 'payout_method', 'FAST / Cross-Border TT')
  WHERE merchant_code = p_merchant_code;
  IF NOT FOUND THEN RAISE EXCEPTION 'merchant not found'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.add_outlet(p_merchant_code text, p_outlet text, p_pos_sn text, p_domain text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE item jsonb;
BEGIN
  IF length(trim(coalesce(p_outlet,''))) < 2 OR length(p_outlet) > 120 THEN RAISE EXCEPTION 'invalid outlet'; END IF;
  IF coalesce(p_pos_sn,'') = '' AND coalesce(p_domain,'') = '' THEN RAISE EXCEPTION 'terminal or domain required'; END IF;
  item := CASE WHEN coalesce(p_pos_sn,'') <> '' THEN jsonb_build_object('outlet', trim(p_outlet), 'pos_sn', upper(trim(p_pos_sn)))
               ELSE jsonb_build_object('outlet', trim(p_outlet), 'domain', lower(trim(p_domain))) END;
  UPDATE merchants SET outlets_and_terminals = coalesce(outlets_and_terminals, '[]'::jsonb) || jsonb_build_array(item)
  WHERE merchant_code = p_merchant_code;
  IF NOT FOUND THEN RAISE EXCEPTION 'merchant not found'; END IF;
END $$;

REVOKE EXECUTE ON FUNCTION public.update_merchant_phone(text,text), public.update_settlement_bank(text,text,text,text,text), public.add_outlet(text,text,text,text) FROM public;
GRANT EXECUTE ON FUNCTION public.update_merchant_phone(text,text), public.update_settlement_bank(text,text,text,text,text), public.add_outlet(text,text,text,text) TO anon, authenticated, service_role;