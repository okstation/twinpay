CREATE TABLE public.api_credentials (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL, merchant_id uuid REFERENCES public.merchants(id),
 app_id text NOT NULL UNIQUE, secret_encrypted text NOT NULL, secret_last4 text NOT NULL,
 webhook_encrypted text NOT NULL, webhook_last4 text NOT NULL, version integer NOT NULL DEFAULT 1,
 payment_url text NOT NULL DEFAULT '', refund_url text NOT NULL DEFAULT '', ip_allowlist text[] NOT NULL DEFAULT '{}',
 environment text NOT NULL DEFAULT 'sandbox' CHECK(environment='sandbox'), created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(owner_id, environment)
);
GRANT SELECT(id,owner_id,merchant_id,app_id,secret_last4,webhook_last4,version,payment_url,refund_url,ip_allowlist,environment,created_at) ON public.api_credentials TO authenticated;
GRANT ALL ON public.api_credentials TO service_role;
ALTER TABLE public.api_credentials ENABLE ROW LEVEL SECURITY;
CREATE POLICY api_credentials_owner_read ON public.api_credentials FOR SELECT TO authenticated USING (owner_id=(select auth.uid()));
CREATE INDEX api_credentials_owner_idx ON public.api_credentials(owner_id);

CREATE TABLE public.api_sandbox_orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), credential_id uuid NOT NULL REFERENCES public.api_credentials(id) ON DELETE CASCADE,
 platform_order_no text NOT NULL DEFAULT ('NP_TEST_' || replace(gen_random_uuid()::text,'-','')),
 merchant_order_no text NOT NULL, amount numeric(18,4) NOT NULL CHECK(amount>0), currency text NOT NULL CHECK(currency='SGD'),
 channel text NOT NULL, notes text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','PAID')),
 merchant_fee_amt numeric(18,4) NOT NULL, merchant_net_amt numeric(18,4) NOT NULL, upstream_fee_amt numeric(18,4) NOT NULL,
 agent_profit_amt numeric(18,4) NOT NULL, service_fee_amt numeric(18,4) NOT NULL,
 merchant_fee_rate numeric(12,6) NOT NULL, upstream_cost_rate numeric(12,6) NOT NULL, service_fee_rate numeric(12,6) NOT NULL, fixed_fee numeric(18,4) NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(credential_id,merchant_order_no)
);
GRANT SELECT ON public.api_sandbox_orders TO authenticated;
GRANT ALL ON public.api_sandbox_orders TO service_role;
ALTER TABLE public.api_sandbox_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY sandbox_orders_owner_read ON public.api_sandbox_orders FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.api_credentials c WHERE c.id=credential_id AND c.owner_id=(select auth.uid())));
CREATE INDEX sandbox_orders_credentials_idx ON public.api_sandbox_orders(credential_id,created_at DESC);

CREATE TABLE public.api_sandbox_refunds (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), credential_id uuid NOT NULL REFERENCES public.api_credentials(id) ON DELETE CASCADE,
 order_id uuid NOT NULL REFERENCES public.api_sandbox_orders(id), merchant_refund_no text NOT NULL,
 amount numeric(18,4) NOT NULL CHECK(amount>0), fee_returned numeric(18,4) NOT NULL,
 reason text NOT NULL, status text NOT NULL DEFAULT 'SUCCESS' CHECK(status='SUCCESS'), created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(credential_id,merchant_refund_no)
);
GRANT SELECT ON public.api_sandbox_refunds TO authenticated;
GRANT ALL ON public.api_sandbox_refunds TO service_role;
ALTER TABLE public.api_sandbox_refunds ENABLE ROW LEVEL SECURITY;
CREATE POLICY sandbox_refunds_owner_read ON public.api_sandbox_refunds FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.api_credentials c WHERE c.id=credential_id AND c.owner_id=(select auth.uid())));
CREATE INDEX sandbox_refunds_order_idx ON public.api_sandbox_refunds(order_id);
CREATE INDEX sandbox_refunds_credentials_idx ON public.api_sandbox_refunds(credential_id,created_at DESC);

CREATE TABLE public.api_request_logs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), credential_id uuid NOT NULL REFERENCES public.api_credentials(id) ON DELETE CASCADE,
 event text NOT NULL, path text NOT NULL, response_code integer NOT NULL, duration_ms integer NOT NULL,
 resource_id uuid, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.api_request_logs TO authenticated;
GRANT ALL ON public.api_request_logs TO service_role;
ALTER TABLE public.api_request_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY api_logs_owner_read ON public.api_request_logs FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.api_credentials c WHERE c.id=credential_id AND c.owner_id=(select auth.uid())));
CREATE INDEX api_logs_credentials_idx ON public.api_request_logs(credential_id,created_at DESC);

CREATE TABLE public.api_request_nonces (
 credential_id uuid NOT NULL REFERENCES public.api_credentials(id) ON DELETE CASCADE, nonce text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(credential_id,nonce)
);
GRANT ALL ON public.api_request_nonces TO service_role;
ALTER TABLE public.api_request_nonces ENABLE ROW LEVEL SECURITY;
CREATE INDEX api_nonces_time_idx ON public.api_request_nonces(created_at);

CREATE FUNCTION public.claim_api_request(p_credential_id uuid,p_nonce text,p_version integer) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.api_credentials%ROWTYPE;
BEGIN
 SELECT * INTO c FROM public.api_credentials WHERE id=p_credential_id FOR UPDATE;
 IF NOT FOUND OR c.version<>p_version THEN RETURN false; END IF;
 DELETE FROM public.api_request_nonces WHERE credential_id=p_credential_id AND created_at<now()-interval '10 minutes';
 IF (SELECT count(*) FROM public.api_request_nonces WHERE credential_id=p_credential_id AND created_at>now()-interval '1 minute')>=60 THEN RAISE EXCEPTION 'RATE_LIMIT'; END IF;
 INSERT INTO public.api_request_nonces(credential_id,nonce) VALUES(p_credential_id,p_nonce) ON CONFLICT DO NOTHING;
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.claim_api_request(uuid,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_api_request(uuid,text,integer) TO service_role;

CREATE FUNCTION public.sandbox_create_order(p_credential_id uuid,p_order_no text,p_amount numeric,p_channel text,p_notes text) RETURNS public.api_sandbox_orders
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.api_credentials%ROWTYPE; o public.api_sandbox_orders%ROWTYPE; f public.merchant_fee_configs%ROWTYPE;
 ur numeric:=0.022; mr numeric:=0.025; sr numeric:=0; ff numeric:=0; uf numeric; sf numeric; mf numeric;
BEGIN
 SELECT * INTO c FROM public.api_credentials WHERE id=p_credential_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
 SELECT * INTO o FROM public.api_sandbox_orders WHERE credential_id=p_credential_id AND merchant_order_no=p_order_no;
 IF FOUND THEN
  IF o.amount<>p_amount OR o.channel<>p_channel OR o.notes<>p_notes THEN RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT'; END IF;
  RETURN o;
 END IF;
 IF c.merchant_id IS NOT NULL THEN
  SELECT * INTO f FROM public.merchant_fee_configs WHERE merchant_id=c.merchant_id AND channel_code=p_channel;
  IF NOT FOUND THEN RAISE EXCEPTION 'CHANNEL_NOT_CONFIGURED'; END IF;
  ur:=f.upstream_cost_rate; mr:=f.merchant_fee_rate; sr:=f.service_fee_rate; ff:=f.fixed_fee;
 END IF;
 uf:=round(p_amount*ur,4); sf:=round(p_amount*sr+ff,4); mf:=round(round(p_amount*mr,4)+sf,4);
 IF p_amount<=0 OR mf>p_amount OR mf<uf THEN RAISE EXCEPTION 'INVALID_FEES'; END IF;
 INSERT INTO public.api_sandbox_orders(credential_id,merchant_order_no,amount,currency,channel,notes,merchant_fee_amt,merchant_net_amt,upstream_fee_amt,agent_profit_amt,service_fee_amt,merchant_fee_rate,upstream_cost_rate,service_fee_rate,fixed_fee)
 VALUES(p_credential_id,p_order_no,p_amount,'SGD',p_channel,p_notes,mf,p_amount-mf,uf,mf-uf,sf,mr,ur,sr,ff) RETURNING * INTO o;
 RETURN o;
END $$;
REVOKE ALL ON FUNCTION public.sandbox_create_order(uuid,text,numeric,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sandbox_create_order(uuid,text,numeric,text,text) TO service_role;

CREATE FUNCTION public.sandbox_create_refund(p_credential_id uuid,p_order_id uuid,p_refund_no text,p_amount numeric,p_reason text) RETURNS public.api_sandbox_refunds
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o public.api_sandbox_orders%ROWTYPE; r public.api_sandbox_refunds%ROWTYPE; refunded numeric;
BEGIN
 SELECT * INTO o FROM public.api_sandbox_orders WHERE id=p_order_id AND credential_id=p_credential_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
 SELECT * INTO r FROM public.api_sandbox_refunds WHERE credential_id=p_credential_id AND merchant_refund_no=p_refund_no;
 IF FOUND THEN
  IF r.order_id<>p_order_id OR r.amount<>p_amount OR r.reason<>p_reason THEN RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT'; END IF;
  RETURN r;
 END IF;
 IF o.status<>'PAID' THEN RAISE EXCEPTION 'ORDER_NOT_PAID'; END IF;
 SELECT coalesce(sum(amount),0) INTO refunded FROM public.api_sandbox_refunds WHERE order_id=p_order_id;
 IF p_amount<=0 OR p_amount>o.amount-refunded THEN RAISE EXCEPTION 'REFUND_EXCEEDS_BALANCE'; END IF;
 INSERT INTO public.api_sandbox_refunds(credential_id,order_id,merchant_refund_no,amount,fee_returned,reason)
 VALUES(p_credential_id,p_order_id,p_refund_no,p_amount,round(o.merchant_fee_amt*p_amount/o.amount,4),p_reason) RETURNING * INTO r;
 RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.sandbox_create_refund(uuid,uuid,text,numeric,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sandbox_create_refund(uuid,uuid,text,numeric,text) TO service_role;