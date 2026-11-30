CREATE OR REPLACE FUNCTION public.approve_merchant(p_merchant_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE sub text;
BEGIN
  sub := 'SG_UP_SUB_' || lpad((floor(random()*900000) + 100000)::text, 6, '0');
  UPDATE merchants SET kyc_status = 'ACTIVE', upstream_sub_mid = sub, reject_reason = NULL
  WHERE id = p_merchant_id AND kyc_status IN ('PENDING','UPSTREAM_REVIEW');
  IF NOT FOUND THEN RAISE EXCEPTION 'merchant not pending'; END IF;
  INSERT INTO merchant_fee_configs (merchant_id, channel_code, upstream_cost_rate, merchant_fee_rate, fx_markup_rate) VALUES
    (p_merchant_id, 'PayNow QR', 0.006, 0.009, 0.003),
    (p_merchant_id, 'Alipay+', 0.022, 0.025, 0.003),
    (p_merchant_id, 'Visa / Mastercard', 0.024, 0.028, 0.003)
  ON CONFLICT (merchant_id, channel_code) DO NOTHING;
  INSERT INTO merchant_ledgers (merchant_id, currency) VALUES (p_merchant_id, 'SGD'), (p_merchant_id, 'USD')
  ON CONFLICT (merchant_id, currency) DO NOTHING;
  RETURN sub;
END $$;

CREATE OR REPLACE FUNCTION public.update_fee_config(p_merchant_id uuid, p_channel text, p_upstream numeric, p_merchant numeric, p_fx numeric)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_upstream < 0 OR p_merchant < 0 OR p_fx < 0 OR p_upstream > 0.1 OR p_merchant > 0.1 OR p_fx > 0.05 THEN RAISE EXCEPTION 'rate out of range'; END IF;
  IF p_merchant < p_upstream THEN RAISE EXCEPTION 'merchant rate below upstream cost'; END IF;
  INSERT INTO merchant_fee_configs (merchant_id, channel_code, upstream_cost_rate, merchant_fee_rate, fx_markup_rate)
  VALUES (p_merchant_id, p_channel, p_upstream, p_merchant, p_fx)
  ON CONFLICT (merchant_id, channel_code) DO UPDATE SET upstream_cost_rate = EXCLUDED.upstream_cost_rate,
    merchant_fee_rate = EXCLUDED.merchant_fee_rate, fx_markup_rate = EXCLUDED.fx_markup_rate;
END $$;

CREATE OR REPLACE FUNCTION public.settle_t1()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  UPDATE payment_orders SET settlement_status = 'SETTLED' WHERE settlement_status = 'PENDING';
  GET DIAGNOSTICS n = ROW_COUNT;
  UPDATE merchant_ledgers SET available_balance = available_balance + pending_balance, pending_balance = 0 WHERE pending_balance <> 0;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.confirm_payouts()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  UPDATE merchant_ledgers l SET frozen_balance = GREATEST(0, l.frozen_balance - w.total)
  FROM (SELECT merchant_id, source_currency, sum(source_amount) total FROM withdrawal_orders WHERE status = 'PROCESSING' GROUP BY 1, 2) w
  WHERE l.merchant_id = w.merchant_id AND l.currency = w.source_currency;
  UPDATE withdrawal_orders SET status = 'SUCCESS' WHERE status = 'PROCESSING';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

REVOKE EXECUTE ON FUNCTION public.approve_merchant(uuid), public.update_fee_config(uuid,text,numeric,numeric,numeric), public.settle_t1(), public.confirm_payouts() FROM public;
GRANT EXECUTE ON FUNCTION public.approve_merchant(uuid), public.update_fee_config(uuid,text,numeric,numeric,numeric), public.settle_t1(), public.confirm_payouts() TO anon, authenticated, service_role;