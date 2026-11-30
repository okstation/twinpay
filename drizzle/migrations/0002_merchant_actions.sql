CREATE OR REPLACE FUNCTION public.create_withdrawal(p_merchant_code text, p_source_amount numeric, p_target_currency text)
RETURNS public.withdrawal_orders
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE m_id uuid; markup numeric; base numeric; applied numeric; led public.merchant_ledgers; w public.withdrawal_orders;
BEGIN
  IF p_source_amount IS NULL OR p_source_amount <= 0 THEN RAISE EXCEPTION 'invalid amount'; END IF;
  base := CASE p_target_currency WHEN 'SGD' THEN 1 WHEN 'HKD' THEN 5.75 WHEN 'USD' THEN 0.742 WHEN 'CNY' THEN 5.38 END;
  IF base IS NULL THEN RAISE EXCEPTION 'unsupported currency'; END IF;
  SELECT id INTO m_id FROM merchants WHERE merchant_code = p_merchant_code;
  IF m_id IS NULL THEN RAISE EXCEPTION 'merchant not found'; END IF;
  SELECT * INTO led FROM merchant_ledgers WHERE merchant_id = m_id AND currency = 'SGD' FOR UPDATE;
  IF led.id IS NULL OR led.available_balance < p_source_amount THEN RAISE EXCEPTION 'insufficient balance'; END IF;
  SELECT COALESCE(max(fx_markup_rate), 0.003) INTO markup FROM merchant_fee_configs WHERE merchant_id = m_id;
  applied := CASE WHEN p_target_currency = 'SGD' THEN 1 ELSE round(base * (1 - markup), 6) END;
  INSERT INTO withdrawal_orders (withdrawal_no, merchant_id, source_currency, source_amount, target_currency, base_fx_rate, applied_fx_rate, fx_profit_amt, payout_fee_amt, target_payout_amt)
  VALUES ('WD' || to_char(now(),'YYYYMMDDHH24MISS') || lpad((floor(random()*1000))::text,3,'0'), m_id, 'SGD', p_source_amount, p_target_currency,
    base, applied, round(p_source_amount * (base - applied), 4), 0, round(p_source_amount * applied, 4))
  RETURNING * INTO w;
  UPDATE merchant_ledgers SET available_balance = available_balance - p_source_amount, frozen_balance = frozen_balance + p_source_amount WHERE id = led.id;
  RETURN w;
END $$;
REVOKE EXECUTE ON FUNCTION public.create_withdrawal(text,numeric,text) FROM public;
GRANT EXECUTE ON FUNCTION public.create_withdrawal(text,numeric,text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.submit_merchant_application(p_name text, p_uen text, p_phone text, p_business_type text, p_bank jsonb)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE code text;
BEGIN
  IF length(trim(coalesce(p_name,''))) < 2 OR length(p_name) > 200 THEN RAISE EXCEPTION 'invalid name'; END IF;
  IF p_uen !~ '^[0-9A-Z]{9,10}$' THEN RAISE EXCEPTION 'invalid UEN'; END IF;
  IF p_phone !~ '^\+65 ?[0-9]{4} ?[0-9]{4}$' THEN RAISE EXCEPTION 'invalid phone'; END IF;
  IF p_business_type NOT IN ('POS','ONLINE','HYBRID') THEN RAISE EXCEPTION 'invalid type'; END IF;
  code := 'SG' || lpad((floor(random()*90000) + 10000)::text, 5, '0');
  INSERT INTO merchants (merchant_code, merchant_name, uen_number, contact_phone, business_type, kyc_status, settlement_bank)
  VALUES (code, trim(p_name), p_uen, p_phone, p_business_type, 'PENDING', p_bank);
  RETURN code;
END $$;
REVOKE EXECUTE ON FUNCTION public.submit_merchant_application(text,text,text,text,jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.submit_merchant_application(text,text,text,text,jsonb) TO anon, authenticated, service_role;

INSERT INTO public.payment_orders (order_no, merchant_id, outlet_name, terminal_type, terminal_id, channel_code, tx_currency, tx_amount, snap_upstream_rate, snap_merchant_rate, upstream_fee_amt, merchant_fee_amt, merchant_net_amt, agent_profit_amt, settlement_status, created_at)
SELECT 'SGD7' || lpad(g::text, 4, '0'), '11111111-1111-1111-1111-111111111111', x.outlet, x.tt, x.tid, x.ch, 'SGD', x.amt, x.up, x.mr,
  round(x.amt*x.up,4), round(x.amt*x.mr,4), x.amt - round(x.amt*x.mr,4), round(x.amt*x.mr,4) - round(x.amt*x.up,4), 'SETTLED',
  now() - make_interval(days => 2 + (g % 6), hours => g % 9)
FROM generate_series(1, 18) g
CROSS JOIN LATERAL (SELECT
  (ARRAY['Orchard Road Flagship','Marina Bay Kiosk','Online Store'])[1 + g % 3] AS outlet,
  (ARRAY['POS','POS','ONLINE'])[1 + g % 3] AS tt,
  (ARRAY['POS-SG-001','POS-SG-002','shop.merlioncoffee.sg'])[1 + g % 3] AS tid,
  (ARRAY['PayNow QR','Visa / Mastercard','Alipay+'])[1 + (g / 2) % 3] AS ch,
  (180 + (g * 137) % 900)::numeric AS amt,
  (ARRAY[0.006,0.024,0.022])[1 + (g / 2) % 3]::numeric AS up,
  (ARRAY[0.009,0.028,0.025])[1 + (g / 2) % 3]::numeric AS mr) x;