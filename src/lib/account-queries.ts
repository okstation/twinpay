import { useQuery } from "@tanstack/react-query";
import { useApplicationSession } from "@/components/app/RegistrationAccess";
import { getAccountAccess } from "./account.functions";

export function useAccountAccess() {
  const session = useApplicationSession();
  const query = useQuery({ queryKey: ["account-access", session.data?.user.id], queryFn: () => getAccountAccess(), enabled: !!session.data, staleTime: 0 });
  return { ...query, data: session.data ? query.data : undefined, signedIn: !!session.data, checking: session.isPending || (!!session.data && query.isPending) };
}