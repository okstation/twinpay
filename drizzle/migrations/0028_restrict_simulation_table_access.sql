REVOKE ALL ON TABLE public.payment_simulations FROM public, anon, authenticated;
GRANT ALL ON TABLE public.payment_simulations TO service_role;