DROP POLICY IF EXISTS "demo read" ON public.merchants;
DROP POLICY IF EXISTS "demo read" ON public.merchant_fee_configs;
DROP POLICY IF EXISTS "demo read" ON public.merchant_ledgers;
DROP POLICY IF EXISTS "demo read" ON public.payment_orders;
DROP POLICY IF EXISTS "demo read" ON public.withdrawal_orders;
DROP POLICY IF EXISTS "demo read" ON public.refund_orders;
DROP POLICY IF EXISTS "demo read" ON public.fee_config_change_logs;
REVOKE SELECT ON public.merchants, public.merchant_fee_configs, public.merchant_ledgers, public.payment_orders, public.withdrawal_orders, public.refund_orders, public.fee_config_change_logs FROM anon, authenticated;
GRANT ALL ON public.merchants, public.merchant_fee_configs, public.merchant_ledgers, public.payment_orders, public.withdrawal_orders, public.refund_orders, public.fee_config_change_logs TO service_role;