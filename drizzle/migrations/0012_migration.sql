CREATE OR REPLACE FUNCTION public.update_fee_config_with_service(p_merchant_id uuid, p_channel text, p_upstream numeric, p_merchant numeric, p_fx numeric, p_service numeric, p_fixed numeric)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF p_upstream IS NULL OR p_merchant IS NULL OR p_fx IS NULL OR p_service IS NULL OR p_fixed IS NULL OR
     p_upstream::text IN ('NaN','Infinity','-Infinity') OR p_merchant::text IN ('NaN','Infinity','-Infinity') OR p_fx::text IN ('NaN','Infinity','-Infinity') OR p_service::text IN ('NaN','Infinity','-Infinity') OR p_fixed::text IN ('NaN','Infinity','-Infinity') OR
     p_upstream < 0 OR p_merchant < 0 OR p_fx < 0 OR p_service < 0 OR p_fixed < 0 OR p_upstream > 0.1 OR p_merchant > 0.1 OR p_fx > 0.05 OR p_merchant + p_service >= 1 THEN RAISE EXCEPTION 'invalid fee configuration'; END IF;
  IF p_merchant < p_upstream THEN RAISE EXCEPTION 'merchant rate below upstream cost'; END IF;
  IF NOT EXISTS (SELECT 1 FROM merchants WHERE id = p_merchant_id) THEN RAISE EXCEPTION 'merchant not found'; END IF;
  IF p_channel IS NULL OR p_channel NOT IN ('PayNow QR','Alipay+','WeChat Pay','云闪付','Visa / Mastercard') THEN RAISE EXCEPTION 'invalid channel'; END IF;
  INSERT INTO merchant_fee_configs (merchant_id, channel_code, upstream_cost_rate, merchant_fee_rate, fx_markup_rate, service_fee_rate, fixed_fee)
  VALUES (p_merchant_id, p_channel, p_upstream, p_merchant, p_fx, p_service, p_fixed)
  ON CONFLICT (merchant_id, channel_code) DO UPDATE SET upstream_cost_rate = EXCLUDED.upstream_cost_rate, merchant_fee_rate = EXCLUDED.merchant_fee_rate, fx_markup_rate = EXCLUDED.fx_markup_rate, service_fee_rate = EXCLUDED.service_fee_rate, fixed_fee = EXCLUDED.fixed_fee;
END $function$;

CREATE OR REPLACE FUNCTION public.approve_merchant(p_merchant_id uuid)
 RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE sub text;
BEGIN
  sub := 'SG_UP_SUB_' || lpad((floor(random()*900000) + 100000)::text, 6, '0');
  UPDATE merchants SET kyc_status = 'ACTIVE', upstream_sub_mid = sub, reject_reason = NULL
  WHERE id = p_merchant_id AND kyc_status IN ('PENDING','UPSTREAM_REVIEW');
  IF NOT FOUND THEN RAISE EXCEPTION 'merchant not pending'; END IF;
  INSERT INTO merchant_fee_configs (merchant_id, channel_code, upstream_cost_rate, merchant_fee_rate, fx_markup_rate) VALUES
    (p_merchant_id, 'PayNow QR', 0.006, 0.009, 0.003),
    (p_merchant_id, 'Alipay+', 0.022, 0.025, 0.003),
    (p_merchant_id, 'WeChat Pay', 0.022, 0.025, 0.003),
    (p_merchant_id, '云闪付', 0.018, 0.022, 0.003),
    (p_merchant_id, 'Visa / Mastercard', 0.024, 0.028, 0.003)
  ON CONFLICT (merchant_id, channel_code) DO NOTHING;
  INSERT INTO merchant_ledgers (merchant_id, currency) VALUES (p_merchant_id, 'SGD'), (p_merchant_id, 'USD')
  ON CONFLICT (merchant_id, currency) DO NOTHING;
  RETURN sub;
END $function$;

INSERT INTO public.merchant_fee_configs (merchant_id, channel_code, upstream_cost_rate, merchant_fee_rate, fx_markup_rate)
SELECT m.id, c.code, c.up, c.mr, 0.003 FROM public.merchants m
CROSS JOIN (VALUES ('WeChat Pay', 0.022::numeric, 0.025::numeric), ('云闪付', 0.018::numeric, 0.022::numeric)) AS c(code, up, mr)
WHERE m.kyc_status = 'ACTIVE'
ON CONFLICT (merchant_id, channel_code) DO NOTHING;