CREATE TABLE public.simulation_market_presets (country_code text PRIMARY KEY, region_code text NOT NULL, currency text NOT NULL, wallets text[] NOT NULL DEFAULT '{}', online_banks text[] NOT NULL DEFAULT '{}', pos_banks text[] NOT NULL DEFAULT '{}', local_cards text[] NOT NULL DEFAULT '{}');
GRANT ALL ON public.simulation_market_presets TO service_role;
ALTER TABLE public.simulation_market_presets ENABLE ROW LEVEL SECURITY;
INSERT INTO public.simulation_market_presets VALUES
('SG','SEA','SGD',ARRAY['GrabPay'],ARRAY['PayNow QR'],ARRAY['PayNow QR'],ARRAY['NETS']),
('MY','SEA','MYR',ARRAY['Touch ''n Go','GrabPay','Boost'],ARRAY['DuitNow QR','FPX'],ARRAY['DuitNow QR'],'{}'),
('PH','SEA','PHP',ARRAY['GCash','Maya'],ARRAY['QR Ph'],ARRAY['QR Ph'],'{}'),
('ID','SEA','IDR',ARRAY['GoPay','OVO','DANA','ShopeePay'],ARRAY['QRIS'],ARRAY['QRIS'],'{}'),
('TH','SEA','THB',ARRAY['TrueMoney'],ARRAY['PromptPay'],ARRAY['PromptPay'],'{}'),
('VN','SEA','VND',ARRAY['MoMo','ZaloPay'],ARRAY['VietQR'],ARRAY['VietQR'],'{}'),
('US','NA','USD',ARRAY['PayPal','Venmo','Cash App Pay'],ARRAY['ACH Direct Debit'],'{}',ARRAY['Discover']),
('CA','NA','CAD',ARRAY['PayPal'],ARRAY['Interac e-Transfer'],'{}',ARRAY['Interac']),
('MX','NA','MXN',ARRAY['Mercado Pago'],ARRAY['SPEI','OXXO Pay'],'{}','{}'),
('DE','EU','EUR',ARRAY['PayPal'],ARRAY['SEPA Direct Debit','Pay by Bank'],'{}',ARRAY['girocard']),
('FR','EU','EUR',ARRAY['PayPal'],ARRAY['SEPA Direct Debit'],'{}',ARRAY['Cartes Bancaires']),
('NL','EU','EUR',ARRAY['PayPal'],ARRAY['iDEAL','SEPA Direct Debit'],'{}','{}'),
('IT','EU','EUR',ARRAY['PayPal','Satispay'],ARRAY['SEPA Direct Debit'],'{}','{}'),
('ES','EU','EUR',ARRAY['PayPal','Bizum'],ARRAY['SEPA Direct Debit'],'{}','{}'),
('GB','EU','GBP',ARRAY['PayPal'],ARRAY['Pay by Bank'],'{}','{}'),
('CH','EU','CHF',ARRAY['TWINT'],ARRAY['Pay by Bank'],'{}','{}'),
('PL','EU','PLN',ARRAY['BLIK'],ARRAY['Przelewy24'],'{}','{}'),
('SE','EU','SEK',ARRAY['Swish'],ARRAY['Pay by Bank'],'{}','{}'),
('NO','EU','NOK',ARRAY['Vipps'],ARRAY['Pay by Bank'],'{}','{}'),
('DK','EU','DKK',ARRAY['MobilePay'],ARRAY['Pay by Bank'],'{}','{}'),
('AU','OC','AUD',ARRAY['PayPal'],ARRAY['PayID','BPAY'],'{}',ARRAY['eftpos']),
('NZ','OC','NZD',ARRAY['PayPal'],ARRAY['Account2Account'],'{}',ARRAY['EFTPOS NZ']),
('AE','ME','AED','{}',ARRAY['Aani'],ARRAY['Aani'],ARRAY['Jaywan']),
('SA','ME','SAR',ARRAY['stc pay'],'{}','{}',ARRAY['Mada']),
('QA','ME','QAR','{}','{}','{}',ARRAY['NAPS']),
('BH','ME','BHD',ARRAY['BenefitPay'],ARRAY['Fawri+'],ARRAY['Fawri+'],ARRAY['BENEFIT']),
('KW','ME','KWD','{}',ARRAY['KNET'],'{}',ARRAY['KNET']),
('OM','ME','OMR','{}','{}','{}',ARRAY['OmanNet']),
('BR','SA','BRL',ARRAY['Mercado Pago','PicPay'],ARRAY['Pix','Boleto'],ARRAY['Pix'],ARRAY['Elo','Hipercard']),
('AR','SA','ARS',ARRAY['Mercado Pago','MODO'],ARRAY['Transferencias 3.0'],ARRAY['Transferencias 3.0'],'{}'),
('CL','SA','CLP',ARRAY['Mercado Pago'],ARRAY['Webpay Plus'],'{}','{}'),
('CO','SA','COP',ARRAY['Nequi','Daviplata'],ARRAY['PSE','Bre-B'],ARRAY['Bre-B'],'{}'),
('PE','SA','PEN',ARRAY['Yape','Plin'],'{}','{}','{}'),
('UY','SA','UYU',ARRAY['Mercado Pago'],ARRAY['Bank Transfer'],'{}','{}');
CREATE OR REPLACE FUNCTION public.simulation_global_quote(p_country text,p_channel text,p_currency text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.simulation_market_presets; n text; m text; g text; rate numeric; fx numeric;
BEGIN
 SELECT * INTO c FROM simulation_market_presets WHERE country_code=p_country;
 IF NOT FOUND THEN RAISE EXCEPTION 'Invalid country'; END IF;
 n:=split_part(p_channel,' · ',1); m:=split_part(p_channel,' · ',2);
 IF m NOT IN ('ONLINE','POS') OR p_channel<>n||' · '||m THEN RAISE EXCEPTION 'Invalid mode'; END IF;
 IF n IN ('Visa','Mastercard','JCB','American Express') THEN g:='国际卡';
 ELSIF n IN ('Apple Pay','Google Pay') THEN g:='手机钱包';
 ELSIF n IN ('Alipay','Alipay+','WeChat Pay','云闪付') THEN g:='跨境钱包';
 ELSIF n=ANY(c.wallets) THEN g:='本地钱包';
 ELSIF (m='ONLINE' AND n=ANY(c.online_banks)) OR (m='POS' AND n=ANY(c.pos_banks)) THEN g:='本地转账';
 ELSIF n=ANY(c.local_cards) AND (m='POS' OR n NOT IN ('NETS','Interac','girocard','eftpos','EFTPOS NZ','NAPS','OmanNet')) THEN g:='本地卡';
 ELSE RAISE EXCEPTION 'Unsupported channel'; END IF;
 IF g IN ('本地钱包','本地转账','本地卡') AND p_currency<>c.currency THEN RAISE EXCEPTION 'Local channel requires local currency'; END IF;
 SELECT v.rate INTO fx FROM (VALUES ('SGD',1::numeric),('USD',0.74),('CNY',5.38),('HKD',5.75),('MYR',3.3),('PHP',43),('IDR',12000),('THB',25),('VND',19000),('CAD',1),('MXN',15),('EUR',0.7),('GBP',0.58),('CHF',0.65),('PLN',3),('SEK',8),('NOK',8),('DKK',5.2),('AUD',1.1),('NZD',1.2),('AED',2.72),('SAR',2.78),('QAR',2.7),('BHD',0.28),('KWD',0.23),('OMR',0.285),('BRL',4),('ARS',800),('CLP',700),('COP',3000),('PEN',2.8),('UYU',30)) v(currency,rate) WHERE v.currency=p_currency;
 IF fx IS NULL THEN RAISE EXCEPTION 'Invalid currency'; END IF;
 rate:=CASE WHEN g='本地转账' THEN 0.004 WHEN g='本地卡' THEN 0.008 WHEN g IN ('国际卡','手机钱包') THEN CASE WHEN m='POS' THEN 0.018 ELSE 0.024 END + CASE WHEN n='American Express' THEN 0.006 ELSE 0 END ELSE 0.015 END;
 RETURN jsonb_build_object('upstream',rate,'merchant',rate+0.004,'service',0.003,'fixed',fx,'fx',0.002,'name',n,'mode',m,'group',g,'region',c.region_code,'version','global-v1','reference_fx',fx);
END $$;
REVOKE ALL ON FUNCTION public.simulation_global_quote(text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.simulation_global_quote(text,text,text) TO service_role;
CREATE OR REPLACE FUNCTION public.create_payment_simulation_v3(p_id uuid,p_access_hash text,p_draft jsonb,p_rows jsonb,p_target_id uuid DEFAULT NULL,p_target_hash text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE existing public.payment_simulations; target jsonb; base public.merchants; result jsonb; merchant jsonb; bank jsonb; orders jsonb:='[]'; refunds jsonb:='[]'; fees jsonb:='[]'; ledgers jsonb; r jsonb; q jsonb; o jsonb; stamp timestamptz; mid text; curr text:=p_draft->>'currency'; country text:=p_draft->>'country'; channel text; expected integer; amount numeric; up numeric; sf numeric; mf numeric; ra numeric; fr numeric; total numeric:=0; rc integer:=coalesce((p_draft->>'refundCount')::integer,0); pct numeric:=coalesce((p_draft->>'refundPercent')::numeric,100); refunded integer:=0; decimals integer;
BEGIN
 IF p_access_hash IS NULL OR p_access_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid access'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_id::text,0));
 SELECT * INTO existing FROM payment_simulations WHERE id=p_id;
 IF FOUND THEN IF existing.access_hash<>p_access_hash THEN RAISE EXCEPTION 'Unavailable'; END IF; RETURN existing.payload; END IF;
 IF jsonb_typeof(p_rows) IS DISTINCT FROM 'array' OR jsonb_array_length(p_rows) NOT BETWEEN 1 AND 200 OR jsonb_array_length(p_rows) IS DISTINCT FROM (p_draft->>'count')::integer THEN RAISE EXCEPTION 'Invalid count'; END IF;
 IF rc<0 OR rc>jsonb_array_length(p_rows) OR pct IS NULL OR pct<1 OR pct>100 OR pct::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Invalid refunds'; END IF;
 IF p_draft->>'paymentMode' IS NULL OR p_draft->>'paymentMode' NOT IN ('ALL','ONLINE','POS') OR jsonb_typeof(p_draft->'channelCounts') IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid channel counts'; END IF;
 FOR channel, expected IN SELECT key,value::text::integer FROM jsonb_each(p_draft->'channelCounts') LOOP
   IF expected<0 OR expected>200 OR expected<>(SELECT count(*) FROM jsonb_array_elements(p_rows) r WHERE r->>'channel'=channel) THEN RAISE EXCEPTION 'Invalid channel counts'; END IF;
   PERFORM public.simulation_global_quote(country,channel,curr);
 END LOOP;
 IF p_target_id IS NOT NULL THEN
  IF p_target_id=p_id OR p_target_hash IS NULL OR p_target_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid target'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_target_id::text,0));
  SELECT payload INTO target FROM payment_simulations WHERE id=p_target_id AND access_hash=p_target_hash FOR UPDATE;
  IF target IS NULL THEN RAISE EXCEPTION 'Unavailable'; END IF;
  IF jsonb_array_length(target->'orders')+jsonb_array_length(p_rows)>2000 THEN RAISE EXCEPTION 'Merchant order limit reached'; END IF;
 END IF;
 SELECT * INTO base FROM merchants WHERE merchant_code='SG88001' AND application_owner_id IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'Demo unavailable'; END IF;
 mid:=coalesce(target->'merchant'->>'id',gen_random_uuid()::text);
 bank:=jsonb_build_object('id',gen_random_uuid(),'bank_name',p_draft->>'bankName','account_name',p_draft->>'accountName','account_no',p_draft->>'accountNo','swift',p_draft->>'swift','currency',curr);
 merchant:=coalesce(target->'merchant',to_jsonb(base)||jsonb_build_object('id',mid,'merchant_code',p_draft->>'merchantCode','merchant_name',p_draft->>'merchantName','uen_number',p_draft->>'uen','br_number',p_draft->>'uen','contact_name',p_draft->>'contactName','contact_phone',p_draft->>'phone','contact_email',p_draft->>'email','settlement_bank',bank||jsonb_build_object('accounts',jsonb_build_array(bank)),'application_owner_id',null,'application_documents','[]'::jsonb,'kyc_status','ACTIVE','upstream_sub_mid',null,'business_type',CASE WHEN p_draft->>'paymentMode'='ALL' THEN 'HYBRID' ELSE p_draft->>'paymentMode' END,'registration_region',country,'created_at',now(),'outlets_and_terminals','[]'::jsonb,'website_or_pos_sn',null,'registered_address',null,'business_website',null,'reject_reason',null));
 decimals:=CASE WHEN curr IN ('IDR','VND','CLP') THEN 0 WHEN curr IN ('BHD','KWD','OMR') THEN 3 ELSE 2 END;
 FOR r IN SELECT value FROM jsonb_array_elements(p_rows) LOOP
  channel:=r->>'channel'; q:=public.simulation_global_quote(country,channel,curr);
  IF r->>'country' IS DISTINCT FROM country OR r->>'currency' IS DISTINCT FROM curr OR r->>'mode' IS DISTINCT FROM q->>'mode' OR (p_draft->>'paymentMode'<>'ALL' AND r->>'mode'<>p_draft->>'paymentMode') OR NOT (p_draft->'channelCounts' ? channel) OR NOT (p_draft->'channels' ? channel) THEN RAISE EXCEPTION 'Invalid channel'; END IF;
  amount:=(r->>'amount')::numeric; stamp:=(r->>'createdAt')::timestamptz;
  IF amount IS NULL OR amount::text IN ('NaN','Infinity','-Infinity') OR amount NOT BETWEEN 0.01 AND 100000 OR round(amount,decimals)<>amount THEN RAISE EXCEPTION 'Invalid amount'; END IF;
  IF stamp IS NULL OR stamp>now() OR stamp<((p_draft->>'from')||'T00:00:00+08:00')::timestamptz OR stamp>((p_draft->>'to')||'T23:59:59+08:00')::timestamptz THEN RAISE EXCEPTION 'Invalid date'; END IF;
  up:=round(amount*(q->>'upstream')::numeric,4); sf:=round(amount*(q->>'service')::numeric+(q->>'fixed')::numeric,4); mf:=round(amount*(q->>'merchant')::numeric,4)+sf;
  IF mf>amount OR mf<up THEN RAISE EXCEPTION 'Fees exceed payment'; END IF;
  o:=jsonb_build_object('id',gen_random_uuid(),'merchant_id',mid,'country_code',country,'region_code',q->>'region','channel_code',channel,'payment_method',q->>'name','terminal_type',q->>'mode','terminal_id',CASE WHEN q->>'mode'='POS' THEN 'POS-'||country||'-01' ELSE 'ONLINE-WEB-01' END,'outlet_name',CASE WHEN q->>'mode'='POS' THEN '主要营业点' ELSE '线上直营店' END,'tx_currency',curr,'tx_amount',amount,'snap_upstream_rate',(q->>'upstream')::numeric,'snap_merchant_rate',(q->>'merchant')::numeric,'snap_service_fee_rate',(q->>'service')::numeric,'snap_fixed_fee',(q->>'fixed')::numeric,'service_fee_amt',sf,'upstream_fee_amt',up,'merchant_fee_amt',mf,'merchant_net_amt',amount-mf,'agent_profit_amt',mf-up,'settlement_status','PENDING','created_at',stamp,'upstream_order_no',null,'remark',CASE WHEN q->>'mode'='POS' THEN '门店收单' ELSE '在线收单' END,'pricing_version','global-v1','fixed_fee_currency',curr,'reference_fx_per_sgd',(q->>'reference_fx')::numeric,'underlying_card',CASE WHEN q->>'group'='手机钱包' THEN 'Visa' ELSE NULL END);
  o:=o||jsonb_build_object('order_no','TP'||to_char(stamp AT TIME ZONE 'Asia/Singapore','YYYYMMDDHH24MISS')||upper(substr(replace(o->>'id','-',''),1,10)),'merchant_order_no','ORD'||upper(replace(o->>'id','-','')));
  total:=total+amount-mf;
  ra:=coalesce((r->>'refundAmount')::numeric,0);
  IF ra>0 THEN
   IF ra<>greatest(power(10,-decimals),round(amount*pct/100,decimals)) OR ra>amount THEN RAISE EXCEPTION 'Invalid refund amount'; END IF;
   refunded:=refunded+1; fr:=round(mf*ra/amount,4); total:=total-ra+fr;
   refunds:=refunds||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'merchant_id',mid,'payment_order_id',o->>'id','original_order_no',o->>'order_no','refund_no','RF'||upper(replace(o->>'id','-','')),'currency',curr,'original_amount',amount,'refund_amount',ra,'fee_refund_amt',fr,'net_deduct_amt',ra-fr,'reason',coalesce(nullif(p_draft->>'refundReason',''),'订单取消'),'status','SUCCESS','created_at',least(stamp+interval '1 minute',now()),'completed_at',least(stamp+interval '2 minutes',now()),'country_code',country,'terminal_type',q->>'mode','channel_code',channel));
  END IF;
  orders:=orders||jsonb_build_array(o);
 END LOOP;
 IF refunded<>rc THEN RAISE EXCEPTION 'Invalid refund count'; END IF;
 FOR channel IN SELECT DISTINCT value->>'channel' FROM jsonb_array_elements(p_rows) LOOP
  q:=public.simulation_global_quote(country,channel,curr);
  fees:=fees||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'merchant_id',mid,'channel_code',channel,'upstream_cost_rate',(q->>'upstream')::numeric,'merchant_fee_rate',(q->>'merchant')::numeric,'service_fee_rate',0.003,'fixed_fee',(q->>'fixed')::numeric,'fx_markup_rate',0.002,'settlement_days',2,'country_code',country,'currency',curr,'pricing_version','global-v1'));
 END LOOP;
 ledgers:=jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'merchant_id',mid,'currency',curr,'pending_balance',total,'available_balance',0,'frozen_balance',0));
 IF curr<>'SGD' THEN ledgers:=ledgers||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'merchant_id',mid,'currency','SGD','pending_balance',0,'available_balance',0,'frozen_balance',0)); END IF;
 IF curr<>'USD' THEN ledgers:=ledgers||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'merchant_id',mid,'currency','USD','pending_balance',0,'available_balance',0,'frozen_balance',0)); END IF;
 IF target IS NOT NULL THEN
  orders:=coalesce(target->'orders','[]')||orders; refunds:=coalesce(target->'refunds','[]')||refunds; fees:=coalesce(target->'fees','[]')||fees;
  SELECT jsonb_agg(jsonb_build_object('id',gen_random_uuid(),'merchant_id',mid,'currency',currency,'pending_balance',pending,'available_balance',available,'frozen_balance',frozen)) INTO ledgers FROM (SELECT value->>'currency' currency,sum((value->>'pending_balance')::numeric) pending,sum((value->>'available_balance')::numeric) available,sum((value->>'frozen_balance')::numeric) frozen FROM jsonb_array_elements(coalesce(target->'ledgers','[]')||ledgers) GROUP BY value->>'currency') sums;
 END IF;
 SELECT jsonb_agg(value ORDER BY (value->>'created_at')::timestamptz DESC) INTO orders FROM jsonb_array_elements(orders);
 SELECT coalesce(jsonb_agg(value ORDER BY (value->>'created_at')::timestamptz DESC),'[]'::jsonb) INTO refunds FROM jsonb_array_elements(refunds);
 result:=jsonb_build_object('merchant',merchant,'orders',orders,'refunds',refunds,'fees',fees,'ledgers',ledgers,'withdrawals',coalesce(target->'withdrawals','[]'::jsonb),'schemaVersion',3);
 INSERT INTO payment_simulations(id,access_hash,payload) VALUES(p_id,p_access_hash,result);
 IF target IS NOT NULL THEN UPDATE payment_simulations SET payload=result WHERE id=p_target_id AND access_hash=p_target_hash; END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.create_payment_simulation_v3(uuid,text,jsonb,jsonb,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_payment_simulation_v3(uuid,text,jsonb,jsonb,uuid,text) TO service_role;