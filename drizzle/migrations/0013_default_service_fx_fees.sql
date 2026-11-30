ALTER TABLE public.merchant_fee_configs ALTER COLUMN service_fee_rate SET DEFAULT 0.003, ALTER COLUMN fixed_fee SET DEFAULT 1, ALTER COLUMN fx_markup_rate SET DEFAULT 0.002;
CREATE OR REPLACE FUNCTION public.approve_merchant(p_merchant_id uuid)
 RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE sub text;
BEGIN
  sub := 'SG_UP_SUB_' || lpad((floor(random()*900000) + 100000)::text, 6, '0');
  UPDATE merchants SET kyc_status = 'ACTIVE', upstream_sub_mid = sub, reject_reason = NULL
  WHERE id = p_merchant_id AND kyc_status IN ('PENDING','UPSTREAM_REVIEW');
  IF NOT FOUND THEN RAISE EXCEPTION 'merchant not pending'; END IF;
  INSERT INTO merchant_fee_configs (merchant_id, channel_code, upstream_cost_rate, merchant_fee_rate, fx_markup_rate, service_fee_rate, fixed_fee) VALUES
    (p_merchant_id, 'PayNow QR', 0.006, 0.009, 0.002, 0.003, 1),
    (p_merchant_id, 'Alipay+', 0.022, 0.025, 0.002, 0.003, 1),
    (p_merchant_id, 'WeChat Pay', 0.022, 0.025, 0.002, 0.003, 1),
    (p_merchant_id, '云闪付', 0.018, 0.022, 0.002, 0.003, 1),
    (p_merchant_id, 'Visa / Mastercard', 0.024, 0.028, 0.002, 0.003, 1)
  ON CONFLICT (merchant_id, channel_code) DO NOTHING;
  INSERT INTO merchant_ledgers (merchant_id, currency) VALUES (p_merchant_id, 'SGD'), (p_merchant_id, 'USD')
  ON CONFLICT (merchant_id, currency) DO NOTHING;
  RETURN sub;
END $function$;
UPDATE public.merchant_fee_configs SET service_fee_rate = 0.003, fixed_fee = 1, fx_markup_rate = 0.002;