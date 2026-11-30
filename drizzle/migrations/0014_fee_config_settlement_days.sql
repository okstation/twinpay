ALTER TABLE public.merchant_fee_configs ADD COLUMN settlement_days integer NOT NULL DEFAULT 1 CHECK (settlement_days BETWEEN 0 AND 30);

CREATE OR REPLACE FUNCTION public.update_fee_config_with_service(p_merchant_id uuid, p_channel text, p_upstream numeric, p_merchant numeric, p_fx numeric, p_service numeric, p_fixed numeric, p_settlement_days integer)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF p_settlement_days IS NULL OR p_settlement_days < 0 OR p_settlement_days > 30 THEN RAISE EXCEPTION 'invalid settlement cycle'; END IF;
  PERFORM public.update_fee_config_with_service(p_merchant_id, p_channel, p_upstream, p_merchant, p_fx, p_service, p_fixed);
  UPDATE merchant_fee_configs SET settlement_days = p_settlement_days WHERE merchant_id = p_merchant_id AND channel_code = p_channel;
END $function$;
REVOKE EXECUTE ON FUNCTION public.update_fee_config_with_service(uuid,text,numeric,numeric,numeric,numeric,numeric,integer) FROM public;
GRANT EXECUTE ON FUNCTION public.update_fee_config_with_service(uuid,text,numeric,numeric,numeric,numeric,numeric,integer) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.log_fee_config_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE op text; o jsonb; n jsonb;
BEGIN
  n := jsonb_build_object('upstream', NEW.upstream_cost_rate, 'merchant', NEW.merchant_fee_rate, 'fx', NEW.fx_markup_rate, 'service', NEW.service_fee_rate, 'fixed', NEW.fixed_fee, 'settlement_days', NEW.settlement_days);
  IF TG_OP = 'UPDATE' THEN
    o := jsonb_build_object('upstream', OLD.upstream_cost_rate, 'merchant', OLD.merchant_fee_rate, 'fx', OLD.fx_markup_rate, 'service', OLD.service_fee_rate, 'fixed', OLD.fixed_fee, 'settlement_days', OLD.settlement_days);
    IF o = n THEN RETURN NEW; END IF;
  END IF;
  op := coalesce(nullif(auth.jwt() ->> 'email', ''), '代理商管理员 (演示)');
  INSERT INTO fee_config_change_logs (merchant_id, channel_code, action, operator, old_rates, new_rates)
  VALUES (NEW.merchant_id, NEW.channel_code, CASE WHEN TG_OP = 'INSERT' THEN 'CREATE' ELSE 'UPDATE' END, op, o, n);
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.log_fee_config_change() FROM public, anon, authenticated;