import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useProviders, useToast } from "../app/AppProviders";
import { PageTitle } from "../layouts/AppShell";
import type { SpecializedAvailability, SpecializedInterfaceDefinition } from "./contracts";

export function useSpecializedContext(definition: SpecializedInterfaceDefinition) {
  const providers = useProviders();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const { data: session } = useQuery({ queryKey: ["active-session"], queryFn: () => providers.sessions.getActiveSession() });
  const { data: user } = useQuery({ queryKey: ["current-user"], queryFn: () => providers.users.getCurrentUser() });
  const { data: availability, isPending } = useQuery<SpecializedAvailability>({
    queryKey: ["specialized", "availability", definition.id, session?.companyId, session?.userId],
    queryFn: () => providers.specialized.getAvailability(definition.id, session?.companyId ?? "company-1", session?.userId ?? user?.id ?? "user-demo"),
    enabled: Boolean(session || user),
  });
  const companyId = session?.companyId ?? "company-1";
  const userId = session?.userId ?? user?.id ?? "user-demo";

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ["specialized"] });
  }

  return { providers, showToast, queryClient, companyId, userId, availability, isPending, refresh };
}

export function SpecializedPageFrame({ definition, description, actions, children }: {
  definition: SpecializedInterfaceDefinition;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="page specialized-page">
      <PageTitle title={definition.label} description={description ?? definition.description} actions={actions} />
      <p className="specialized-banner">Simulated workspace · browser-local data · no external service is connected</p>
      {children}
    </div>
  );
}
