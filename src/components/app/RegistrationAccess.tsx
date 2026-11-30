import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { LogIn, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { toast } from "sonner";
export function useApplicationSession() {
  return useQuery({ queryKey: ["application-session"], queryFn: async () => (await supabase.auth.getSession()).data.session, staleTime: Infinity });
}
export function RegistrationAccess({ welcome = false }: { welcome?: boolean }) {
  const { t } = useI18n();
  const [pending, setPending] = useState(false);
  const login = async (provider: "google" | "lovable") => {
    setPending(true);
    try { const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.href }); if (result.error) toast.error(t("signInFailed")); }
    catch { toast.error(t("signInFailed")); }
    finally { setPending(false); }
  };
  return <div className={welcome ? "grid gap-3" : "flex flex-wrap items-center gap-3 border-b border-border pb-4"}>{!welcome && <p className="w-full text-sm text-muted-foreground">{t("privateApplicationNote")}</p>}
    <Button type="button" className={welcome ? "h-12 w-full" : undefined} onClick={() => void login("google")} disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : <LogIn />}{t("signInGoogle")}</Button>
    <Button type="button" variant="outline" className={welcome ? "h-12 w-full" : undefined} onClick={() => void login("lovable")} disabled={pending}>{t("signInLovable")}</Button></div>;
}
