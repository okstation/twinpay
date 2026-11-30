CREATE TABLE public.merchants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_code TEXT UNIQUE NOT NULL,
  merchant_name TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  business_type TEXT NOT NULL CHECK (business_type IN ('POS','ONLINE','HYBRID')),
  kyc_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (kyc_status IN ('DRAFT','PENDING','UPSTREAM_REVIEW','ACTIVE','REJECTED')),
  upstream_sub_mid TEXT, br_number TEXT, website_or_pos_sn TEXT, settlement_bank JSONB, reject_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE public.merchant_fee_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID REFERENCES public.merchants(id) ON DELETE CASCADE,
  channel_code TEXT NOT NULL,
  upstream_cost_rate NUMERIC(10,6) NOT NULL DEFAULT 0.022,
  merchant_fee_rate NUMERIC(10,6) NOT NULL DEFAULT 0.025,
  fixed_fee NUMERIC(18,4) NOT NULL DEFAULT 0,
  fx_markup_rate NUMERIC(10,6) NOT NULL DEFAULT 0.003,
  UNIQUE(merchant_id, channel_code)
);
CREATE TABLE public.payment_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_no TEXT UNIQUE NOT NULL,
  merchant_id UUID REFERENCES public.merchants(id),
  terminal_type TEXT NOT NULL CHECK (terminal_type IN ('POS','ONLINE')),
  channel_code TEXT NOT NULL,
  tx_currency TEXT NOT NULL DEFAULT 'SGD',
  tx_amount NUMERIC(18,4) NOT NULL,
  snap_upstream_rate NUMERIC(10,6) NOT NULL, snap_merchant_rate NUMERIC(10,6) NOT NULL,
  upstream_fee_amt NUMERIC(18,4) NOT NULL, merchant_fee_amt NUMERIC(18,4) NOT NULL,
  merchant_net_amt NUMERIC(18,4) NOT NULL, agent_profit_amt NUMERIC(18,4) NOT NULL,
  settlement_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (settlement_status IN ('PENDING','SETTLED')),
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX ON public.payment_orders (merchant_id, created_at DESC);
CREATE TABLE public.merchant_ledgers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID REFERENCES public.merchants(id) ON DELETE CASCADE,
  currency TEXT NOT NULL,
  pending_balance NUMERIC(18,4) NOT NULL DEFAULT 0,
  available_balance NUMERIC(18,4) NOT NULL DEFAULT 0,
  frozen_balance NUMERIC(18,4) NOT NULL DEFAULT 0,
  UNIQUE(merchant_id, currency)
);
CREATE TABLE public.withdrawal_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  withdrawal_no TEXT UNIQUE NOT NULL,
  merchant_id UUID REFERENCES public.merchants(id),
  source_currency TEXT NOT NULL, source_amount NUMERIC(18,4) NOT NULL,
  target_currency TEXT NOT NULL, base_fx_rate NUMERIC(12,6) NOT NULL, applied_fx_rate NUMERIC(12,6) NOT NULL,
  fx_profit_amt NUMERIC(18,4) NOT NULL, payout_fee_amt NUMERIC(18,4) NOT NULL DEFAULT 0,
  target_payout_amt NUMERIC(18,4) NOT NULL,
  status TEXT NOT NULL DEFAULT 'PROCESSING' CHECK (status IN ('PROCESSING','SUCCESS','FAILED')),
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX ON public.withdrawal_orders (merchant_id);

GRANT SELECT ON public.merchants, public.merchant_fee_configs, public.payment_orders, public.merchant_ledgers, public.withdrawal_orders TO anon, authenticated;
GRANT ALL ON public.merchants, public.merchant_fee_configs, public.payment_orders, public.merchant_ledgers, public.withdrawal_orders TO service_role;

ALTER TABLE public.merchants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merchant_fee_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merchant_ledgers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.withdrawal_orders ENABLE ROW LEVEL SECURITY;
-- Demo phase: read-only access for the prototype; writes go through the RPC below.
CREATE POLICY "demo read" ON public.merchants FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "demo read" ON public.merchant_fee_configs FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "demo read" ON public.payment_orders FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "demo read" ON public.merchant_ledgers FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "demo read" ON public.withdrawal_orders FOR SELECT TO anon, authenticated USING (true);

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
  INSERT INTO payment_orders (order_no, merchant_id, terminal_type, channel_code, tx_currency, tx_amount,
    snap_upstream_rate, snap_merchant_rate, upstream_fee_amt, merchant_fee_amt, merchant_net_amt, agent_profit_amt)
  VALUES ('TX' || to_char(now(),'YYYYMMDDHH24MISS') || lpad((floor(random()*1000))::text,3,'0'),
    m_id, 'ONLINE', p_channel, p_currency, p_amount, cfg.upstream_cost_rate, cfg.merchant_fee_rate,
    up, mf, p_amount - mf, mf - up)
  RETURNING * INTO o;
  INSERT INTO merchant_ledgers (merchant_id, currency, pending_balance) VALUES (m_id, p_currency, o.merchant_net_amt)
  ON CONFLICT (merchant_id, currency) DO UPDATE SET pending_balance = merchant_ledgers.pending_balance + EXCLUDED.pending_balance;
  RETURN o;
END $$;
REVOKE EXECUTE ON FUNCTION public.simulate_payment(text,numeric,text,text) FROM public;
GRANT EXECUTE ON FUNCTION public.simulate_payment(text,numeric,text,text) TO anon, authenticated, service_role;

INSERT INTO public.merchants (id, merchant_code, merchant_name, contact_phone, business_type, kyc_status, upstream_sub_mid, br_number, website_or_pos_sn, settlement_bank)
VALUES ('11111111-1111-1111-1111-111111111111','M88001','Harbour Cross-Border Trading Ltd','+852 6123 8899','HYBRID','ACTIVE','UP_SUB_SG_90821','74829103-000-05-26-A','POS-SN-99012 / store.harbourtrade.hk',
'{"bank_name": "HSBC Hong Kong", "account_name": "HARBOUR CROSS-BORDER TRADING LTD", "account_no": "808-492011-838", "currency": "HKD / Multi-Currency"}');
INSERT INTO public.merchant_fee_configs (merchant_id, channel_code, upstream_cost_rate, merchant_fee_rate, fx_markup_rate) VALUES
('11111111-1111-1111-1111-111111111111','Alipay+',0.022,0.025,0.003),
('11111111-1111-1111-1111-111111111111','POS Visa/Master',0.019,0.023,0.003);
INSERT INTO public.merchant_ledgers (merchant_id, currency, pending_balance, available_balance, frozen_balance) VALUES
('11111111-1111-1111-1111-111111111111','SGD',487.5,3412.5,0),
('11111111-1111-1111-1111-111111111111','HKD',0,12500,0);
INSERT INTO public.payment_orders (order_no, merchant_id, terminal_type, channel_code, tx_currency, tx_amount, snap_upstream_rate, snap_merchant_rate, upstream_fee_amt, merchant_fee_amt, merchant_net_amt, agent_profit_amt, settlement_status) VALUES
('TX20261130001','11111111-1111-1111-1111-111111111111','ONLINE','Alipay+','SGD',500,0.022,0.025,11,12.5,487.5,1.5,'PENDING'),
('TX20261129088','11111111-1111-1111-1111-111111111111','POS','POS Visa/Master','SGD',1000,0.019,0.023,19,23,977,4,'SETTLED'),
('TX20261128042','11111111-1111-1111-1111-111111111111','ONLINE','Alipay+','SGD',2500,0.022,0.025,55,62.5,2437.5,7.5,'SETTLED');