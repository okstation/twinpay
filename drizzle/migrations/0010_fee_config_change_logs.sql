CREATE TABLE public.fee_config_change_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid REFERENCES public.merchants(id) ON DELETE CASCADE,
  channel_code text NOT NULL,
  action text NOT NULL,
  operator text NOT NULL,
  old_rates jsonb,
  new_rates jsonb NOT NULL,
  effective_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX fee_config_change_logs_merchant_idx ON public.fee_config_change_logs (merchant_id, effective_at DESC);
GRANT SELECT ON public.fee_config_change_logs TO anon, authenticated;
GRANT ALL ON public.fee_config_change_logs TO service_role;
ALTER TABLE public.fee_config_change_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "demo read" ON public.fee_config_change_logs FOR SELECT TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION public.log_fee_config_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE op text; o jsonb; n jsonb;
BEGIN
  n := jsonb_build_object('upstream', NEW.upstream_cost_rate, 'merchant', NEW.merchant_fee_rate, 'fx', NEW.fx_markup_rate, 'service', NEW.service_fee_rate, 'fixed', NEW.fixed_fee);
  IF TG_OP = 'UPDATE' THEN
    o := jsonb_build_object('upstream', OLD.upstream_cost_rate, 'merchant', OLD.merchant_fee_rate, 'fx', OLD.fx_markup_rate, 'service', OLD.service_fee_rate, 'fixed', OLD.fixed_fee);
    IF o = n THEN RETURN NEW; END IF;
  END IF;
  op := coalesce(nullif(auth.jwt() ->> 'email', ''), '代理商管理员 (演示)');
  INSERT INTO fee_config_change_logs (merchant_id, channel_code, action, operator, old_rates, new_rates)
  VALUES (NEW.merchant_id, NEW.channel_code, CASE WHEN TG_OP = 'INSERT' THEN 'CREATE' ELSE 'UPDATE' END, op, o, n);
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.log_fee_config_change() FROM public, anon, authenticated;

CREATE TRIGGER merchant_fee_configs_audit AFTER INSERT OR UPDATE ON public.merchant_fee_configs
FOR EACH ROW EXECUTE FUNCTION public.log_fee_config_change();