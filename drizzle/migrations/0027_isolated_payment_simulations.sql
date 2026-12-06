CREATE TABLE public.payment_simulations (
 id uuid PRIMARY KEY,
 access_hash text NOT NULL,
 payload jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.payment_simulations TO service_role;
ALTER TABLE public.payment_simulations ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.payment_simulations IS 'Isolated synthetic merchant datasets. Capability-checked server reads only; never part of production ledgers.';
CREATE OR REPLACE FUNCTION public.create_payment_simulation(p_id uuid, p_access_hash text, p_draft jsonb, p_rows jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE base public.merchants; cfg public.merchant_fee_configs; m_id uuid := gen_random_uuid(); row jsonb; merchant jsonb; orders jsonb := '[]'::jsonb; fees jsonb := '[]'::jsonb; ledgers jsonb; result jsonb; existing public.payment_simulations; amount numeric; up numeric; sf numeric; mf numeric; total numeric := 0; stamp timestamptz; curr text; c text; bank jsonb;
BEGIN
 IF length(p_access_hash) <> 64 OR p_access_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid access'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_id::text, 0));
 SELECT * INTO existing FROM payment_simulations WHERE id=p_id;
 IF FOUND THEN
   IF existing.access_hash <> p_access_hash THEN RAISE EXCEPTION 'Unavailable'; END IF;
   RETURN existing.payload;
 END IF;
 IF jsonb_typeof(p_rows) <> 'array' OR jsonb_array_length(p_rows) NOT BETWEEN 1 AND 200 OR jsonb_array_length(p_rows) <> (p_draft->>'count')::integer THEN RAISE EXCEPTION 'Invalid count'; END IF;
 curr := p_draft->>'currency';
 IF curr NOT IN ('SGD','USD','CNY','HKD') THEN RAISE EXCEPTION 'Invalid currency'; END IF;
 SELECT * INTO base FROM merchants WHERE merchant_code='SG88001' AND application_owner_id IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'Demo pricing unavailable'; END IF;
 bank := jsonb_build_object('id', gen_random_uuid(), 'bank_name', p_draft->>'bankName', 'account_name', p_draft->>'accountName', 'account_no', p_draft->>'accountNo', 'swift', p_draft->>'swift');
 merchant := to_jsonb(base) || jsonb_build_object('id',m_id,'merchant_code',p_draft->>'merchantCode','merchant_name',p_draft->>'merchantName','uen_number',p_draft->>'uen','contact_phone',p_draft->>'phone','contact_name',p_draft->>'contactName','contact_email',p_draft->>'email','settlement_bank',bank || jsonb_build_object('accounts',jsonb_build_array(bank)),'application_owner_id',null,'application_documents','[]'::jsonb,'kyc_status','ACTIVE','upstream_sub_mid',null,'business_type','ONLINE','created_at',now(),'outlets_and_terminals','[]'::jsonb,'website_or_pos_sn',null,'registered_address',null,'business_website',null,'reject_reason',null,'br_number',p_draft->>'uen');
 FOR cfg IN SELECT * FROM merchant_fee_configs WHERE merchant_id=base.id LOOP
   fees := fees || jsonb_build_array(to_jsonb(cfg) || jsonb_build_object('id',gen_random_uuid(),'merchant_id',m_id));
 END LOOP;
 FOR row IN SELECT value FROM jsonb_array_elements(p_rows) LOOP
   amount := (row->>'amount')::numeric; stamp := (row->>'createdAt')::timestamptz; c := row->>'channel';
   IF amount IS NULL OR amount::text IN ('NaN','Infinity','-Infinity') OR amount NOT BETWEEN 0.01 AND 100000 OR round(amount,2) <> amount THEN RAISE EXCEPTION 'Invalid amount'; END IF;
   IF stamp IS NULL OR stamp > now() OR stamp < ((p_draft->>'from') || 'T00:00:00+08:00')::timestamptz OR stamp > ((p_draft->>'to') || 'T23:59:59+08:00')::timestamptz THEN RAISE EXCEPTION 'Invalid date'; END IF;
   IF row->>'currency' <> curr OR NOT (p_draft->'channels' ? c) THEN RAISE EXCEPTION 'Invalid channel or currency'; END IF;
   SELECT * INTO cfg FROM merchant_fee_configs WHERE merchant_id=base.id AND channel_code=c;
   IF NOT FOUND THEN RAISE EXCEPTION 'Channel pricing unavailable'; END IF;
   up := round(amount * cfg.upstream_cost_rate,4); sf := round(amount * cfg.service_fee_rate + cfg.fixed_fee,4); mf := round(amount * cfg.merchant_fee_rate,4) + sf;
   IF sf < 0 OR mf < up OR mf > amount THEN RAISE EXCEPTION 'Fees exceed payment'; END IF;
   total := total + amount - mf;
   orders := orders || jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'merchant_id',m_id,'order_no','SIM_' || replace(gen_random_uuid()::text,'-',''),'merchant_order_no','SIM_M_' || replace(gen_random_uuid()::text,'-',''),'upstream_order_no',null,'outlet_name','模拟线上门店','terminal_type','ONLINE','terminal_id','SIM-ONLINE','channel_code',c,'tx_currency',curr,'tx_amount',amount,'snap_upstream_rate',cfg.upstream_cost_rate,'snap_merchant_rate',cfg.merchant_fee_rate,'snap_service_fee_rate',cfg.service_fee_rate,'snap_fixed_fee',cfg.fixed_fee,'service_fee_amt',sf,'upstream_fee_amt',up,'merchant_fee_amt',mf,'merchant_net_amt',amount-mf,'agent_profit_amt',mf-up,'settlement_status','PENDING','created_at',stamp,'remark','独立模拟收款'));
 END LOOP;
 ledgers := jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'merchant_id',m_id,'currency',curr,'pending_balance',total,'available_balance',0,'frozen_balance',0));
 IF curr <> 'SGD' THEN ledgers := ledgers || jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'merchant_id',m_id,'currency','SGD','pending_balance',0,'available_balance',0,'frozen_balance',0)); END IF;
 IF curr <> 'USD' THEN ledgers := ledgers || jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'merchant_id',m_id,'currency','USD','pending_balance',0,'available_balance',0,'frozen_balance',0)); END IF;
 SELECT jsonb_agg(value ORDER BY (value->>'created_at')::timestamptz DESC) INTO orders FROM jsonb_array_elements(orders);
 result := jsonb_build_object('merchant',merchant,'orders',orders,'fees',fees,'ledgers',ledgers,'withdrawals','[]'::jsonb);
 INSERT INTO payment_simulations(id,access_hash,payload) VALUES(p_id,p_access_hash,result);
 RETURN result;
END $$;
REVOKE EXECUTE ON FUNCTION public.create_payment_simulation(uuid,text,jsonb,jsonb) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_payment_simulation(uuid,text,jsonb,jsonb) TO service_role;