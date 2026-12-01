CREATE TABLE public.onboarding_rule_configs (
 id text PRIMARY KEY DEFAULT 'default', rules jsonb NOT NULL, version integer NOT NULL DEFAULT 1,
 updated_by uuid, updated_at timestamptz NOT NULL DEFAULT now(), CONSTRAINT onboarding_single_config CHECK (id='default')
);
GRANT SELECT ON public.onboarding_rule_configs TO authenticated;
GRANT ALL ON public.onboarding_rule_configs TO service_role;
ALTER TABLE public.onboarding_rule_configs ENABLE ROW LEVEL SECURITY;
CREATE POLICY onboarding_rules_admin_read ON public.onboarding_rule_configs FOR SELECT TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
INSERT INTO public.onboarding_rule_configs(id,rules) VALUES('default','[{"source":"merchant_name","target":"legal_entity_name","required":true},{"source":"merchant_code","target":"merchant_reference","required":true},{"source":"uen_number","target":"registration_number","required":false},{"source":"contact_email","target":"contact_email","required":true},{"source":"contact_phone","target":"contact_phone","required":true},{"source":"registration_region","target":"registration_region","required":false},{"source":"settlement_bank.bank_name","target":"settlement_bank_name","required":false},{"source":"settlement_bank.account_no","target":"settlement_account_no","required":false},{"source":"application_documents","target":"kyc_documents","required":false}]'::jsonb);
CREATE TABLE public.merchant_onboarding_workflows (
 merchant_id uuid PRIMARY KEY REFERENCES public.merchants(id) ON DELETE CASCADE,
 state text NOT NULL DEFAULT 'NEEDS_INFO' CHECK (state IN ('NEEDS_INFO','REVIEW','ACTIVE','REJECTED')),
 mapped_payload jsonb NOT NULL DEFAULT '{}'::jsonb, missing_fields text[] NOT NULL DEFAULT '{}'::text[],
 rule_version integer NOT NULL DEFAULT 1, mapped_at timestamptz NOT NULL DEFAULT now(),
 submitted_at timestamptz NOT NULL DEFAULT now(), reviewed_at timestamptz, reviewed_by uuid, review_note text NOT NULL DEFAULT ''
);
GRANT SELECT ON public.merchant_onboarding_workflows TO authenticated;
GRANT ALL ON public.merchant_onboarding_workflows TO service_role;
ALTER TABLE public.merchant_onboarding_workflows ENABLE ROW LEVEL SECURITY;
CREATE POLICY onboarding_workflows_admin_read ON public.merchant_onboarding_workflows FOR SELECT TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE INDEX onboarding_workflow_state_submitted_idx ON public.merchant_onboarding_workflows(state,submitted_at DESC,merchant_id);
CREATE INDEX onboarding_workflow_submitted_idx ON public.merchant_onboarding_workflows(submitted_at DESC,merchant_id);
CREATE INDEX onboarding_workflow_reviewer_idx ON public.merchant_onboarding_workflows(reviewed_by);

CREATE FUNCTION public.refresh_merchant_onboarding(p_merchant_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m public.merchants; config public.onboarding_rule_configs; rule jsonb; val jsonb; payload jsonb:='{}'::jsonb; missing text[]:='{}'::text[]; next_state text;
BEGIN
 PERFORM pg_advisory_xact_lock(736283910);
 SELECT * INTO m FROM public.merchants WHERE id=p_merchant_id;
 IF NOT FOUND OR m.application_owner_id IS NULL THEN RETURN; END IF;
 IF EXISTS(SELECT 1 FROM public.merchant_onboarding_workflows WHERE merchant_id=m.id AND state IN ('ACTIVE','REJECTED')) THEN RETURN; END IF;
 SELECT * INTO config FROM public.onboarding_rule_configs WHERE id='default';
 FOR rule IN SELECT value FROM jsonb_array_elements(config.rules) LOOP
  val:=to_jsonb(m)#>string_to_array(rule->>'source','.');
  IF val IS NULL OR val='null'::jsonb OR val='[]'::jsonb OR val='{}'::jsonb OR (jsonb_typeof(val)='string' AND trim(val#>>'{}')='') THEN
   val:='null'::jsonb;
   IF (rule->>'required')::boolean THEN missing:=array_append(missing,rule->>'source'); END IF;
  END IF;
  payload:=payload||jsonb_build_object(rule->>'target',val);
 END LOOP;
 next_state:=CASE WHEN m.kyc_status='ACTIVE' THEN 'ACTIVE' WHEN m.kyc_status='REJECTED' THEN 'REJECTED' WHEN cardinality(missing)>0 THEN 'NEEDS_INFO' ELSE 'REVIEW' END;
 INSERT INTO public.merchant_onboarding_workflows(merchant_id,state,mapped_payload,missing_fields,rule_version,submitted_at,mapped_at)
 VALUES(m.id,next_state,payload,missing,config.version,coalesce(m.created_at,now()),now())
 ON CONFLICT(merchant_id) DO UPDATE SET state=excluded.state,mapped_payload=excluded.mapped_payload,missing_fields=excluded.missing_fields,rule_version=excluded.rule_version,mapped_at=excluded.mapped_at;
END $$;
REVOKE ALL ON FUNCTION public.refresh_merchant_onboarding(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_merchant_onboarding(uuid) TO service_role;
CREATE FUNCTION public.capture_merchant_onboarding() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN PERFORM public.refresh_merchant_onboarding(NEW.id); RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.capture_merchant_onboarding() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER capture_merchant_onboarding AFTER INSERT OR UPDATE OF application_owner_id,merchant_name,merchant_code,uen_number,contact_name,contact_email,contact_phone,registered_address,registration_region,business_type,business_website,settlement_bank,application_documents ON public.merchants FOR EACH ROW EXECUTE FUNCTION public.capture_merchant_onboarding();
DO $$ DECLARE m record; BEGIN FOR m IN SELECT id FROM public.merchants WHERE application_owner_id IS NOT NULL LOOP PERFORM public.refresh_merchant_onboarding(m.id); END LOOP; END $$;

CREATE FUNCTION public.save_onboarding_rules(p_rules jsonb,p_expected_version integer) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE rule jsonb; next_version integer; m record;
BEGIN
 IF NOT coalesce(public.has_role(auth.uid(),'admin'),false) THEN RAISE EXCEPTION 'platform administrator required'; END IF;
 IF p_rules IS NULL OR jsonb_typeof(p_rules)<>'array' THEN RAISE EXCEPTION 'invalid mapping rules'; END IF;
 IF jsonb_array_length(p_rules) NOT BETWEEN 1 AND 14 THEN RAISE EXCEPTION 'invalid mapping rules'; END IF;
 FOR rule IN SELECT value FROM jsonb_array_elements(p_rules) LOOP
  IF coalesce(rule->>'source','') NOT IN ('merchant_name','merchant_code','uen_number','contact_name','contact_email','contact_phone','registered_address','registration_region','business_type','business_website','settlement_bank.bank_name','settlement_bank.account_name','settlement_bank.account_no','application_documents') OR coalesce(rule->>'target','') !~ '^[a-z][a-z0-9_]{0,63}$' OR rule->>'target' IN ('constructor','prototype','__proto__') OR jsonb_typeof(rule->'required') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'invalid mapping rule'; END IF;
 END LOOP;
 IF (SELECT count(DISTINCT value->>'source') FROM jsonb_array_elements(p_rules))<>jsonb_array_length(p_rules) OR (SELECT count(DISTINCT value->>'target') FROM jsonb_array_elements(p_rules))<>jsonb_array_length(p_rules) THEN RAISE EXCEPTION 'duplicate mapping rule'; END IF;
 PERFORM pg_advisory_xact_lock(736283910);
 UPDATE public.onboarding_rule_configs SET rules=p_rules,version=version+1,updated_by=auth.uid(),updated_at=now() WHERE id='default' AND version=p_expected_version RETURNING version INTO next_version;
 IF NOT FOUND THEN RAISE EXCEPTION 'mapping version changed'; END IF;
 FOR m IN SELECT merchant_id FROM public.merchant_onboarding_workflows WHERE state IN ('NEEDS_INFO','REVIEW') LOOP PERFORM public.refresh_merchant_onboarding(m.merchant_id); END LOOP;
 RETURN next_version;
END $$;
REVOKE ALL ON FUNCTION public.save_onboarding_rules(jsonb,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_onboarding_rules(jsonb,integer) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.approve_merchant(p_merchant_id uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE sub text; m public.merchants; flow public.merchant_onboarding_workflows;
BEGIN
 PERFORM pg_advisory_xact_lock(736283910);
 SELECT * INTO m FROM public.merchants WHERE id=p_merchant_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'merchant not found'; END IF;
 IF m.application_owner_id IS NOT NULL THEN
  IF NOT coalesce(public.has_role(auth.uid(),'admin'),false) THEN RAISE EXCEPTION 'authorized reviewer required'; END IF;
  SELECT * INTO flow FROM public.merchant_onboarding_workflows WHERE merchant_id=m.id FOR UPDATE;
  IF m.kyc_status='ACTIVE' AND flow.state='ACTIVE' THEN RETURN coalesce(m.upstream_sub_mid,'TwinPay internal activation'); END IF;
  IF flow.state IS DISTINCT FROM 'REVIEW' OR cardinality(flow.missing_fields)>0 THEN RAISE EXCEPTION 'mapping incomplete'; END IF;
  sub:=m.upstream_sub_mid;
 ELSE
  sub:='SG_UP_SUB_'||lpad((floor(random()*900000)+100000)::text,6,'0');
 END IF;
 UPDATE public.merchants SET kyc_status='ACTIVE',upstream_sub_mid=sub,reject_reason=NULL WHERE id=m.id AND kyc_status IN ('PENDING','UPSTREAM_REVIEW');
 IF NOT FOUND THEN RAISE EXCEPTION 'merchant not pending'; END IF;
 INSERT INTO public.merchant_fee_configs(merchant_id,channel_code,upstream_cost_rate,merchant_fee_rate,fx_markup_rate,service_fee_rate,fixed_fee,settlement_days) VALUES
 (m.id,'PayNow QR',0.006,0.009,0.002,0.003,1,2),(m.id,'Alipay+',0.022,0.025,0.002,0.003,1,2),(m.id,'WeChat Pay',0.022,0.025,0.002,0.003,1,2),(m.id,'云闪付',0.018,0.022,0.002,0.003,1,2),(m.id,'Visa / Mastercard',0.024,0.028,0.002,0.003,1,2) ON CONFLICT(merchant_id,channel_code) DO NOTHING;
 INSERT INTO public.merchant_ledgers(merchant_id,currency) VALUES(m.id,'SGD'),(m.id,'USD') ON CONFLICT(merchant_id,currency) DO NOTHING;
 IF m.application_owner_id IS NOT NULL THEN UPDATE public.merchant_onboarding_workflows SET state='ACTIVE',reviewed_at=now(),reviewed_by=auth.uid() WHERE merchant_id=m.id; END IF;
 RETURN coalesce(sub,'TwinPay internal activation');
END $$;

CREATE FUNCTION public.review_merchant_onboarding(p_merchant_id uuid,p_decision text,p_note text,p_merchant_code text,p_rule_version integer) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m public.merchants; flow public.merchant_onboarding_workflows;
BEGIN
 IF NOT coalesce(public.has_role(auth.uid(),'admin'),false) THEN RAISE EXCEPTION 'platform administrator required'; END IF;
 IF p_decision NOT IN ('approve','reject') OR p_decision IS NULL OR length(coalesce(p_note,''))>1000 OR (p_decision='reject' AND length(trim(coalesce(p_note,'')))<2) THEN RAISE EXCEPTION 'invalid review'; END IF;
 PERFORM pg_advisory_xact_lock(736283910);
 SELECT * INTO m FROM public.merchants WHERE id=p_merchant_id AND application_owner_id IS NOT NULL FOR UPDATE;
 IF NOT FOUND OR m.merchant_code IS DISTINCT FROM p_merchant_code THEN RAISE EXCEPTION 'merchant reference mismatch'; END IF;
 SELECT * INTO flow FROM public.merchant_onboarding_workflows WHERE merchant_id=m.id FOR UPDATE;
 IF flow.rule_version IS DISTINCT FROM p_rule_version OR flow.state NOT IN ('NEEDS_INFO','REVIEW') OR m.kyc_status NOT IN ('PENDING','UPSTREAM_REVIEW') THEN RAISE EXCEPTION 'application changed'; END IF;
 IF p_decision='approve' THEN
  PERFORM public.approve_merchant(m.id);
 ELSE
  UPDATE public.merchants SET kyc_status='REJECTED',reject_reason=trim(p_note) WHERE id=m.id;
  UPDATE public.merchant_onboarding_workflows SET state='REJECTED',reviewed_at=now(),reviewed_by=auth.uid() WHERE merchant_id=m.id;
 END IF;
 UPDATE public.merchant_onboarding_workflows SET review_note=trim(coalesce(p_note,'')) WHERE merchant_id=m.id;
 RETURN CASE WHEN p_decision='approve' THEN 'ACTIVE' ELSE 'REJECTED' END;
END $$;
REVOKE ALL ON FUNCTION public.review_merchant_onboarding(uuid,text,text,text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.review_merchant_onboarding(uuid,text,text,text,integer) TO authenticated,service_role;