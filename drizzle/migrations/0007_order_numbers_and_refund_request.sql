ALTER TABLE public.payment_orders ADD COLUMN merchant_order_no text, ADD COLUMN upstream_order_no text, ADD COLUMN remark text;
UPDATE public.payment_orders SET
  merchant_order_no = to_char(created_at, 'YYMMDDHH24MI') || upper(substr(md5(id::text), 1, 12)),
  upstream_order_no = to_char(created_at, 'YYYYMMDD') || lpad((abs(hashtext(id::text)) % 100000000)::text, 8, '0');
CREATE INDEX ON public.refund_orders (merchant_id, created_at DESC);
CREATE INDEX ON public.refund_orders (payment_order_id);

CREATE OR REPLACE FUNCTION public.simulate_payment(p_merchant_code text, p_amount numeric DEFAULT 500, p_channel text DEFAULT 'Alipay+'::text, p_currency text DEFAULT 'SGD'::text)
 RETURNS payment_orders LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE m_id uuid; cfg public.merchant_fee_configs; o public.payment_orders; up numeric; mf numeric;
BEGIN
  IF p_amount <= 0 OR p_amount > 100000 THEN RAISE EXCEPTION 'invalid amount'; END IF;
  SELECT id INTO m_id FROM merchants WHERE merchant_code = p_merchant_code;
  IF m_id IS NULL THEN RAISE EXCEPTION 'merchant not found'; END IF;
  SELECT * INTO cfg FROM merchant_fee_configs WHERE merchant_id = m_id AND channel_code = p_channel;
  IF cfg.id IS NULL THEN RAISE EXCEPTION 'fee config not found'; END IF;
  up := round(p_amount * cfg.upstream_cost_rate, 4);
  mf := round(p_amount * cfg.merchant_fee_rate + cfg.fixed_fee, 4);
  INSERT INTO payment_orders (order_no, merchant_id, outlet_name, terminal_type, terminal_id, channel_code, tx_currency, tx_amount,
    snap_upstream_rate, snap_merchant_rate, upstream_fee_amt, merchant_fee_amt, merchant_net_amt, agent_profit_amt, merchant_order_no, upstream_order_no)
  VALUES ('SG' || to_char(now(),'YYYYMMDDHH24MISS') || lpad((floor(random()*1000))::text,3,'0'),
    m_id, 'Online Store', 'ONLINE', 'shop.merlioncoffee.sg', p_channel, p_currency, p_amount,
    cfg.upstream_cost_rate, cfg.merchant_fee_rate, up, mf, p_amount - mf, mf - up,
    to_char(now(),'YYMMDDHH24MI') || upper(substr(md5(random()::text), 1, 12)),
    to_char(now(),'YYYYMMDD') || lpad((floor(random()*100000000))::text, 8, '0'))
  RETURNING * INTO o;
  INSERT INTO merchant_ledgers (merchant_id, currency, pending_balance) VALUES (m_id, p_currency, o.merchant_net_amt)
  ON CONFLICT (merchant_id, currency) DO UPDATE SET pending_balance = merchant_ledgers.pending_balance + EXCLUDED.pending_balance;
  RETURN o;
END $function$;

CREATE OR REPLACE FUNCTION public.create_refund(p_merchant_code text, p_order_no text, p_amount numeric, p_reason text)
 RETURNS refund_orders LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE o public.payment_orders; used numeric; r public.refund_orders;
BEGIN
  IF length(trim(coalesce(p_reason,''))) < 2 OR length(p_reason) > 200 THEN RAISE EXCEPTION 'invalid reason'; END IF;
  SELECT p.* INTO o FROM payment_orders p JOIN merchants m ON m.id = p.merchant_id
    WHERE m.merchant_code = p_merchant_code AND p.order_no = p_order_no FOR UPDATE OF p;
  IF o.id IS NULL THEN RAISE EXCEPTION 'order not found'; END IF;
  SELECT coalesce(sum(refund_amount), 0) INTO used FROM refund_orders WHERE payment_order_id = o.id AND status <> 'FAILED';
  IF p_amount IS NULL OR p_amount <= 0 OR round(p_amount, 2) <> p_amount OR p_amount > o.tx_amount - used THEN RAISE EXCEPTION 'invalid refund amount'; END IF;
  INSERT INTO refund_orders (refund_no, merchant_id, payment_order_id, original_order_no, currency, original_amount, refund_amount, fee_refund_amt, net_deduct_amt, reason, status)
  VALUES ('RF' || to_char(now(),'YYYYMMDDHH24MISS') || lpad((floor(random()*1000))::text,3,'0'), o.merchant_id, o.id, o.order_no, o.tx_currency,
    o.tx_amount, p_amount, round(o.merchant_fee_amt * p_amount / o.tx_amount, 2),
    p_amount - round(o.merchant_fee_amt * p_amount / o.tx_amount, 2), trim(p_reason), 'PROCESSING')
  RETURNING * INTO r;
  RETURN r;
END $function$;