ALTER TABLE public.simulation_market_presets ADD COLUMN IF NOT EXISTS preset_version text NOT NULL DEFAULT 'global-v1';
INSERT INTO public.simulation_market_presets(country_code,region_code,currency,wallets,online_banks,pos_banks,local_cards,preset_version) VALUES
('HK','SEA','HKD',ARRAY['AlipayHK','WeChat Pay HK','PayMe'],ARRAY['FPS 转数快'],ARRAY['FPS 转数快'],ARRAY['Octopus','EPS'],'global-v2'),
('JP','SEA','JPY',ARRAY['PayPay','Rakuten Pay','au PAY'],ARRAY['Pay-easy'],'{}',ARRAY['Suica / PASMO'],'global-v2'),
('KR','SEA','KRW',ARRAY['Kakao Pay','Naver Pay','Toss Pay'],ARRAY['虚拟账号转账'],'{}',ARRAY['BC Card','KB Card'],'global-v2'),
('TW','SEA','TWD',ARRAY['LINE Pay','JKOPAY','PXPay'],ARRAY['TWQR','ATM 虚拟账号'],ARRAY['TWQR'],ARRAY['Taiwan Pay'],'global-v2') ON CONFLICT(country_code) DO NOTHING;
CREATE OR REPLACE FUNCTION public.simulation_global_quote_v2(p_country text,p_channel text,p_currency text,p_pricing jsonb DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.simulation_market_presets; n text; m text; g text; rate numeric; ref numeric; fixed numeric; q jsonb; k text; v numeric; decimals integer;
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
 ELSIF n=ANY(c.local_cards) AND (m='POS' OR n NOT IN ('NETS','Interac','girocard','eftpos','EFTPOS NZ','NAPS','OmanNet','Octopus','EPS','Suica / PASMO')) THEN g:='本地卡';
 ELSE RAISE EXCEPTION 'Unsupported channel'; END IF;
 IF g IN ('本地钱包','本地转账','本地卡') AND p_currency<>c.currency THEN RAISE EXCEPTION 'Local channel requires local currency'; END IF;
 SELECT vals.rate,vals.fee INTO ref,fixed FROM (VALUES ('SGD',1::numeric,1::numeric),('USD',0.74,0.5),('CNY',5.38,2),('HKD',5.75,5),('JPY',110,30),('KRW',1000,500),('TWD',24,10),('MYR',3.3,1),('PHP',43,10),('IDR',12000,2000),('THB',25,5),('VND',19000,3000),('CAD',1,0.5),('MXN',15,3),('EUR',0.7,0.3),('GBP',0.58,0.2),('CHF',0.65,0.3),('PLN',3,1),('SEK',8,2),('NOK',8,2),('DKK',5.2,2),('AUD',1.1,0.3),('NZD',1.2,0.3),('AED',2.72,1),('SAR',2.78,1),('QAR',2.7,1),('BHD',0.28,0.1),('KWD',0.23,0.1),('OMR',0.285,0.1),('BRL',4,1),('ARS',800,100),('CLP',700,100),('COP',3000,500),('PEN',2.8,0.5),('UYU',30,5)) vals(currency,rate,fee) WHERE vals.currency=p_currency;
 IF ref IS NULL THEN RAISE EXCEPTION 'Invalid currency'; END IF;
 rate:=CASE WHEN g='本地转账' THEN 0.004 WHEN g='本地卡' THEN 0.008 WHEN g IN ('国际卡','手机钱包') THEN CASE WHEN m='POS' THEN 0.018 ELSE 0.024 END + CASE WHEN n='American Express' THEN 0.006 ELSE 0 END ELSE 0.015 END;
 q:=jsonb_build_object('upstream',rate,'merchant',rate+0.004,'service',0.003,'fixed',fixed,'fx',0.002,'name',n,'mode',m,'group',g,'region',c.region_code,'version','global-v2','reference_fx',ref);
 IF p_pricing IS NOT NULL THEN
  IF jsonb_typeof(p_pricing)<>'object' THEN RAISE EXCEPTION 'Invalid pricing'; END IF;
  FOREACH k IN ARRAY ARRAY['upstream','merchant','service','fixed','fx'] LOOP
   IF jsonb_typeof(p_pricing->k) IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'Invalid pricing'; END IF;
   v:=(p_pricing->>k)::numeric;
   IF v::text IN ('NaN','Infinity','-Infinity') OR v<0 OR v>(CASE WHEN k='fixed' THEN 100000 ELSE 1 END) THEN RAISE EXCEPTION 'Invalid pricing'; END IF;
   q:=jsonb_set(q,ARRAY[k],to_jsonb(v));
  END LOOP;
 END IF;
 decimals:=CASE WHEN p_currency IN ('IDR','VND','JPY','KRW','CLP') THEN 0 WHEN p_currency IN ('BHD','KWD','OMR') THEN 3 ELSE 2 END;
 IF round((q->>'fixed')::numeric,decimals)<>(q->>'fixed')::numeric OR (q->>'merchant')::numeric+(q->>'service')::numeric>1 OR (q->>'merchant')::numeric+(q->>'service')::numeric<(q->>'upstream')::numeric THEN RAISE EXCEPTION 'Invalid pricing'; END IF;
 RETURN q;
END $$;
REVOKE ALL ON FUNCTION public.simulation_global_quote_v2(text,text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.simulation_global_quote_v2(text,text,text,jsonb) TO service_role;
DO $$ DECLARE definition text; BEGIN
 SELECT pg_get_functiondef('public.create_payment_simulation_v3(uuid,text,jsonb,jsonb,uuid,text)'::regprocedure) INTO definition;
 definition:=replace(definition,'create_payment_simulation_v3','create_payment_simulation_v4');
 definition:=replace(definition,'public.simulation_global_quote(country,channel,curr)','public.simulation_global_quote_v2(country,channel,curr,p_draft->''channelPricing''->channel)');
 definition:=replace(definition,$s$curr IN ('IDR','VND','CLP')$s$,$s$curr IN ('IDR','VND','JPY','KRW','CLP')$s$);
 definition:=replace(definition,$s$'pricing_version','global-v1'$s$,$s$'pricing_version',q->>'version'$s$);
 definition:=replace(definition,$s$'service_fee_rate',0.003$s$,$s$'service_fee_rate',(q->>'service')::numeric$s$);
 definition:=replace(definition,$s$'fx_markup_rate',0.002$s$,$s$'fx_markup_rate',(q->>'fx')::numeric$s$);
 definition:=replace(definition,$s$'schemaVersion',3$s$,$s$'schemaVersion',4$s$);
 EXECUTE definition;
END $$;
REVOKE ALL ON FUNCTION public.create_payment_simulation_v4(uuid,text,jsonb,jsonb,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_payment_simulation_v4(uuid,text,jsonb,jsonb,uuid,text) TO service_role;
COMMENT ON FUNCTION public.create_payment_simulation_v4(uuid,text,jsonb,jsonb,uuid,text) IS 'Isolated capability-checked simulation only; validates custom rates and local-currency fixed fees, snapshots new rows, preserves historical orders.';