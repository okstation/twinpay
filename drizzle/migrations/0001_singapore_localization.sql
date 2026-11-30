ALTER TABLE public.merchants ADD COLUMN uen_number TEXT, ADD COLUMN outlets_and_terminals JSONB;
COMMENT ON COLUMN public.merchants.br_number IS 'DEPRECATED: replaced by uen_number';
COMMENT ON COLUMN public.merchants.website_or_pos_sn IS 'DEPRECATED: replaced by outlets_and_terminals';
ALTER TABLE public.payment_orders ADD COLUMN outlet_name TEXT DEFAULT 'Orchard Flagship Store', ADD COLUMN terminal_id TEXT;
ALTER TABLE public.withdrawal_orders ALTER COLUMN source_currency SET DEFAULT 'SGD';

DELETE FROM public.payment_orders WHERE merchant_id = '11111111-1111-1111-1111-111111111111';
DELETE FROM public.merchant_fee_configs WHERE merchant_id = '11111111-1111-1111-1111-111111111111';
DELETE FROM public.merchant_ledgers WHERE merchant_id = '11111111-1111-1111-1111-111111111111';
UPDATE public.merchants SET merchant_code='SG88001', merchant_name='Merlion Specialty Coffee & Roasters Pte. Ltd.', uen_number='202318920W',
  contact_phone='+65 9128 7766', business_type='HYBRID', kyc_status='ACTIVE', upstream_sub_mid='SG_UP_SUB_772910', br_number=NULL, website_or_pos_sn=NULL,
  outlets_and_terminals='[{"outlet": "Orchard Road Flagship", "pos_sn": "POS-SG-001"}, {"outlet": "Marina Bay Kiosk", "pos_sn": "POS-SG-002"}, {"outlet": "Online Store", "domain": "shop.merlioncoffee.sg"}]',
  settlement_bank='{"bank_name": "DBS Bank Singapore", "account_name": "MERLION SPECIALTY COFFEE PTE LTD", "account_no": "003-948271-5", "swift": "DBSSSGSG", "payout_method": "FAST / Cross-Border TT"}'
WHERE id='11111111-1111-1111-1111-111111111111';
INSERT INTO public.merchant_fee_configs (merchant_id, channel_code, upstream_cost_rate, merchant_fee_rate, fx_markup_rate) VALUES
('11111111-1111-1111-1111-111111111111','Alipay+',0.022,0.025,0.003),
('11111111-1111-1111-1111-111111111111','PayNow QR',0.006,0.009,0.003),
('11111111-1111-1111-1111-111111111111','Visa / Mastercard',0.024,0.028,0.003);
INSERT INTO public.merchant_ledgers (merchant_id, currency, pending_balance, available_balance, frozen_balance) VALUES
('11111111-1111-1111-1111-111111111111','SGD',487.5,4280,0),
('11111111-1111-1111-1111-111111111111','USD',0,1500,0);
INSERT INTO public.payment_orders (order_no, merchant_id, outlet_name, terminal_type, terminal_id, channel_code, tx_currency, tx_amount, snap_upstream_rate, snap_merchant_rate, upstream_fee_amt, merchant_fee_amt, merchant_net_amt, agent_profit_amt, settlement_status, created_at) VALUES
('SG20261130001','11111111-1111-1111-1111-111111111111','Online Store','ONLINE','shop.merlioncoffee.sg','Alipay+','SGD',500,0.022,0.025,11,12.5,487.5,1.5,'PENDING', now() - interval '1 hour'),
('SG20261129045','11111111-1111-1111-1111-111111111111','Orchard Road Flagship','POS','POS-SG-001','PayNow QR','SGD',1200,0.006,0.009,7.2,10.8,1189.2,3.6,'SETTLED', now() - interval '1 day'),
('SG20261129012','11111111-1111-1111-1111-111111111111','Marina Bay Kiosk','POS','POS-SG-002','Visa / Mastercard','SGD',850,0.024,0.028,20.4,23.8,826.2,3.4,'SETTLED', now() - interval '1 day 2 hours');

CREATE OR REPLACE FUNCTION public.simulate_payment(p_merchant_code text, p_amount numeric DEFAULT 500, p_channel text DEFAULT 'Alipay+', p_currency text DEFAULT 'SGD')
RETURNS public.payment_orders
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
    snap_upstream_rate, snap_merchant_rate, upstream_fee_amt, merchant_fee_amt, merchant_net_amt, agent_profit_amt)
  VALUES ('SG' || to_char(now(),'YYYYMMDDHH24MISS') || lpad((floor(random()*1000))::text,3,'0'),
    m_id, 'Online Store', 'ONLINE', 'shop.merlioncoffee.sg', p_channel, p_currency, p_amount,
    cfg.upstream_cost_rate, cfg.merchant_fee_rate, up, mf, p_amount - mf, mf - up)
  RETURNING * INTO o;
  INSERT INTO merchant_ledgers (merchant_id, currency, pending_balance) VALUES (m_id, p_currency, o.merchant_net_amt)
  ON CONFLICT (merchant_id, currency) DO UPDATE SET pending_balance = merchant_ledgers.pending_balance + EXCLUDED.pending_balance;
  RETURN o;
END $$;