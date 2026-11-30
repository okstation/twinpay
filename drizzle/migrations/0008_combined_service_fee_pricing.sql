ALTER TABLE public.merchant_fee_configs ADD COLUMN service_fee_rate numeric NOT NULL DEFAULT 0;
ALTER TABLE public.payment_orders ADD COLUMN snap_service_fee_rate numeric NOT NULL DEFAULT 0, ADD COLUMN snap_fixed_fee numeric NOT NULL DEFAULT 0, ADD COLUMN service_fee_amt numeric NOT NULL DEFAULT 0;
UPDATE public.payment_orders SET snap_fixed_fee = greatest(merchant_fee_amt - round(tx_amount * snap_merchant_rate, 4), 0), service_fee_amt = greatest(merchant_fee_amt - round(tx_amount * snap_merchant_rate, 4), 0);
COMMENT ON COLUMN public.payment_orders.service_fee_amt IS 'Additional percentage service fee plus fixed fee at payment time; included in merchant_fee_amt, never added twice.';
CREATE OR REPLACE FUNCTION public.update_fee_config_with_service(p_merchant_id uuid, p_channel text, p_upstream numeric, p_merchant numeric, p_fx numeric, p_service numeric, p_fixed numeric)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_upstream IS NULL OR p_merchant IS NULL OR p_fx IS NULL OR p_service IS NULL OR p_fixed IS NULL OR
     p_upstream::text IN ('NaN','Infinity','-Infinity') OR p_merchant::text IN ('NaN','Infinity','-Infinity') OR p_fx::text IN ('NaN','Infinity','-Infinity') OR p_service::text IN ('NaN','Infinity','-Infinity') OR p_fixed::text IN ('NaN','Infinity','-Infinity') OR
     p_upstream < 0 OR p_merchant < 0 OR p_fx < 0 OR p_service < 0 OR p_fixed < 0 OR p_upstream > 0.1 OR p_merchant > 0.1 OR p_fx > 0.05 OR p_merchant + p_service >= 1 THEN RAISE EXCEPTION 'invalid fee configuration'; END IF;
  IF p_merchant < p_upstream THEN RAISE EXCEPTION 'merchant rate below upstream cost'; END IF;
  IF NOT EXISTS (SELECT 1 FROM merchants WHERE id = p_merchant_id) THEN RAISE EXCEPTION 'merchant not found'; END IF;
  IF p_channel NOT IN ('PayNow QR','Alipay+','Visa / Mastercard') OR p_channel IS NULL THEN RAISE EXCEPTION 'invalid channel'; END IF;
  INSERT INTO merchant_fee_configs (merchant_id, channel_code, upstream_cost_rate, merchant_fee_rate, fx_markup_rate, service_fee_rate, fixed_fee)
  VALUES (p_merchant_id, p_channel, p_upstream, p_merchant, p_fx, p_service, p_fixed)
  ON CONFLICT (merchant_id, channel_code) DO UPDATE SET upstream_cost_rate = EXCLUDED.upstream_cost_rate, merchant_fee_rate = EXCLUDED.merchant_fee_rate, fx_markup_rate = EXCLUDED.fx_markup_rate, service_fee_rate = EXCLUDED.service_fee_rate, fixed_fee = EXCLUDED.fixed_fee;
END $$;
GRANT EXECUTE ON FUNCTION public.update_fee_config_with_service(uuid,text,numeric,numeric,numeric,numeric,numeric) TO anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION public.simulate_payment(p_merchant_code text, p_amount numeric DEFAULT 500, p_channel text DEFAULT 'Alipay+', p_currency text DEFAULT 'SGD')
RETURNS public.payment_orders LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE m_id uuid; cfg public.merchant_fee_configs; o public.payment_orders; up numeric; mf numeric; sf numeric;
BEGIN
  IF p_amount IS NULL OR p_amount::text IN ('NaN','Infinity','-Infinity') OR p_amount <= 0 OR p_amount > 100000 THEN RAISE EXCEPTION 'invalid amount'; END IF;
  SELECT id INTO m_id FROM merchants WHERE merchant_code = p_merchant_code;
  IF m_id IS NULL THEN RAISE EXCEPTION 'merchant not found'; END IF;
  SELECT * INTO cfg FROM merchant_fee_configs WHERE merchant_id = m_id AND channel_code = p_channel;
  IF cfg.id IS NULL THEN RAISE EXCEPTION 'fee config not found'; END IF;
  up := round(p_amount * cfg.upstream_cost_rate, 4);
  sf := round(p_amount * cfg.service_fee_rate + cfg.fixed_fee, 4);
  mf := round(p_amount * cfg.merchant_fee_rate, 4) + sf;
  IF sf < 0 OR mf < up OR mf > p_amount THEN RAISE EXCEPTION 'fees exceed transaction amount or invalid configuration'; END IF;
  INSERT INTO payment_orders (order_no, merchant_id, outlet_name, terminal_type, terminal_id, channel_code, tx_currency, tx_amount, snap_upstream_rate, snap_merchant_rate, snap_service_fee_rate, snap_fixed_fee, service_fee_amt, upstream_fee_amt, merchant_fee_amt, merchant_net_amt, agent_profit_amt, merchant_order_no, upstream_order_no)
  VALUES ('SG' || to_char(now(),'YYYYMMDDHH24MISS') || lpad((floor(random()*1000))::text,3,'0'), m_id, 'Online Store', 'ONLINE', 'shop.merlioncoffee.sg', p_channel, p_currency, p_amount, cfg.upstream_cost_rate, cfg.merchant_fee_rate, cfg.service_fee_rate, cfg.fixed_fee, sf, up, mf, p_amount - mf, mf - up, to_char(now(),'YYMMDDHH24MI') || upper(substr(md5(random()::text),1,12)), to_char(now(),'YYYYMMDD') || lpad((floor(random()*100000000))::text,8,'0')) RETURNING * INTO o;
  INSERT INTO merchant_ledgers (merchant_id, currency, pending_balance) VALUES (m_id, p_currency, o.merchant_net_amt)
  ON CONFLICT (merchant_id, currency) DO UPDATE SET pending_balance = merchant_ledgers.pending_balance + EXCLUDED.pending_balance;
  RETURN o;
END $$;