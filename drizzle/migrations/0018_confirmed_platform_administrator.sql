CREATE FUNCTION public.sync_platform_administrator() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' AND lower(OLD.email)='tem411417@gmail.com' AND (lower(coalesce(NEW.email,''))<>'tem411417@gmail.com' OR NEW.email_confirmed_at IS NULL) THEN DELETE FROM public.user_roles WHERE user_id=NEW.id AND role='admin'; END IF;
 IF lower(NEW.email)='tem411417@gmail.com' AND NEW.email_confirmed_at IS NOT NULL THEN INSERT INTO public.user_roles(user_id,role) VALUES(NEW.id,'admin') ON CONFLICT(user_id,role) DO NOTHING; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.sync_platform_administrator() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER sync_platform_administrator AFTER INSERT OR UPDATE OF email,email_confirmed_at ON auth.users FOR EACH ROW EXECUTE FUNCTION public.sync_platform_administrator();
INSERT INTO public.user_roles(user_id,role) SELECT id,'admin'::public.app_role FROM auth.users WHERE lower(email)='tem411417@gmail.com' AND email_confirmed_at IS NOT NULL ON CONFLICT(user_id,role) DO NOTHING;