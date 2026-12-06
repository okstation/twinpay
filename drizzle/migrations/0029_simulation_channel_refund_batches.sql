CREATE OR REPLACE FUNCTION public.create_payment_simulation_v2(p_id uuid, p_access_hash text, p_draft jsonb, p_rows jsonb, p_target_id uuid DEFAULT NULL, p_target_hash text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE prior jsonb; target jsonb; result jsonb; new_orders jsonb := '[]'::jsonb; refunds jsonb := '[]'::jsonb; o jsonb; l jsonb; ledger_rows jsonb; target_mid text; idx integer := 0; rc integer := COALESCE((p_draft->>'refundCount')::integer,0); pct numeric := COALESCE((p_draft->>'refundPercent')::numeric,100); ra numeric; fr numeric; nd numeric; deduction numeric := 0; stamp timestamptz; channel text; expected integer;
BEGIN
 IF p_access_hash IS NULL OR p_access_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid access'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_id::text,0));
 SELECT payload INTO prior FROM payment_simulations WHERE id=p_id AND access_hash=p_access_hash;
 IF prior->>'schemaVersion'='2' THEN RETURN prior; END IF;
 IF rc < 0 OR rc > jsonb_array_length(p_rows) OR pct < 1 OR pct > 100 OR pct IS NULL OR pct::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Invalid refund parameters'; END IF;
 IF p_draft ? 'channelCounts' THEN
   IF jsonb_typeof(p_draft->'channelCounts') <> 'object' THEN RAISE EXCEPTION 'Invalid channel counts'; END IF;
   FOREACH channel IN ARRAY ARRAY['PayNow QR','Alipay+','WeChat Pay','云闪付','Visa / Mastercard'] LOOP
     expected := (p_draft->'channelCounts'->>channel)::integer;
     IF expected IS NULL OR expected < 0 OR expected > 200 OR expected <> (SELECT count(*) FROM jsonb_array_elements(p_rows) r WHERE r->>'channel'=channel) THEN RAISE EXCEPTION 'Invalid channel counts'; END IF;
   END LOOP;
 END IF;
 IF p_target_id IS NOT NULL THEN
   IF p_target_id=p_id OR p_target_hash IS NULL OR p_target_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid target'; END IF;
   PERFORM pg_advisory_xact_lock(hashtextextended(p_target_id::text,0));
   SELECT payload INTO target FROM payment_simulations WHERE id=p_target_id AND access_hash=p_target_hash FOR UPDATE;
   IF target IS NULL THEN RAISE EXCEPTION 'Unavailable'; END IF;
   IF jsonb_array_length(target->'orders') + jsonb_array_length(p_rows) > 2000 THEN RAISE EXCEPTION 'Merchant order limit reached'; END IF;
 END IF;
 result := public.create_payment_simulation(p_id,p_access_hash,p_draft,p_rows);
 target_mid := COALESCE(target->'merchant'->>'id',result->'merchant'->>'id');
 FOR o IN SELECT value FROM jsonb_array_elements(result->'orders') LOOP
   stamp := (o->>'created_at')::timestamptz;
   o := o || jsonb_build_object('merchant_id',target_mid,'order_no','TP' || to_char(stamp AT TIME ZONE 'Asia/Singapore','YYYYMMDDHH24MISS') || upper(substr(replace(o->>'id','-',''),1,10)),'merchant_order_no','ORD' || upper(replace(o->>'id','-','')),'outlet_name','线上直营店','terminal_id','ONLINE-01','remark','在线收单');
   IF idx < rc THEN
     ra := greatest(0.01,round((o->>'tx_amount')::numeric * pct / 100,2));
     fr := round((o->>'merchant_fee_amt')::numeric * ra / (o->>'tx_amount')::numeric,4);
     nd := ra-fr; deduction := deduction+nd;
     refunds := refunds || jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'merchant_id',target_mid,'payment_order_id',o->>'id','original_order_no',o->>'order_no','refund_no','RF' || to_char(stamp AT TIME ZONE 'Asia/Singapore','YYYYMMDDHH24MISS') || upper(substr(replace(o->>'id','-',''),1,10)),'currency',o->>'tx_currency','original_amount',(o->>'tx_amount')::numeric,'refund_amount',ra,'fee_refund_amt',fr,'net_deduct_amt',nd,'reason',COALESCE(NULLIF(p_draft->>'refundReason',''),'订单取消'),'status','SUCCESS','created_at',least(stamp+interval '1 minute',now()),'completed_at',least(stamp+interval '2 minutes',now())));
   END IF;
   idx := idx+1; new_orders := new_orders || jsonb_build_array(o);
 END LOOP;
 ledger_rows := '[]'::jsonb;
 FOR l IN SELECT value FROM jsonb_array_elements(result->'ledgers') LOOP
   ledger_rows := ledger_rows || jsonb_build_array(l || jsonb_build_object('merchant_id',target_mid,'pending_balance',(l->>'pending_balance')::numeric - CASE WHEN l->>'currency'=p_draft->>'currency' THEN deduction ELSE 0 END));
 END LOOP;
 IF target IS NOT NULL THEN
   new_orders := COALESCE(target->'orders','[]'::jsonb) || new_orders;
   refunds := COALESCE(target->'refunds','[]'::jsonb) || refunds;
   SELECT jsonb_agg(jsonb_build_object('id',gen_random_uuid(),'merchant_id',target_mid,'currency',currency,'pending_balance',pending,'available_balance',available,'frozen_balance',frozen)) INTO ledger_rows FROM (
     SELECT value->>'currency' AS currency, sum((value->>'pending_balance')::numeric) AS pending, sum((value->>'available_balance')::numeric) AS available, sum((value->>'frozen_balance')::numeric) AS frozen
     FROM jsonb_array_elements(COALESCE(target->'ledgers','[]'::jsonb) || ledger_rows) GROUP BY value->>'currency'
   ) sums;
   result := target;
 END IF;
 SELECT jsonb_agg(value ORDER BY (value->>'created_at')::timestamptz DESC) INTO new_orders FROM jsonb_array_elements(new_orders);
 SELECT COALESCE(jsonb_agg(value ORDER BY (value->>'created_at')::timestamptz DESC),'[]'::jsonb) INTO refunds FROM jsonb_array_elements(refunds);
 result := result || jsonb_build_object('orders',new_orders,'refunds',refunds,'ledgers',ledger_rows,'schemaVersion',2);
 UPDATE payment_simulations SET payload=result WHERE id=p_id AND access_hash=p_access_hash;
 IF target IS NOT NULL THEN UPDATE payment_simulations SET payload=result WHERE id=p_target_id AND access_hash=p_target_hash; END IF;
 RETURN result;
END $$;
REVOKE EXECUTE ON FUNCTION public.create_payment_simulation_v2(uuid,text,jsonb,jsonb,uuid,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_payment_simulation_v2(uuid,text,jsonb,jsonb,uuid,text) TO service_role;
COMMENT ON FUNCTION public.create_payment_simulation_v2(uuid,text,jsonb,jsonb,uuid,text) IS 'Capability-scoped isolated channel batches and pro-rata refunds; atomic append and idempotent generation. Never writes live ledgers.';